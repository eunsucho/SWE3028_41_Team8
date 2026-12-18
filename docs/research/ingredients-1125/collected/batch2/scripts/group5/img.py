# 상세 이미지 1장 받기(robots 확인·간격 지킴) + 필요하면 세로로 잘라 확대 저장
# 사용: py -I img.py URL NAME            → img/NAME.jpg 저장, 크기 출력
#       py -I img.py --crop NAME y0 y1 [scale] [x0 x1] → img/NAME_y0_y1.png (확대)
#       py -I img.py --tiles NAME H [scale]   → 높이 H씩 잘라 img/NAME_t{i}.png
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import f5
from PIL import Image

D = os.path.join(f5.SCRATCH, "img")
a = sys.argv[1:]
if a[0] == "--crop":
    name, y0, y1 = a[1], int(a[2]), int(a[3])
    sc = float(a[4]) if len(a) > 4 else 2.0
    im = Image.open(os.path.join(D, name + ".jpg")).convert("RGB")
    x0, x1 = (int(a[5]), int(a[6])) if len(a) > 6 else (0, im.width)
    c = im.crop((x0, y0, x1, min(y1, im.height)))
    c = c.resize((int(c.width * sc), int(c.height * sc)), Image.LANCZOS)
    out = os.path.join(D, f"{name}_{y0}_{y1}.png")
    c.save(out)
    print(out, c.size)
elif a[0] == "--tiles":
    name, H = a[1], int(a[2])
    sc = float(a[3]) if len(a) > 3 else 1.0
    im = Image.open(os.path.join(D, name + ".jpg")).convert("RGB")
    i = 0
    for y in range(0, im.height, H):
        c = im.crop((0, y, im.width, min(y + H, im.height)))
        if sc != 1.0:
            c = c.resize((int(c.width * sc), int(c.height * sc)), Image.LANCZOS)
        out = os.path.join(D, f"{name}_t{i}.png")
        c.save(out)
        print(out, y, c.size)
        i += 1
else:
    url, name = a[0], a[1]
    ok, why = f5.robots(url)
    print("ROBOTS", ok, why)
    if ok:
        st, fu, body, cs = f5.get(url)
        p = os.path.join(D, name + ".jpg")
        open(p, "wb").write(body)
        try:
            im = Image.open(p)
            print(st, p, im.size, len(body))
        except Exception as e:
            print(st, "not image", e, len(body))
