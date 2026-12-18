# 이미지 보조: 크기 확인·세로로 자르기·부분 확대. 파일은 스크래치 img/ 아래.
# py -I img3.py info NAME
# py -I img3.py slice NAME [조각높이=1400]        -> NAME_s0.png ... (가로 900 이하로 줄임)
# py -I img3.py crop NAME x0 y0 x1 y1 [배율=2]     -> NAME_c.png
# py -I img3.py thumb NAME [가로=300]              -> 전체 축소본(어디에 전성분 표가 있는지 찾기)
import sys, os
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
sys.stdout.reconfigure(encoding="utf-8")
import f3
Image.MAX_IMAGE_PIXELS = None
D = os.path.join(f3.SCRATCH, "img")
c, name = sys.argv[1], sys.argv[2]
p = os.path.join(D, name)
im = Image.open(p)
im = im.convert("RGB")
W, H = im.size
base = os.path.splitext(name)[0]
if c == "info":
    print(W, H)
elif c == "slice":
    sh = int(sys.argv[3]) if len(sys.argv) > 3 else 1400
    y, i = 0, 0
    while y < H:
        part = im.crop((0, y, W, min(H, y + sh)))
        if W > 900:
            part = part.resize((900, int(part.size[1] * 900 / W)))
        o = os.path.join(D, f"{base}_s{i}.png"); part.save(o)
        print(o, y, min(H, y + sh))
        y += sh - 60; i += 1
elif c == "crop":
    x0, y0, x1, y1 = map(int, sys.argv[3:7])
    sc = float(sys.argv[7]) if len(sys.argv) > 7 else 2
    part = im.crop((x0, y0, x1, y1))
    part = part.resize((int(part.size[0] * sc), int(part.size[1] * sc)), Image.LANCZOS)
    o = os.path.join(D, f"{base}_c{x0}_{y0}.png"); part.save(o); print(o, part.size)
elif c == "thumb":
    w = int(sys.argv[3]) if len(sys.argv) > 3 else 300
    t = im.resize((w, max(1, int(H * w / W))))
    o = os.path.join(D, f"{base}_thumb.png"); t.save(o); print(o, t.size, "orig", W, H)
