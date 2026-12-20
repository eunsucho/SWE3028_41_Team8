"""filters.py 의 지도를 GPU(torch) 배치로 계산 -> 모델 추가 입력 채널.

CPU 판(filters.compute_maps)은 장당 ~0.15s 라 DataLoader 에서 매 에폭 계산하기엔 느려서(에폭 20분+),
같은 식을 배치 텐서 연산으로 옮겼다. 증강 후 이미지에 계산하므로 기하 변환이 RGB 와 자동으로 맞는다.
CPU 판과 다른 점(check_gpu_maps.py 로 일치도 확인):
  * 털 배경(닫힘, 지름 31)만 원형 대신 정사각형(분리형 max-pool, 작은 커널은 원형 그대로). 털 마스크의 연결요소 필터(최소 면적/길쭉함)는 없음(연속값 그대로).
  * 반사광도 조명 보정(shades_of_gray) 후 이미지에서 찾는다(DataLoader 가 이미 보정해서 넘김).

채널(--extra-ch 에 쉼표로):
  hair   털 = 상대 어두움(0~1). 탈모 신호 / 나머지 항목엔 무시할 영역
  glare  반사광(0/1). 피지 신호 / 나머지 항목엔 무시할 영역
  red    a* (붉은기). 두 홍반 항목
  fine   L* 의 작은 σ LoG(털·반사광 메운 뒤). 미세각질
  coarse L* 의 큰 σ LoG. 비듬
각 채널은 NORM 의 (평균, 표준편차)로 표준화한다(check_gpu_maps.py 로 train 무작위 512장에서 잰 값).
"""
import math
import torch
import torch.nn.functional as F

from filters import P

CHANNELS = ('hair', 'glare', 'red', 'fine', 'coarse')
NORM = {'hair': (0.0959, 0.204), 'glare': (0.0429, 0.203), 'red': (-0.0234, 4.94), 'fine': (0.65, 4.28), 'coarse': (0.995, 5.78)}


def _maxpool(x, k):
    """정사각형 k x k max 필터 (분리형, same 크기)"""
    p = k // 2
    x = F.max_pool2d(F.pad(x, (p, p, 0, 0), mode='replicate'), (1, k), 1)
    return F.max_pool2d(F.pad(x, (0, 0, p, p), mode='replicate'), (k, 1), 1)


def _dilate_disk(x, d):
    """원형(cv2 MORPH_ELLIPSE 지름 d) max 필터 — 작은 d 용(이동 텐서들의 max)"""
    import cv2
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (d, d)); r = d // 2
    xp = F.pad(x, (r, r, r, r), mode='replicate'); H, W = x.shape[-2:]
    return torch.stack([xp[..., i:i + H, j:j + W] for i, j in zip(*k.nonzero())]).amax(0)


def _close(x, k):
    return -_maxpool(-_maxpool(x, k), k)


def _gk(s, dev):
    r = int(math.ceil(3 * s)); t = torch.arange(-r, r + 1, device=dev, dtype=torch.float32)
    g = torch.exp(-t ** 2 / (2 * s * s)); return g / g.sum()


def gblur(x, s):
    """(B,C,H,W) 분리형 가우시안, reflect 경계 (cv2.GaussianBlur 와 같은 동작)"""
    g = _gk(s, x.device); r = len(g) // 2; C = x.shape[1]
    x = F.conv2d(F.pad(x, (r, r, 0, 0), mode='reflect'), g.view(1, 1, 1, -1).expand(C, 1, 1, -1), groups=C)
    return F.conv2d(F.pad(x, (0, 0, r, r), mode='reflect'), g.view(1, 1, -1, 1).expand(C, 1, -1, 1), groups=C)


_LAP = torch.tensor([[2., 0., 2.], [0., -8., 0.], [2., 0., 2.]])          # cv2.Laplacian(ksize=3)


def log_bright(x, sigmas):
    k = _LAP.to(x.device).view(1, 1, 3, 3); r = None
    for s in sigmas:
        v = -(s ** 2) * F.conv2d(F.pad(gblur(x, s), (1, 1, 1, 1), mode='reflect'), k)
        r = v if r is None else torch.maximum(r, v)
    return r


