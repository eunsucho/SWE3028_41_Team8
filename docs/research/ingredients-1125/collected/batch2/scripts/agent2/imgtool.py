# 이미지 전성분 보조 도구 (Pillow). 내려받기는 robots 확인 + 3.5초 간격(tool.fetch / fetch.get)만 쓴다.
# 사용:
#   py -I imgtool.py get PAGE_URL IMG_SRC NAME        상세 페이지에 걸린 이미지 1장 받기 → SCRATCH/img/NAME.ext
#   py -I imgtool.py info NAME                         크기
#   py -I imgtool.py tiles NAME [H] [SCALE]           OCR용 타일(SCRATCH/tiles/NAME/) 만들기 (기본 H=1400, 너비 1600 이하로 맞춤)
#   py -I imgtool.py crop NAME x0 y0 x1 y1 OUT [SCALE] 잘라서 확대 → SCRATCH/view/OUT.png
#   py -I imgtool.py overview NAME [W]                 전체를 작게 줄인 미리보기 → SCRATCH/view/NAME_ov.png
import sys, os, glob, urllib.parse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import fetch
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
S = fetch.SCRATCH
for d in ["img", "tiles", "view"]:
    os.makedirs(os.path.join(S, d), exist_ok=True)


def path_of(name):
    g = glob.glob(os.path.join(S, "img", name + ".*"))
    return g[0]


def get(page, src, name):
    u = urllib.parse.urljoin(page, src if not src.startswith("//") else "https:" + src)
    ok, why = fetch.robots(u)
    if not ok:
        print("BLOCKED", u, why); return
    st, fu, body, cs = fetch.get(u)
    ext = os.path.splitext(urllib.parse.urlsplit(u).path)[1].lower() or ".img"
    if st != 200:
        print("HTTP", st, u); return
    p = os.path.join(S, "img", name + ext)
    open(p, "wb").write(body)
    im = Image.open(p)
    print("OK", u, im.size, p)


def tiles(name, H=1400, scale=None):
    im = Image.open(path_of(name)).convert("RGB")
    w, h = im.size
    sc = float(scale) if scale else (2.0 if w < 900 else (1.0 if w <= 1600 else 1600 / w))
    if sc != 1:
        im = im.resize((int(w * sc), int(h * sc)), Image.LANCZOS)
    w, h = im.size
    out = os.path.join(S, "tiles", name)
    os.makedirs(out, exist_ok=True)
    for f in glob.glob(os.path.join(out, "*.png")):
        os.remove(f)
    y, i = 0, 0
    while y < h:
        im.crop((0, y, w, min(h, y + H))).save(os.path.join(out, f"t{i:03d}_{int(y / sc)}.png"))
        i += 1; y += H - 120
    print("tiles", i, "scale", sc, "size", (w, h), out)


def crop(name, x0, y0, x1, y1, out, scale=1.0):
    im = Image.open(path_of(name)).convert("RGB")
    c = im.crop((int(x0), int(y0), int(x1), int(y1)))
    sc = float(scale)
    if sc != 1:
        c = c.resize((int(c.width * sc), int(c.height * sc)), Image.LANCZOS)
    p = os.path.join(S, "view", out + ".png")
    c.save(p); print(p, c.size)


def overview(name, W=400):
    im = Image.open(path_of(name)).convert("RGB")
    sc = int(W) / im.width
    o = im.resize((int(W), max(1, int(im.height * sc))))
    p = os.path.join(S, "view", name + "_ov.png"); o.save(p); print(p, o.size, "orig", im.size)


if __name__ == "__main__":
    a = sys.argv[1:]
    if a[0] == "get":
        get(a[1], a[2], a[3])
    elif a[0] == "info":
        print(Image.open(path_of(a[1])).size)
    elif a[0] == "tiles":
        tiles(a[1], int(a[2]) if len(a) > 2 else 1400, a[3] if len(a) > 3 else None)
    elif a[0] == "crop":
        crop(a[1], *a[2:6], a[6], a[7] if len(a) > 7 else 1.0)
    elif a[0] == "overview":
        overview(a[1], a[2] if len(a) > 2 else 400)
