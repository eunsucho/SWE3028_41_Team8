"""단색 면으로 된 캐릭터·일러스트 PNG를 깨끗하게 키운다 (assets/char, assets/illus).

그냥 늘리면 경계가 흐리거나 계단이 보인다. 대신 그림을 색 몇 개의 면으로 나눠
면마다 경계를 큰 해상도에서 매끈하게 다시 그린다 (벡터로 다시 그린 것과 비슷한 결과).
몸통·가닥을 나누는 split_character.py는 400px 기준 좌표를 쓰므로, 나눈 뒤 이 스크립트로 키운다.

    py -m pip install pillow numpy scipy
    py upscale_flat.py --scale 4 ../../app/assets/char/*.png
"""
import argparse
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage


def palette_of(rgb, alpha, max_colors=8, merge=40):
    """불투명 픽셀의 대표 색 (가까운 색은 합친다)"""
    px = rgb[alpha > 250].reshape(-1, 3)
    # 거칠게 묶어 많이 나온 칸부터 고르고, 고른 색은 그 칸 픽셀의 중앙값으로
    keys = (px // 24).astype(int)
    uniq, inv, counts = np.unique(keys, axis=0, return_inverse=True, return_counts=True)
    inv = inv.ravel()
    out = []
    for i in np.argsort(-counts):
        if counts[i] < 30 or len(out) >= max_colors:
            break
        c = np.median(px[inv == i], 0)
        if all(np.abs(c - o).max() > merge for o in out):
            out.append(c)
    # 두 색이 섞인 경계 색(검정+흰색 → 회색 등)은 버린다
    def mixed(c, others):
        for i, p in enumerate(others):
            for q in others[i + 1:]:
                seg = q - p
                t = np.clip(((c - p) * seg).sum() / max((seg ** 2).sum(), 1), 0.05, 0.95)
                if np.abs(c - (p + t * seg)).max() < 18:
                    return True
        return False
    out = [c for i, c in enumerate(out) if not mixed(c, out[:i])]
    if len(out) == 1:  # 색이 하나면 두 번째 이웃으로 같은 색을 둔다
        out.append(out[0])
    return np.array(out)


def weights(rgb, alpha, pal):
    """픽셀마다 각 색(+투명)이 차지하는 비율. 경계 픽셀은 가장 가까운 두 색 사이로 나눈다"""
    h, w, _ = rgb.shape
    k = len(pal)
    # 모든 두 색 쌍 중, 두 색을 섞어 이 픽셀 색에 가장 가깝게 만드는 쌍과 비율
    best = np.full((h, w), np.inf)
    i0 = np.zeros((h, w), int)
    i1 = np.zeros((h, w), int)
    t = np.zeros((h, w))
    for p in range(k):
        for q in range(p + 1, k):
            seg = pal[q] - pal[p]
            tt = np.clip(((rgb - pal[p]) * seg).sum(-1) / max((seg ** 2).sum(), 1), 0, 1)
            dist = ((rgb - (pal[p] + tt[..., None] * seg)) ** 2).sum(-1)
            m = dist < best
            best[m], i0[m], i1[m], t[m] = dist[m], p, q, tt[m]
    a = alpha / 255.0
    wts = np.zeros((h, w, k + 1))
    yy, xx = np.mgrid[:h, :w]
    wts[yy, xx, i0] += a * (1 - t)
    wts[yy, xx, i1] += a * t
    wts[..., k] = 1 - a
    return wts


def upscale(path, scale):
    im = Image.open(path).convert("RGBA")
    arr = np.asarray(im).astype(float)
    rgb, alpha = arr[..., :3], arr[..., 3]
    pal = palette_of(rgb, alpha)
    wts = weights(rgb, alpha, pal)
    W, H = im.width * scale, im.height * scale
    sigma = scale * 0.55
    half = 0.6 / (2.5066 * sigma)  # 경계 전이 폭 약 1.2px
    layers = []
    for j in range(wts.shape[-1]):
        m = Image.fromarray(wts[..., j].astype(np.float32), mode="F").resize((W, H), Image.Resampling.BICUBIC)
        m = ndimage.gaussian_filter(np.asarray(m), sigma)
        x = np.clip((m - 0.5 + half) / (2 * half), 0, 1)
        layers.append(x * x * (3 - 2 * x))
    L = np.stack(layers, -1)
    L /= np.maximum(L.sum(-1, keepdims=True), 1e-6)
    a_out = 1 - L[..., -1]
    col = (L[..., :-1, None] * pal[None, None]).sum(-2) / np.maximum(a_out[..., None], 1e-6)
    out = np.dstack([np.clip(col, 0, 255), a_out * 255]).round().astype(np.uint8)
    out[a_out < 1 / 255, :3] = 0
    Image.fromarray(out, "RGBA").save(path, optimize=True)
    print(f"{Path(path).name}: {im.size} -> {(W, H)}, colors {len(pal)}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("files", nargs="+")
    ap.add_argument("--scale", type=int, default=4)
    args = ap.parse_args()
    for f in args.files:
        upscale(f, args.scale)
