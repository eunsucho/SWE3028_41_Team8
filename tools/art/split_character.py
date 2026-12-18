"""캐릭터 그림(assets/char/normal.png)을 몸통과 머리카락 한 가닥으로 나눈다.

여러 자리 촬영에서 자리를 찍을 때마다 머리카락이 한 가닥씩 채워지게 하려고 (app/src/components/FriendCharacter.tsx).
- body.png : 몸통·눈·입만 (머리카락 지움)
- tuft.png : 가운데 머리카락 한 가닥, 흰색 (앱에서 tintColor로 색을 입히고 회전해서 여러 가닥으로 쓴다)

    py -m pip install pillow numpy scipy
    py split_character.py

아래 좌표·두께는 400px 그림 기준이라 normal.png를 400px로 줄여서 나누고,
나눈 두 장은 upscale_flat.py로 4배(1600px) 키워 저장한다 (큰 화면에서 깨지지 않게).
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

from upscale_flat import upscale

SCALE = 4

CHAR = Path(__file__).resolve().parents[2] / "app" / "assets" / "char"

src = np.asarray(Image.open(CHAR / "normal.png").convert("RGBA").resize((400, 400), Image.Resampling.LANCZOS)).astype(np.int16)
rgb, alpha = src[..., :3], src[..., 3]
dark = (rgb.max(-1) < 90) & (alpha > 0)
white = (rgb.min(-1) > 200) & (alpha > 0)

# 몸통: 검은 픽셀 + 그 테두리 2px(머리카락과 섞인 경계도 검정으로) + 몸통 안 흰 눈·입
mask = np.asarray(Image.fromarray((dark * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3))) > 0
ys = np.arange(src.shape[0])[:, None]
keep = (mask & (alpha > 0)) | (white & (ys > 220))
body = np.zeros_like(src)
body[keep] = src[keep]
edge = keep & ~dark & ~white
keep &= ~(edge & (rgb.max(-1) >= 170))  # 머리카락 색이 진한 경계 픽셀은 버린다
body[~keep] = 0
edge &= keep
body[edge, :3] = 23  # 경계는 몸통 색(#17151C 근처)으로
# 머리카락이 없는 얼굴 쪽(눈·입)은 원본 픽셀을 그대로 쓴다. 위 처리를 거치면 눈 가장자리에 구멍·울퉁불퉁함이 생겨 키우면 보인다
face = ndimage.binary_fill_holes(body[..., 3] > 0) & (ys > 220)
body[face] = src[face]

# 머리 윗선 다시 긋기: 머리카락이 덮고 있던 구간은 윗선이 들쭉날쭉하고 머리카락 색이 섞여 있다.
# 머리카락이 닿지 않은 양옆 기둥에서 윗선 높이(소수점까지)를 재고, 곡선으로 맞춰 가운데 구간을 매끈하게 다시 칠한다
BODY_RGB = (18, 16, 22)  # #121016, 앱의 BODY_COLOR와 같게
H, W = alpha.shape
cover = np.where(dark, alpha, 0) / 255.0


def top_edge(x):
    col = np.where(dark[:, x] & (alpha[:, x] > 250))[0]
    y = col.min()
    return y - cover[max(y - 4, 0):y, x].sum()


hair = (alpha > 0) & ~dark & (rgb.max(-1) >= 90)
solid = [x for x in range(W) if (dark[:, x] & (alpha[:, x] > 250)).any()]
touched = [x for x in solid if hair[max(int(top_edge(x)) - 4, 0):int(top_edge(x)) + 1, x].any()]
t0, t1 = min(touched) - 3, max(touched) + 3
fit_x = [x for x in range(t0 - 45, t1 + 46) if (x < t0 or x > t1) and x in solid]
coef = np.polyfit(fit_x, [top_edge(x) for x in fit_x], 4)
for x in range(t0, t1 + 1):
    e = np.polyval(coef, x)
    yy = np.arange(0, int(e) + 4)
    a = np.clip(yy + 1 - e, 0, 1) * 255
    body[yy, x, :3] = BODY_RGB
    body[yy, x, 3] = a
Image.fromarray(body.astype(np.uint8)).save(CHAR / "body.png")

# 가운데 머리카락: 노란 픽셀(가운데 가닥 색), 몸통에 가려지는 아래쪽은 몸통 위로 조금 더 이어 준다
yellow = (rgb[..., 0] > 180) & (rgb[..., 1] > 140) & (rgb[..., 2] < 120) & (alpha > 0)
xs = np.arange(src.shape[1])[None, :]
tuft_a = np.where(yellow, alpha, 0)
cols = np.where(yellow.any(0))[0]
x0, x1 = cols.min(), cols.max()
low = np.where(yellow.any(1))[0].max()
# 몸통 뒤로 들어가는 뿌리: 가닥 목 폭 그대로 아래로 잇는다 (가닥 전체 폭으로 네모나게 이으면 돌렸을 때 모서리가 머리 밖으로 삐져나온다)
neck = np.where(yellow[low - 3])[0]
tuft_a[low - 3: low + 40, neck.min() + 1: neck.max()] = 255
tuft = np.zeros_like(src)
tuft[..., :3] = 255
tuft[..., 3] = tuft_a
Image.fromarray(tuft.astype(np.uint8)).save(CHAR / "tuft.png")
upscale(CHAR / "body.png", SCALE)
upscale(CHAR / "tuft.png", SCALE)
print("body.png, tuft.png 저장. 가닥 x", x0, x1, "아래 끝 y", low)
