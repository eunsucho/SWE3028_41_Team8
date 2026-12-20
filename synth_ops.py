"""ScalpVision(DiffuseIT-M) 에서 착안한 '털 보존' 합성 연산 (GPU, 배치).

ScalpVision: source 는 무작위, target 은 등급 빈도에 반비례로 뽑아 target 의 두피 상태(스타일)로 바꾸되
털 마스크 영역은 source 그대로 보존한다(x_{t-1} = x_t*(1-M) + x̂*M). 여기서는 diffusion 없이 같은 마스크 합성을
픽셀 공간에서 한다: 결과 = M_src * src + (1 - M_src) * tgt  (M = 라벨 없는 털 지도, maps_gpu.extra_maps 'hair').
  -> 두피 표면(각질/피지/홍반/농포/비듬)은 target, 털 구조는 source. 탈모(털 밀도)는 두 이미지 털이 섞여 정의가 안 되므로
     합성 표본의 탈모 라벨은 -1(손실 제외).
"""
import torch
import torch.nn.functional as F
from maps_gpu import extra_maps, gblur, _maxpool

HAIR_THR = 0.28          # filters.P['hair_rel'] (CPU 판 털 임계)


@torch.no_grad()
def hair_mask(x, thr=HAIR_THR, dilate=5, soft=2.0):
    """x: (B,3,H,W) 0~255 (조명 보정 후). -> (B,1,H,W) 0~1 부드러운 털 마스크"""
    h = extra_maps(x, ['hair'], standardize=False)
    m = (h >= thr).float()
    m = -_maxpool(-_maxpool(m, 5), 5)                  # 닫힘: 털 가운데 반사 줄 메움
    m = _maxpool(m, dilate)                            # 털 가장자리까지
    return gblur(m, soft).clamp(0, 1)


@torch.no_grad()
def hair_composite(src, tgt, **kw):
    """src 털을 tgt 두피 위에. src, tgt: (B,3,H,W) uint8/float 0~255 -> float 0~255, 마스크"""
    src, tgt = src.float(), tgt.float()
    m = hair_mask(src, **kw)
    # 밝기 맞춤: src 털 주변 피부 밝기를 tgt 피부 밝기에 맞춘다(두 기기/조명 차 완화)
    ws, wt = 1 - m, 1 - hair_mask(tgt, **kw)
    ms = (src * ws).sum((2, 3), keepdim=True) / ws.sum((2, 3), keepdim=True).clamp(min=1)
    mt = (tgt * wt).sum((2, 3), keepdim=True) / wt.sum((2, 3), keepdim=True).clamp(min=1)
    src_adj = (src * (mt / ms.clamp(min=1))).clamp(0, 255)
    return m * src_adj + (1 - m) * tgt, m
