"""두피 현미경 이미지(640x480) 수작업 필터: 털/반사광 마스크, 색 지도, 다중 스케일 블롭/대역 에너지.

입력은 BGR uint8 원본(cv2.imread). 모든 크기 값(px)은 원본 해상도 기준이다(리사이즈하면 같이 바꿔야 함).
  compute_maps(bgr)   -> dict: 마스크/지도(같은 크기). 시각화·추가 입력 채널용
  features(bgr)       -> dict: 이미지당 스칼라 지표. 등급과의 상관 분석용(extract_features.py)

영역 분리(항목마다 같은 영역이 신호이기도, 노이즈이기도 하다):
  hair   어두운 가는 선. black-hat(닫힘 - 원본) 으로 찾는다 — Frangi 와 같은 '능선' 목적인데 수십 배 빠르다.
         굵기는 털 마스크 skeleton 위의 distance transform x2 로 잰다(Frangi 최대 반응 스케일 대신).
  glare  반사광: 밝고 채도 낮고 주변보다 튀는 점. 원본(조명 보정 전)에서 찾는다.
  skin   나머지(털·반사광을 살짝 넓혀 뺀 영역). 대부분 지표의 분석 대상.
털·반사광 자리의 밝기/색은 주변 피부 값으로 메운 뒤(nfill) 블롭·대역 필터를 건다 — 털 가장자리가 가짜 밝은 블롭으로
잡히거나 반사광이 각질로 잡히는 것을 막는다.

값을 정한 근거는 P 의 주석 참고(sample/ 과 등급별 이미지 시각화로 확인: viz_filters.py).
"""
import cv2
import numpy as np
from skimage.morphology import skeletonize

P = dict(
    # --- 털 ---
    hair_kernel=31,       # black-hat 원형 커널 지름. 굵은 털 폭(10~20px)보다 커야 털 전체가 '어두운 골'로 잡힌다
    hair_rel=0.28,        # 상대 어두움 = black-hat / 주변 밝기(닫힘) 임계. 절대값(gray 18~45)은 각질 사이 골·피지 반짝임까지
                          #   잡아 털 면적이 0.5~0.96 로 과검출됐고, 0.3 전후가 피부 질감은 거의 안 잡고 털만 남겼다
    hair_abs=0.85,        # 털 픽셀은 절대적으로도 어두워야 함: max 채널 <= 0.85 x 이미지 중앙값. 큰 흰 각질 사이 피부 틈은
                          #   주변(각질) 대비로만 어두워 상대 기준을 통과했다 -> 이 조건으로 뺀다
    hair_close=5,         # 털 가운데 밝은 반사 줄(폭 3~5px)이 마스크를 끊지 않게 닫힘
    hair_min_area=120,    # 이보다 작은 연결요소는 털이 아님(모공 점, 각질 그림자)
    hair_elong=2.5,       # 연결요소 외접 사각형 장변/단변 이상 또는 면적 큰 것만 털로 인정(둥근 어두운 점 제외)
    thin_width=6.0,       # 이 폭(px) 미만 skeleton 길이 = 가는 털(연모) 비율
    # --- 반사광 ---
    glare_v=200,          # HSV V 하한(0~255)
    glare_s=60,           # HSV S 상한. 반사광은 하얗다(각질도 하얗지만 V 가 덜 높고 tophat 이 약함)
    glare_tophat=30,      # V 의 white top-hat 하한: 주변보다 확 튀는 '작은' 점만
    glare_tophat_d=7,     # top-hat 커널 지름. 피지 반짝임은 1~3px 점이고 미세각질은 5~20px 무광 조각이라
                          #   커널을 작게(7) 하면 각질 내부는 빠지고 반짝임만 남는다(15 는 각질을 반사광으로 잡았다)
    glare_core_v=250,     # 이 이상 포화된 저채도 픽셀은 크기와 무관하게 반사광
    glare_dilate=3,       # 반사광 가장자리 번짐
    # --- 각질(밝은 블롭) ---
    fine_sigmas=(1.5, 2.5),   # 미세각질: 지름 ≈ 2.8σ ≈ 4~7px 조각
    coarse_sigmas=(5.0, 8.0), # 비듬: 지름 ≈ 14~22px 덩어리
    fine_thr=15.0,            # 정규화 LoG 응답(L* 단위) 임계. sample 34장 피부 영역 p90≈6, p99≈14~21 -> 정상 피부는 ~1% 만 넘는 값
    coarse_thr=15.0,          #   (처음 4.0 은 피부 절반 가까이를 블롭으로 잡았다)
    flake_dl=8.0,             # '흰 각질' 면적: L* 가 주변(σ15 평균)보다 이만큼 밝고
    flake_s=0.20,             #   채도(HSV S, 0~1) 이 이하이며 반사광은 아닌 픽셀
    # --- 대역 에너지(DoG, FFT 대신 마스크 안에서 계산) ---
    bands=dict(high=(0.8, 1.6), mid=(2.0, 5.0), low=(8.0, 20.0)),
    # --- 홍반/노란기 ---
    red_sigmas=(4.0, 7.0),    # a* 지도의 둥근 붉은 블롭(모낭 주위 홍반 지름 ≈ 10~20px)
    red_blob_thr=12.0,        # 정규화 LoG 응답(a* 단위) 임계. 피부 p99≈8~17 (2.5 는 화면 전체가 블롭)
    red_low_sigma=25.0,       # 퍼진 홍반 = a* 를 크게 흐린 저주파 성분
    yel_sigmas=(3.0, 6.0),    # 농포(노란 둥근 융기)
    yel_blob_thr=16.0,        # b* LoG 피부 p99≈10~19
)


