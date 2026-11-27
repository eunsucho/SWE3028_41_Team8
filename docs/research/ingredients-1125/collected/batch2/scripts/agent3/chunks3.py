# 지정 구간을 세로 조각으로 잘라 확대 저장. 사용: py -I chunks3.py NAME y0 y1 [x0=255] [x1=990] [배율=1.25] [조각높이=270]
import sys, os
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
sys.stdout.reconfigure(encoding="utf-8")
import f3
Image.MAX_IMAGE_PIXELS = None
D = os.path.join(f3.SCRATCH, "img")
name, y0, y1 = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
x0 = int(sys.argv[4]) if len(sys.argv) > 4 else 255
x1 = int(sys.argv[5]) if len(sys.argv) > 5 else 990
sc = float(sys.argv[6]) if len(sys.argv) > 6 else 1.25
ch = int(sys.argv[7]) if len(sys.argv) > 7 else 270
im = Image.open(os.path.join(D, name)).convert("RGB")
base = os.path.splitext(name)[0]
y, i = y0, 0
while y < y1:
    p = im.crop((x0, y, x1, min(y1, y + ch + 22)))
    p = p.resize((int(p.size[0] * sc), int(p.size[1] * sc)), Image.LANCZOS)
    o = os.path.join(D, f"{base}_k{y0}_{i}.png"); p.save(o); print(o)
    y += ch; i += 1
