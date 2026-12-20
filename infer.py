"""두피 사진 한 장 -> 두피 판정 + 유형별 점수/등급/밴드.

  1) 두피 판정: scalp head 확률 >= 기준(calib.json 의 scalp_threshold, 기본 0.3). 미만이면 중증도 결과를 내지 않는다.
  2) 유형별 확률을 보정(vector scaling, calibrate.py 가 val 로 맞춘 값) -> 기댓값 E = sum k p_k (0~3)
  3) 등급 = E 가 calib.json 경계(cuts) 몇 개를 넘었는지 (점수와 등급이 항상 일치)
     점수(높을수록 좋음) — --score-mode:
       unified (기본) 모든 유형에서 등급 경계를 같은 점수에 맞춘다: 0등급 100~75, 1등급 75~50, 2등급 50~25, 3등급 25~0.
                      E 를 유형별 경계 사이에서 구간별 직선으로 늘리거나 줄인다(단조 변환이라 순서·등급 일치 유지).
                      -> '75점 미만 = 1등급' 이 모든 유형에서 같다. 대신 경계 간격이 좁은 구간은 늘어나 작은 변화가 크게 보인다
                         (모낭홍반농포 0·2등급 x3.3, 미세각질 0등급 x2.1, 탈모 0등급 x1.8).
       linear         100 * (1 - E/3). 점수 = 기댓값 등급을 그대로 옮긴 값. 경계 점수가 유형마다 다르다.
     밴드 = E ± SD(보정 확률 분포의 표준편차) 를 같은 방식으로 점수로 환산. SD 가 클수록 모델이 확신하지 못함.

사용) python infer.py runs/hairmix_p0.5_scalpaug ../sample_user5/1.jpg
     python infer.py runs/hairmix_p0.5_scalpaug ../sample_user5/*.jpg --mean     # 여러 장(같은 부위 반복 촬영) 평균도 출력
     python infer.py runs/hairmix_p0.5_scalpaug img.jpg --json                  # JSON 출력
     python infer.py runs/hairmix_p0.5_scalpaug img.jpg --score-mode linear     # 기댓값 선형 점수
코드에서) s = ScalpScorer('runs/hairmix_p0.5_scalpaug'); r = s.predict('img.jpg')
"""
import argparse, json, os, sys
import cv2
import numpy as np
import torch

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import train as T, losses as L

GR = np.arange(T.NC)


def _sm(z):
    z = z - z.max(-1, keepdims=True); e = np.exp(z); return e / e.sum(-1, keepdims=True)


UNIFIED_BOUNDS = [75.0, 50.0, 25.0]          # unified 모드: 모든 유형 공통 등급 경계 점수


def to_score(E, cuts=None, mode='unified'):
    """기댓값 등급 E(0~3) -> 점수(100~0). unified: 유형 경계 cuts 가 75/50/25 점에 오도록 구간별 직선 보간"""
    if mode == 'linear' or cuts is None: return float(np.clip(100 * (1 - E / 3), 0, 100))
    return float(np.interp(E, [0.0] + list(cuts) + [3.0], [100.0] + UNIFIED_BOUNDS + [0.0]))