def shades_of_gray(img, power=6):
    """기기별 조명 색 차이 보정 (cls_multitask/cls_patch 와 동일)"""
    x = img.astype(np.float32)
    illum = np.power(np.mean(np.power(x, power), axis=(0, 1)), 1 / power)
    illum = illum / (np.linalg.norm(illum) + 1e-6) * np.sqrt(3)
    return np.clip(x / (illum + 1e-6), 0, 255).astype(np.uint8)


def disk(d):
    return cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (d, d))


def gblur(x, s):
    return cv2.GaussianBlur(x, (0, 0), s, borderType=cv2.BORDER_REFLECT)


def nblur(x, m, s):
    """정규화 합성곱: 마스크 m(1=유효) 안의 값만으로 가우시안 평균"""
    return gblur(x * m, s) / (gblur(m, s) + 1e-6)


def nfill(x, bad, s=8.0):
    """bad 영역을 주변 유효 값의 가우시안 평균으로 메운다(빠른 inpaint)"""
    good = (~bad).astype(np.float32)
    return np.where(bad, nblur(x, good, s), x).astype(np.float32)


def log_bright(x, sigmas):
    """스케일 정규화 LoG 의 밝은 블롭 응답 max_σ(-σ² ∇²G_σ * x). x 단위 그대로"""
    r = None
    for s in sigmas:
        g = gblur(x, s)
        v = -(s ** 2) * cv2.Laplacian(g, cv2.CV_32F, ksize=3)
        r = v if r is None else np.maximum(r, v)
    return r


def _rel_dark(ch):
    """상대 어두움 = black-hat / 주변 밝기(닫힘 = 털을 지운 배경)"""
    bg = cv2.morphologyEx(ch, cv2.MORPH_CLOSE, disk(P['hair_kernel']))
    return cv2.subtract(bg, ch).astype(np.float32) / (bg.astype(np.float32) + 1)


