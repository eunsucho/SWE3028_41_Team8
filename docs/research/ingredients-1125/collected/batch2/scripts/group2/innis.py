# 이니스프리 상품 페이지(서버 렌더 HTML 안 JSON)에서 제품명·용량·기능성·전성분 값을 뽑아 보여 준다.
# 사용: py -I innis.py ID [ID ...]
import sys, os, re, json, html
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import tool


def js_str(s):
    try:
        return json.loads('"' + s + '"')
    except Exception:
        return s


def info(pid):
    u = f"https://www.innisfree.com/kr/ko/dp/product/{pid}"
    st, fu, h = tool.fetch_ok(u)
    if not h:
        print(pid, "FAIL", st); return None
    t = re.search(r"(?is)<title>(.*?)</title>", h)
    title = html.unescape(t.group(1)).replace(" | 이니스프리", "").strip() if t else ""
    rec = {"id": pid, "url": u, "title": title}
    for key, lab in [("ingr", r"모든 성분"), ("vol", r"용량 또는 중량"), ("func", r"기능성 화장품"), ("kind", r"제품 주요 사양")]:
        m = re.search(r'"[^"]*' + lab + r'[^"]*",\s*"((?:[^"\\]|\\.)*)"', h)
        rec[key] = js_str(m.group(1)) if m else None
    print(json.dumps(rec, ensure_ascii=False))
    return rec


if __name__ == "__main__":
    for p in sys.argv[1:]:
        info(p)
