# 상세 페이지의 상품 상세 이미지 목록만 뽑는다 (robots 확인 + 3.5초 간격은 tool.fetch_ok).
# 사용: py -I imgs.py URL [포함정규식] [--get-last NAME]   마지막 이미지를 받아 미리보기까지 만든다
import sys, os, re, html
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import tool
import imgtool

a = sys.argv[1:]
u = a[0]
pat = a[1] if len(a) > 1 and not a[1].startswith("--") else r"amc\.apglobal|/web/upload/(NNEditor|product)|/detail|/prddetail"
st, fu, h = tool.fetch_ok(u)
t = re.search(r"(?is)<title>(.*?)</title>", h or "")
print("STATUS", st, "TITLE", html.unescape(t.group(1).strip())[:100] if t else None)
imgs = []
for m in re.findall(r'<img[^>]+?(?:ec-data-src|data-src|src)=["\']([^"\']+)["\']', h or ""):
    m = html.unescape(m)
    if re.search(pat, m) and not re.search(r"(?i)emblem|banner|icon|logo|btn|prdHeader|/small/|/big/|/medium/", m) and m not in imgs:
        imgs.append(m)
print("N", len(imgs))
for i in imgs:
    print("  ", i)
if "--get-last" in a and imgs:
    name = a[a.index("--get-last") + 1]
    imgtool.get(u, imgs[-1], name)
    imgtool.overview(name, 400)
