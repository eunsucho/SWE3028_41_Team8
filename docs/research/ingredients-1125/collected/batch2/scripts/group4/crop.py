# 받은 상세 이미지에서 전성분 부분만 잘라 확대해 저장(스크래치). 사용: py -I -X utf8 crop.py 입력 x0 y0 x1 y1 [배율] [출력이름]
#   또는 py -I -X utf8 crop.py 입력 --thumb 너비   (긴 이미지 전체를 줄여서 보기)
#   또는 py -I -X utf8 crop.py 입력 --tiles 높이 너비  (긴 이미지를 세로 조각으로 나눠 줄여 저장)
import sys, os
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
src = sys.argv[1]
im = Image.open(src).convert("RGB")
base = os.path.splitext(src)[0]
if sys.argv[2] == "--thumb":
    w = int(sys.argv[3])
    h = int(im.height * w / im.width)
    out = base + f"_thumb{w}.png"
    im.resize((w, h), Image.LANCZOS).save(out)
    print(out, im.size, "->", (w, h))
elif sys.argv[2] == "--tiles":
    th, w = int(sys.argv[3]), int(sys.argv[4])
    n = 0
    for y in range(0, im.height, th):
        t = im.crop((0, y, im.width, min(im.height, y + th)))
        t = t.resize((w, int(t.height * w / t.width)), Image.LANCZOS)
        out = base + f"_tile{n}.png"
        t.save(out)
        print(out, y)
        n += 1
else:
    x0, y0, x1, y1 = map(int, sys.argv[2:6])
    s = float(sys.argv[6]) if len(sys.argv) > 6 else 1.6
    name = sys.argv[7] if len(sys.argv) > 7 else f"crop_{y0}"
    c = im.crop((x0, y0, x1, y1))
    c = c.resize((int(c.width * s), int(c.height * s)), Image.LANCZOS)
    out = base + "_" + name + ".png"
    c.save(out)
    print(out, c.size)
