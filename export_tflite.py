"""best.pt -> TFLite (fp32 / fp16 / int8 dynamic, 선택: --int8-static) 변환.

입출력(4종 동일):
  입력  : float32 [1, H, W, 3] NHWC RGB, 0~255 (shades_of_gray + Resize(H,W) 까지 한 이미지. ImageNet 정규화는 모델 내부에 포함)
  출력 0: severity 로짓 [1, 6, 4]  (유형 순서 train.TYPES, 보정 calib.json 은 앱에서 적용)
  출력 1: scalp 로짓  [1]          (sigmoid -> 두피 확률)
int8(static) 만 입출력 텐서도 int8 이다(NPU/DSP 용 완전 정수 모델). 앱에서
  입력 q = round(x / s_in) + zp_in,  출력 x = (q - zp_out) * s_out   (s, zp 는 interpreter 의 input/output quantization)

사용) python export_tflite.py runs/hairmix_p0.5_scalpaug --n-calib 256
      (litert-torch, ai-edge-quantizer 필요. 결과는 run_dir 에 model_{fp32,fp16,int8_dyn}.tflite)
"""
import argparse, os, sys
import cv2
import numpy as np
import pandas as pd
import torch
import torch.nn as nn

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import train as T, losses as L


class Deploy(nn.Module):
    """NHWC 0~255 입력 -> 정규화 -> MTL"""
    def __init__(self, m):
        super().__init__(); self.m = m
        self.register_buffer('mean', torch.tensor(T.MEAN).view(1, 3, 1, 1) * 255)
        self.register_buffer('std', torch.tensor(T.STD).view(1, 3, 1, 1) * 255)

    def forward(self, x):
        x = (x.permute(0, 3, 1, 2) - self.mean) / self.std
        return self.m(x)


def load_deploy(run_dir):
    ck = torch.load(os.path.join(run_dir, 'best.pt'), map_location='cpu', weights_only=False); a = ck['args']
    m = T.MTL(a['model'], False, 0.0, L.out_dim(a['loss'], T.NC, a['head'])); m.load_state_dict(ck['model'])
    return Deploy(m).eval(), a


def calib_images(data_dir, hw, n, seed=0):
    """train split 에서 두피/비두피 비율대로 무작위 n 장 (eval_tf 와 같은 전처리)"""
    d = T.load_table(data_dir); d = d[d.split == 'train'].sample(n=n, random_state=seed)
    tf = T.eval_tf(hw)
    for p in d.path:
        im = cv2.cvtColor(cv2.imread(p), cv2.COLOR_BGR2RGB)
        yield tf(image=im)['image'].permute(1, 2, 0).numpy().astype(np.float32)[None]


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('run_dir')
    ap.add_argument('--data-dir', default=os.path.join(HERE, '..', 'dataset_mtl'))
    ap.add_argument('--n-calib', type=int, default=256)
    ap.add_argument('--int8-static', action='store_true', help='int8 static 도 만든다(기본 생략)')
    ap.add_argument('--calib-mode', choices=['hybrid', 'global', 'ma'], default='hybrid', help='int8 static 활성값 범위 (calibrate_static 참고)')
    a = ap.parse_args()
    import litert_torch
    from ai_edge_quantizer import quantizer, recipe, recipe_manager
    from ai_edge_quantizer.algorithm_manager import AlgorithmName
    from ai_edge_quantizer.qtyping import TFLOperationName

    model, args = load_deploy(a.run_dir); H, W = args['img_size']
    out = lambda k: os.path.join(a.run_dir, f'model_{k}.tflite')

    # fp32
    x0 = torch.zeros(1, H, W, 3)
    litert_torch.convert(model, (x0,)).export(out('fp32'))
    print('fp32 ->', out('fp32'), flush=True)

    # fp16 (가중치 fp16 저장, 연산은 fp32 / GPU delegate 에서는 fp16)
    rm = recipe_manager.RecipeManager()
    rm.add_weight_only_config(regex='.*', operation_name=TFLOperationName.ALL_SUPPORTED, num_bits=16, algorithm_key=AlgorithmName.FLOAT_CASTING)
    q = quantizer.Quantizer(out('fp32'), rm.get_quantization_recipe()); q.quantize().export_model(out('fp16'), overwrite=True)
    print('fp16 ->', out('fp16'), flush=True)

    # int8 dynamic range (가중치 int8, 활성값은 런타임 동적 양자화)
    q = quantizer.Quantizer(out('fp32'), recipe.dynamic_wi8_afp32()); q.quantize().export_model(out('int8_dyn'), overwrite=True)
    print('int8_dyn ->', out('int8_dyn'), flush=True)

    # int8 static (가중치·활성값 int8, train 이미지로 캘리브레이션) — 기본 생략. x86 CPU 에서 오히려 느리고 정확도 손실이 커서 보류
    if not a.int8_static: return
    data = list(calib_images(a.data_dir, (H, W), a.n_calib))
    qsv = calibrate_static(out('fp32'), data, a.calib_mode)
    quantize_static(out('fp32'), qsv, out('int8_static'))
    print(f'int8_static ({a.calib_mode}) ->', out('int8_static'), flush=True)


HEAD_KEYS = ('Linear_sev', 'Linear_scalp', 'serving_default_')     # 헤드 출력·모델 입출력 텐서 이름에 들어가는 문자열


def calibrate_static(fp32_path, data, mode='hybrid'):
    """활성값 범위(QSV) 캘리브레이션.
    ai-edge-quantizer 기본은 샘플마다 min/max 를 이동평균(0.95)으로 갱신한다. 내부 활성값은 이상치에 덜 휘둘려 좋지만,
    샘플당 값이 1개인 scalp 로짓은 min=max 라 범위가 한 점으로 무너진다(비두피 로짓이 0 으로 잘려 전부 두피로 판정됨).
      global : 모든 텐서 전역 min/max (TFLite 기존 변환기 방식)
      ma     : 기본 이동평균 (scalp 출력이 깨지므로 비교용)
      hybrid : 내부는 이동평균, 모델 입력·헤드 출력만 전역 min/max (기본)"""
    from ai_edge_quantizer import calibrator, recipe, recipe_manager
    from ai_edge_quantizer.utils import qsv_utils
    from ai_edge_litert.interpreter import Interpreter
    sl = Interpreter(model_path=fp32_path).get_signature_list(); sk = list(sl)[0]; in_name = sl[sk]['inputs'][0]
    feed = {sk: [{in_name: x} for x in data]}
    rm = recipe_manager.RecipeManager(); rm.load_quantization_recipe(recipe.static_wi8_ai8())
    buf = open(fp32_path, 'rb').read()

    def run(fn):
        kw = {} if fn is None else dict(qsv_update_func=fn)
        c = calibrator.Calibrator(buf, num_threads=os.cpu_count(), **kw); c.calibrate(feed, rm); return c.get_model_qsvs()
    if mode == 'ma': return run(None)
    g = run(qsv_utils.min_max_update)
    if mode == 'global': return g
    q = run(None)
    for k in q:
        if any(s in k for s in HEAD_KEYS): q[k] = g[k]
    return q


def quantize_static(fp32_path, qsv, out_path):
    from ai_edge_quantizer import quantizer, recipe
    quantizer.Quantizer(fp32_path, recipe.static_wi8_ai8()).quantize(qsv).export_model(out_path, overwrite=True)


if __name__ == '__main__':
    main()