def hair_mask(corr, lab):
    """두 기준의 합집합:
      max(R,G,B) 가 주변보다 어두움 -> 검은/짙은 털 (짙은 홍반은 R 이 밝아 안 잡힘)
      회색조가 주변보다 어둡고 a* < b* -> 연갈색 털 (max 채널로는 R 이 밝아 놓친다). 갈색 털 a*-b* ≈ -8,
                                           짙은 홍반 ≈ +6 이라 색상으로 홍반을 뺀다."""
    rv = _rel_dark(corr.max(axis=2))  # noqa
    rg = _rel_dark(cv2.cvtColor(corr, cv2.COLOR_BGR2GRAY))
    vmax = corr.max(axis=2)
    dark = vmax <= P['hair_abs'] * np.median(vmax)
    m = (dark & ((rv >= P['hair_rel']) | ((rg >= P['hair_rel']) & (lab[..., 1] < lab[..., 2])))).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, disk(P['hair_close']))
    n, lab_, st, _ = cv2.connectedComponentsWithStats(m, connectivity=8)
    keep = np.zeros(n, bool)
    for i in range(1, n):
        w, h, a = st[i, cv2.CC_STAT_WIDTH], st[i, cv2.CC_STAT_HEIGHT], st[i, cv2.CC_STAT_AREA]
        elong = max(w, h) / max(1, min(w, h))
        keep[i] = a >= P['hair_min_area'] and (elong >= P['hair_elong'] or a >= 8 * P['hair_min_area'])
    return keep[lab_], np.maximum(rv, rg)


def glare_mask(bgr):
    hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV)
    s, v = hsv[..., 1], hsv[..., 2]
    th = cv2.morphologyEx(v, cv2.MORPH_TOPHAT, disk(P['glare_tophat_d']))
    m = ((v >= P['glare_v']) & (s <= P['glare_s']) & (th >= P['glare_tophat'])) | ((v >= P['glare_core_v']) & (s <= 40))
    return cv2.dilate(m.astype(np.uint8), disk(P['glare_dilate'])).astype(bool)


def compute_maps(bgr):
    """마스크와 지도. L/a/b 는 조명 보정 후 CIELAB(L 0~100, a/b 약 -128~127), EI = log(R/G)."""
    corr = shades_of_gray(bgr)
    lab = cv2.cvtColor(corr.astype(np.float32) / 255, cv2.COLOR_BGR2LAB)
    hair, bh = hair_mask(corr, lab)
    glare = glare_mask(bgr)
    near_hair = cv2.dilate(hair.astype(np.uint8), disk(5)).astype(bool)
    skin = ~(near_hair | glare)

    L, a, b = lab[..., 0], lab[..., 1], lab[..., 2]
    f = corr.astype(np.float32) + 1
    ei = np.log(f[..., 2] / f[..., 1])
    S = cv2.cvtColor(corr, cv2.COLOR_BGR2HSV)[..., 1].astype(np.float32) / 255

    bad = ~skin
    Lf, af, bf = nfill(L, bad), nfill(a, bad), nfill(b, bad)
    fine = log_bright(Lf, P['fine_sigmas'])
    coarse = log_bright(Lf, P['coarse_sigmas'])
    flake = (Lf - gblur(Lf, 15) >= P['flake_dl']) & (S <= P['flake_s']) & ~glare & ~hair
    red_blob = log_bright(af, P['red_sigmas'])
    red_low = nblur(a, skin.astype(np.float32), P['red_low_sigma'])
    yel_blob = log_bright(bf, P['yel_sigmas'])
    return dict(corr=corr, hair=hair, hair_rel=bh, glare=glare, skin=skin, L=L, a=a, b=b, ei=ei, S=S, Lf=Lf,
                fine=fine, coarse=coarse, flake=flake, red_blob=red_blob, red_low=red_low, yel_blob=yel_blob)


def _blob_stats(resp, thr, valid):
    """임계 넘는 블롭: 면적 비율(valid 대비)과 개수(연결요소)"""
    m = ((resp >= thr) & valid).astype(np.uint8)
    n = cv2.connectedComponents(m, connectivity=8)[0] - 1
    return float(m.sum() / max(valid.sum(), 1)), float(n)


def _band_energy(Lf, skin):
    """DoG 대역 에너지 RMS(L* 단위). 피부 영역(가장자리 침식)에서만"""
    v = cv2.erode(skin.astype(np.uint8), disk(9)).astype(bool)
    if v.sum() < 500:
        v = skin
    out = {}
    for k, (s1, s2) in P['bands'].items():
        d = gblur(Lf, s1) - gblur(Lf, s2)
        out[f'band_{k}'] = float(np.sqrt(np.mean(d[v] ** 2))) if v.any() else 0.
    return out