class ScalpScorer:
    def __init__(self, run_dir, device='cuda', scalp_threshold=None, score_mode='unified', tta=True):
        assert score_mode in ('unified', 'linear')
        self.mode, self.tta = score_mode, tta
        self.calib = json.load(open(os.path.join(run_dir, 'calib.json'), encoding='utf-8'))
        ck = torch.load(os.path.join(run_dir, 'best.pt'), map_location=device, weights_only=False); a = ck['args']
        self.model = T.MTL(a['model'], False, 0.0, L.out_dim(a['loss'], T.NC, a['head'])).to(device).to(memory_format=torch.channels_last)
        self.model.load_state_dict(ck['model']); self.model.eval()
        self.tf, self.dev = T.eval_tf(a['img_size']), device
        self.th = self.calib['scalp_threshold'] if scalp_threshold is None else scalp_threshold

    @torch.no_grad()
    def _logits(self, ims):
        x = torch.stack([self.tf(image=im)['image'] for im in ims])
        with torch.autocast('cuda', dtype=torch.bfloat16):
            o, z = self.model(T.prep(x, self.dev))
        return o.float().cpu().numpy(), torch.sigmoid(z.float()).cpu().numpy()

    def probs(self, ims):
        """RGB 배열 리스트 -> (보정된 유형별 확률 (N,6,4), 두피 확률 (N,)). tta 면 원본·좌우·상하·좌우상하 4뷰의 확률을 평균"""
        views = [ims] + ([[x[:, ::-1].copy() for x in ims], [x[::-1].copy() for x in ims], [x[::-1, ::-1].copy() for x in ims]] if self.tta else [])
        P, PS = [], []
        for v in views:
            o, ps = self._logits(v); pk = np.zeros(o.shape)
            for k, t in enumerate(T.TYPES):
                c = self.calib['per_type'][t]; pk[:, k] = _sm(o[:, k] * np.asarray(c['a']) + np.asarray(c['b']))
            P.append(pk); PS.append(ps)
        return np.mean(P, 0), np.mean(PS, 0)

    def _type_result(self, t, E, sd, p=None):
        c = self.calib['per_type'][t]; cuts = c['cuts']
        sc = lambda e: round(to_score(e, cuts, self.mode), 1)
        r = dict(score=sc(E), grade=int(np.searchsorted(cuts, E)), expected_grade=round(float(E), 3),
                 band=[sc(E + sd), sc(E - sd)], sd=round(float(sd), 3), score_mode=self.mode,
                 grade_boundaries_score=UNIFIED_BOUNDS if self.mode == 'unified' else [round(v, 1) for v in c['cuts_score']])   # 점수가 이 값 아래로 내려가면 다음 등급
        if p is not None: r['probs'] = [round(float(v), 4) for v in p]
        return r

    def predict_many(self, images):
        """images: 경로 또는 RGB uint8 배열 리스트 -> 장별 결과 리스트"""
        ims = []
        for x in images:
            if isinstance(x, str):
                im = cv2.imread(x)
                if im is None: raise FileNotFoundError(f'이미지를 읽을 수 없습니다: {x}')
                x = cv2.cvtColor(im, cv2.COLOR_BGR2RGB)
            ims.append(x)
        P, ps = self.probs(ims); out = []
        for i in range(len(ims)):
            r = dict(scalp_prob=round(float(ps[i]), 4), is_scalp=bool(ps[i] >= self.th), scalp_threshold=self.th)
            if r['is_scalp']:
                r['types'] = {}
                for k, t in enumerate(T.TYPES):
                    p = P[i, k]; E = float(p @ GR)
                    r['types'][t] = self._type_result(t, E, float(np.sqrt(p @ (GR - E) ** 2)), p)
            else:
                r['message'] = '두피 사진이 아닌 것으로 판단됩니다. 두피에 밀착해 다시 촬영해 주세요.'
            out.append(r)
        return out

    def predict(self, image): return self.predict_many([image])[0]

    def aggregate(self, results):
        """같은 부위 여러 장의 결과 -> 평균 (두피로 판정된 장만 사용). E 는 평균, SD 는 장별 분포 SD 의 평균"""
        ok = [r for r in results if r['is_scalp']]
        if not ok: return dict(n_used=0, message='두피로 판정된 사진이 없습니다.')
        agg = dict(n_used=len(ok), n_total=len(results), types={})
        for t in T.TYPES:
            E = float(np.mean([r['types'][t]['expected_grade'] for r in ok])); sd = float(np.mean([r['types'][t]['sd'] for r in ok]))
            agg['types'][t] = self._type_result(t, E, sd)
            agg['types'][t]['shot_score_range'] = [min(r['types'][t]['score'] for r in ok), max(r['types'][t]['score'] for r in ok)]
        return agg


def fmt(name, r):
    if not r.get('is_scalp', True) and 'types' not in r:
        return f"[{name}] 두피 확률 {r['scalp_prob']:.3f} < {r['scalp_threshold']} -> {r['message']}"
    head = f"[{name}]" + (f" 두피 확률 {r['scalp_prob']:.3f} (기준 {r['scalp_threshold']})" if 'scalp_prob' in r else f" 평균 {r['n_used']}/{r['n_total']}장")
    lines = [head, f"  {'유형':8s} {'점수':>5s}  {'밴드':>13s}  등급  {'등급 경계(점수)':16s}" + ('  장별 범위' if 'scalp_prob' not in r else '')]
    for t, v in r['types'].items():
        lines.append(f"  {t:8s} {v['score']:5.1f}  [{v['band'][0]:5.1f},{v['band'][1]:5.1f}]   {v['grade']}    {str(v['grade_boundaries_score']):16s}"
                     + (f"  {v['shot_score_range']}" if 'shot_score_range' in v else ''))
    return '\n'.join(lines)


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('run_dir'); ap.add_argument('images', nargs='+')
    ap.add_argument('--threshold', type=float, default=None, help='두피 판정 기준(기본 calib.json 값 0.3)')
    ap.add_argument('--score-mode', choices=['unified', 'linear'], default='unified', help='unified: 등급 경계 75/50/25 공통 | linear: 100*(1-E/3)')
    ap.add_argument('--no-tta', action='store_true', help='4뷰 평균 추론 끄기(기본 켬, 추론 4배 느림)')
    ap.add_argument('--mean', action='store_true', help='여러 장 평균도 출력'); ap.add_argument('--json', action='store_true')
    a = ap.parse_args()
    s = ScalpScorer(a.run_dir, scalp_threshold=a.threshold, score_mode=a.score_mode, tta=not a.no_tta); res = s.predict_many(a.images)
    agg = s.aggregate(res) if a.mean else None
    if a.json:
        print(json.dumps({'images': dict(zip(a.images, res)), **({'mean': agg} if agg else {})}, ensure_ascii=False, indent=1)); return
    for f, r in zip(a.images, res): print(fmt(os.path.basename(f), r) + '\n')
    if agg: print(fmt('평균', agg) if agg['n_used'] else agg['message'])


if __name__ == '__main__':
    main()
