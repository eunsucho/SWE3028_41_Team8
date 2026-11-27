# 여러 몰의 sitemap.xml에서 샴푸·두피 제품 URL 후보를 뽑는다(도메인 사이 병렬, 도메인 안은 순서대로 3.5초 간격).
# 사용: py -I smap3.py out.tsv dom1 dom2 ...
import sys, os, re, html, urllib.parse, concurrent.futures as cf
sys.path.insert(0, os.path.dirname(__file__))
import f3

KW = re.compile(r"샴푸|shampoo|토닉|tonic|스케일|scal|세럼|serum|앰플|ampoule|두피|탈모|스칼프|스캘프|헤어로스|엑스폴리|스크럽|에센스|부스터", re.I)
EXC = re.compile(r"린스|컨디셔너|트리트먼트|treatment|conditioner|헤어팩|마스크|오일|바디|body|클렌징폼|폼클렌|선크림|토너패드|세트상품x", re.I)


def one(d):
    base = "https://" + d
    out, seen, queue = [], set(), [base + "/sitemap.xml"]
    msg = []
    while queue and len(seen) < 8:
        u = queue.pop(0)
        if u in seen:
            continue
        seen.add(u)
        st, fu, x, src = f3.fetch_html(u)
        if st != 200:
            msg.append(f"{u}:{st}")
            continue
        locs = [html.unescape(l.strip()) for l in re.findall(r"<loc>(.*?)</loc>", x, re.S)]
        if "<sitemapindex" in x:
            locs.sort(key=lambda l: 0 if re.search(r"prod|goods|item", l, re.I) else 1)
            queue.extend(locs)
        else:
            for l in locs:
                dl = urllib.parse.unquote(l)
                if "/product/" in dl or "product_no=" in dl or "goods" in dl:
                    out.append(dl)
    return d, out, msg


def main():
    dst = sys.argv[1]
    with cf.ThreadPoolExecutor(12) as ex, open(dst, "a", encoding="utf-8") as f:
        for d, out, msg in ex.map(one, sys.argv[2:]):
            hit = [u for u in out if KW.search(u) and not EXC.search(u)]
            print(f"## {d}: products {len(out)}, candidates {len(hit)} {msg}")
            for u in hit:
                f.write(f"{d}\t{u}\n")
                print("  ", u)


main()
