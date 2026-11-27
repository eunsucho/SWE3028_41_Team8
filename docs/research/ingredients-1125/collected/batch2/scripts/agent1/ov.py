# 긴 이미지 미리보기: 폭 W로 줄여 높이 H씩 잘라 옆으로 붙임. 사용: py -I ov.py OUT W H IMG1 [IMG2 ...]
import sys, os
from PIL import Image
D = r"C:\Users\eunsu\AppData\Local\Temp\claude\317ed082855200cd\469bbbed-a62e-4845-b5b5-4cf2073d4cb2\scratchpad\agent1\img"
out, W, H = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
cols = []
for f in sys.argv[4:]:
    im = Image.open(os.path.join(D, f)).convert("RGB")
    im = im.resize((W, max(1, int(im.size[1] * W / im.size[0]))))
    for y in range(0, im.size[1], H):
        cols.append(im.crop((0, y, W, min(im.size[1], y + H))))
    cols.append(Image.new("RGB", (6, H), "red"))
c = Image.new("RGB", (sum(x.size[0] + 4 for x in cols), H), "white")
x = 0
for col in cols:
    c.paste(col, (x, 0)); x += col.size[0] + 4
c.save(os.path.join(D, out)); print(out, c.size)