def features(bgr):
    """이미지당 스칼라 지표(이름 접두어 = 주로 보는 항목)."""
    M = compute_maps(bgr)
    H, W = M['hair'].shape; A = H * W
    hair, glare, skin = M['hair'], M['glare'], M['skin']
    near_hair = ~skin & ~glare
    o = {}
    # --- 공통 영역 ---
    o['hair_frac'] = float(hair.mean())
    o['glare_frac'] = float(glare.mean())
    o['skin_frac'] = float(skin.mean())
    # --- 탈모: 털 길이/굵기 ---
    sk = skeletonize(hair)
    dt = cv2.distanceTransform(hair.astype(np.uint8), cv2.DIST_L2, 5)
    wid = 2 * dt[sk]
    o['hair_len'] = float(sk.sum() / A * 1000)                      # skeleton px / 1000px²
    o['hair_n'] = float(cv2.connectedComponents(hair.astype(np.uint8))[0] - 1)
    o['hair_width_mean'] = float(wid.mean()) if wid.size else 0.
    o['hair_width_p90'] = float(np.percentile(wid, 90)) if wid.size else 0.
    o['hair_thin_frac'] = float((wid < P['thin_width']).mean()) if wid.size else 0.
    # --- 피지: 반사광(피부 위 / 털 위), 반사 점 개수, 노란기 ---
    o['sebum_glare_skin'] = float((glare & ~near_hair).sum() / A)
    o['sebum_glare_hair'] = float((glare & near_hair).sum() / max(near_hair.sum(), 1))
    o['sebum_glare_n'] = float(cv2.connectedComponents(glare.astype(np.uint8))[0] - 1)
    # --- 각질: 작은/큰 스케일 밝은 블롭, 흰 저채도 면적 ---
    o['scale_fine_frac'], o['scale_fine_n'] = _blob_stats(M['fine'], P['fine_thr'], skin)
    o['scale_coarse_frac'], o['scale_coarse_n'] = _blob_stats(M['coarse'], P['coarse_thr'], skin)
    o['scale_flake_frac'] = float(M['flake'].mean())
    ring = cv2.dilate(hair.astype(np.uint8), disk(9)).astype(bool) & ~hair & ~glare  # 털에 붙은 비듬
    o['scale_flake_hair'] = float((M['flake'] & ring).sum() / max(ring.sum(), 1))
    o.update(_band_energy(M['Lf'], skin))
    o['L_mean'] = float(M['L'][skin].mean()) if skin.any() else 0.
    o['S_mean'] = float(M['S'][skin].mean()) if skin.any() else 0.
    # --- 홍반: 퍼진 붉은기(저주파) vs 둥근 붉은 블롭 ---
    a, ei = M['a'][skin], M['ei'][skin]
    o['red_a_mean'] = float(a.mean()) if a.size else 0.
    o['red_a_p90'] = float(np.percentile(a, 90)) if a.size else 0.
    o['red_ei_mean'] = float(ei.mean()) if ei.size else 0.
    rl = M['red_low'][skin]
    o['red_low_std'] = float(rl.std()) if rl.size else 0.                # 붉은기가 넓게 얼룩진 정도
    o['red_blob_frac'], o['red_blob_n'] = _blob_stats(M['red_blob'], P['red_blob_thr'], skin)
    rb = (M['red_blob'] >= P['red_blob_thr']) & skin
    o['red_blob_contrast'] = float(M['a'][rb].mean() - M['a'][skin & ~rb].mean()) if rb.any() and (skin & ~rb).any() else 0.
    # --- 노란기 / 농포 ---
    o['yel_b_mean'] = float(M['b'][skin].mean()) if skin.any() else 0.
    o['yel_blob_frac'], o['yel_blob_n'] = _blob_stats(M['yel_blob'], P['yel_blob_thr'], skin)
    return o
