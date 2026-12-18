# 여러 상품 페이지를 받아 전성분 표시 다음 텍스트를 뽑아 jsonl로 저장 (사람이 확인 후 build에서 씀)
# 사용: py -I ex.py OUT.jsonl MARKER_REGEX URL1 URL2 ...   (URL 자리에 @file 이면 파일에서 줄 단위로)
# MARKER 뒤 첫 비어있지 않은 줄(또는 같은 줄 나머지)을 전성분 후보로 본다. 원문은 고치지 않는다.
import sys, os, re, json, html
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import f5

out, marker = sys.argv[1], sys.argv[2]
urls = []
for a in sys.argv[3:]:
    if a.startswith("@"):
        urls += [l.strip() for l in open(a[1:], encoding="utf-8") if l.strip() and not l.startswith("#")]
    else:
        urls.append(a)
fo = open(out, "a", encoding="utf-8")
for u in urls:
    ok, st, fu, h, why = f5.page(u)
    rec = {"url": u, "robots": why, "status": st}
    if ok and h:
        t = f5.text_of(h)
        m = re.search(r"(?is)<title>(.*?)</title>", h)
        rec["title"] = html.unescape(m.group(1)).strip()[:200] if m else None
        h1 = re.search(r"(?is)<h1[^>]*>(.*?)</h1>", h)
        rec["h1"] = re.sub(r"\s+", " ", f5.text_of(h1.group(1))).strip()[:200] if h1 else None
        mm = re.search(marker, t)
        if mm:
            rest = t[mm.end():]
            lines = [x.strip(" |:\t") for x in rest.split("\n")]
            cand = next((x for x in lines if len(x) > 3), "")
            rec["ing"] = cand
            rec["ctx"] = rest[:300]
        else:
            # 표시 없이 '정제수 …'로 시작하는 긴 줄
            for x in t.split("\n"):
                x = x.strip(" |:\t")
                if re.match(r"^(정제수|물|워터|알로에베라잎즙|정제수\(물\))[ ,]", x) and len(x) > 60:
                    rec["ing"] = x
                    rec["unlabeled"] = True
                    break
        rec["vol"] = sorted(set(re.findall(r"\d+(?:\.\d+)?\s?(?:ml|mL|ML|g|G)\b", t)))[:12]
        rec["flags"] = [k for k in ["기능성", "의약외품", "일반의약품", "탈모", "비듬"] if k in t]
    fo.write(json.dumps(rec, ensure_ascii=False) + "\n")
    print(u, "|", rec.get("status"), "|", rec.get("h1") or rec.get("title"), "|", (rec.get("ing") or "NO_ING")[:80], "|", rec.get("vol"), rec.get("flags"))