def rgb2lab(x):
    """x (B,3,H,W) RGB 0~1 (sRGB) -> L(0~100), a, b. cv2.COLOR_RGB2LAB(float) 와 같은 식"""
    lin = torch.where(x > 0.04045, ((x + 0.055) / 1.055) ** 2.4, x / 12.92)
    M = x.new_tensor([[0.412453, 0.357580, 0.180423], [0.212671, 0.715160, 0.072169], [0.019334, 0.119193, 0.950227]])
    xyz = torch.einsum('ij,bjhw->bihw', M, lin)
    xyz = xyz / x.new_tensor([0.950456, 1.0, 1.088754]).view(1, 3, 1, 1)
    f = torch.where(xyz > 0.008856, xyz.clamp(min=1e-8) ** (1 / 3), 7.787 * xyz + 16 / 116)
    L = torch.where(xyz[:, 1:2] > 0.008856, 116 * f[:, 1:2] - 16, 903.3 * xyz[:, 1:2])
    return L, 500 * (f[:, 0:1] - f[:, 1:2]), 200 * (f[:, 1:2] - f[:, 2:3])


@torch.no_grad()
@torch.autocast('cuda', enabled=False)                                   # bf16 이면 LoG/가우시안 정밀도가 깨진다
def extra_maps(x, names, standardize=True):
    """x: (B,3,H,W) RGB uint8 또는 0~255 float(조명 보정 후). -> (B, len(names), H, W) float32"""
    x = x.float() / 255
    L, a, b = rgb2lab(x)
    vmax = x.max(1, keepdim=True).values
    vmin = x.min(1, keepdim=True).values
    out = {}
    need_mask = any(n in names for n in ('hair', 'fine', 'coarse'))
    if need_mask or 'glare' in names:
        s = (vmax - vmin) / vmax.clamp(min=1e-6)                       # HSV S (0~1)
        th = vmax - _dilate_disk(-_dilate_disk(-vmax, P['glare_tophat_d']), P['glare_tophat_d'])   # white top-hat (열림)
        glare = ((vmax >= P['glare_v'] / 255) & (s <= P['glare_s'] / 255) & (th >= P['glare_tophat'] / 255)) | \
                ((vmax >= P['glare_core_v'] / 255) & (s <= 40 / 255))
        glare = _dilate_disk(glare.float(), P['glare_dilate'])                # disk(d) = 지름 d
        out['glare'] = glare
    if need_mask:
        k = P['hair_kernel']
        gray = (0.299 * x[:, 0:1] + 0.587 * x[:, 1:2] + 0.114 * x[:, 2:3])
        bv, bg = _close(vmax, k), _close(gray, k)
        rv = (bv - vmax).clamp(min=0) / (bv + 1 / 255)
        rg = (bg - gray).clamp(min=0) / (bg + 1 / 255)
        med = vmax.flatten(1).median(1).values.view(-1, 1, 1, 1)
        dark = (vmax <= P['hair_abs'] * med).float()
        hair = dark * torch.maximum(rv, rg * (a < b).float())          # 연속값: 0.28(P['hair_rel']) 이상이 CPU 판 털
        out['hair'] = hair
    if 'red' in names:
        out['red'] = a
    if 'fine' in names or 'coarse' in names:
        bad = (_dilate_disk((out['hair'] >= P['hair_rel']).float(), 5) + out['glare']) > 0   # filters: 털 disk(5) 팽창
        good = (~bad).float()
        Lf = torch.where(bad, gblur(L * good, 8.0) / (gblur(good, 8.0) + 1e-6), L)
        if 'fine' in names: out['fine'] = log_bright(Lf, P['fine_sigmas']) * good
        if 'coarse' in names: out['coarse'] = log_bright(Lf, P['coarse_sigmas']) * good
    m = torch.cat([out[n] for n in names], 1)
    if standardize:
        mu = m.new_tensor([NORM[n][0] for n in names]).view(1, -1, 1, 1)
        sd = m.new_tensor([NORM[n][1] for n in names]).view(1, -1, 1, 1)
        m = (m - mu) / sd
    return m
