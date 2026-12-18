# 큰 상세 이미지에서 전성분 표 위치를 찾는다: 타일로 나눠 Windows OCR(ko) → 키워드 줄의 원본 y좌표 출력.
# 찾은 위치는 crop용일 뿐이고, 전성분 글자는 사람이 잘라 낸 이미지를 직접 보고 옮긴다.
# 사용: py -I locate.py NAME [H] [SCALE] [kw정규식]
import sys, os, re, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import imgtool
S = imgtool.S
name = sys.argv[1]
H = int(sys.argv[2]) if len(sys.argv) > 2 else 2000
sc = sys.argv[3] if len(sys.argv) > 3 else "1"
kw = sys.argv[4] if len(sys.argv) > 4 else r"모든\s*성분|전성분|전\s*성분|성분명|정제수|용량|중량|기능성|주의사항|품질보증|제조업자|샴푸|토닉|세럼|스케일러"
imgtool.tiles(name, H, sc)
td = os.path.join(S, "tiles", name)
out = os.path.join(S, "ocr", name + ".txt")
os.makedirs(os.path.dirname(out), exist_ok=True)
ps = os.path.join(os.path.dirname(os.path.abspath(__file__)), "winocr.ps1")
subprocess.run(["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", ps, "-Dir", td, "-Out", out], capture_output=True)
scale = float(sc)
off = 0
rows = []
for line in open(out, encoding="utf-8"):
    m = re.match(r"##TILE t\d+_(\d+)\.png", line)
    if m:
        off = int(m.group(1)); continue
    m = re.match(r"\[(\d+)\] (.*)", line)
    if m:
        y = off + int(int(m.group(1)) / scale)
        rows.append((y, m.group(2).strip()))
seen = set()
for y, t in sorted(rows):
    if re.search(kw, t) and (y // 10, t) not in seen:
        seen.add((y // 10, t))
        print(y, t[:90])
