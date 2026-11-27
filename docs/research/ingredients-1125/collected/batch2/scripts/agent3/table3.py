# 긴 상세 이미지 아래쪽 정보 표의 가로 구분선을 찾아 칸(행) 높이를 출력하고, 가장 높은 칸(보통 전성분)을 잘라 둔다.
# 사용: py -I table3.py NAME [아래쪽 px=6000] [x0=255] [x1=990] [배율=1.25] [조각높이=260] [--seg k (k번째로 높은 칸)]
import sys, os
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
sys.stdout.reconfigure(encoding="utf-8")
import f3
Image.MAX_IMAGE_PIXELS = None
D = os.path.join(f3.SCRATCH, "img")
a = [x for x in sys.argv[1:] if not x.startswith("--")]
name = a[0]
tail = int(a[1]) if len(a) > 1 else 6000
x0 = int(a[2]) if len(a) > 2 else 255
x1 = int(a[3]) if len(a) > 3 else 990
sc = float(a[4]) if len(a) > 4 else 1.25
ch = int(a[5]) if len(a) > 5 else 260
k = int(sys.argv[sys.argv.index("--seg") + 1]) if "--seg" in sys.argv else 0
im = Image.open(os.path.join(D, name)).convert("L")
W, H = im.size
top = max(0, H - tail)
g = im.crop((0, top, W, H))
px = g.load()
gw, gh = g.size
lx0, lx1 = int(gw * 0.05), int(gw * 0.95)
seps = []
for y in range(gh):
    row = [px[x, y] for x in range(lx0, lx1, 3)]
    m = sum(row) / len(row)
    # 구분선: 행 전체가 고르게 배경보다 조금 어두움 (글자 행은 들쭉날쭉)
    if 120 < m < 235 and max(row) - min(row) < 40:
        if not seps or y - seps[-1][1] > 2:
            seps.append([y, y])
        else:
            seps[-1][1] = y
segs = []
for i in range(len(seps) - 1):
    y0, y1 = seps[i][1] + 1, seps[i + 1][0]
    if y1 - y0 > 25:
        segs.append((y1 - y0, y0 + top, y1 + top))
print("H", H, "segments(top->bottom):", [(s[1], s[0]) for s in sorted(segs, key=lambda s: s[1])])
if not segs:
    sys.exit()
best = sorted(segs, reverse=True)[k]
h, y0, y1 = best
print("pick", y0, y1, h)
base = os.path.splitext(name)[0]
y, i = y0, 0
col = Image.open(os.path.join(D, name)).convert("RGB")
while y < y1:
    part = col.crop((x0, y, x1, min(y1, y + ch + 20)))
    part = part.resize((int(part.size[0] * sc), int(part.size[1] * sc)), Image.LANCZOS)
    o = os.path.join(D, f"{base}_t{i}.png"); part.save(o); print(o)
    y += ch; i += 1
