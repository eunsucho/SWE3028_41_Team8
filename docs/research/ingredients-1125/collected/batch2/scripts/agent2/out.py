# agent2 결과 CSV 한 줄씩 덧붙이기 + 중복 확인.
# 사용(모듈): import out; out.add(dict(...))
# 사용(CLI):  py -I out.py dup "키워드"   기존 84개·agent1/3/4/5·agent2에서 이름 검색
#            py -I out.py addjson FILE   JSON 객체 1개(또는 목록) 파일을 행으로 추가
import sys, os, csv, json, re
sys.stdout.reconfigure(encoding="utf-8")
HERE = os.path.dirname(os.path.abspath(__file__))
B2 = os.path.normpath(os.path.join(HERE, "..", ".."))
OUT = os.path.join(B2, "agent2.csv")
COLS = "brand,name,volume,full_ingredients_raw,source_url,source_type,collected_at,collector,product_class,functional_types,mfds_report_seq,active_ingredients,danawa_pcode,evidence_file,notes".split(",")


def norm(s):
    return re.sub(r"[\s\-\(\)\[\]·,./]+", "", s or "").lower()


def known():
    ks = []
    p = os.path.join(B2, "existing_products.txt")
    for l in open(p, encoding="utf-8"):
        if l.strip():
            parts = l.rstrip("\n").split("\t")
            ks.append(("existing", parts[0], parts[-1]))
    for f in ["agent1.csv", "agent3.csv", "agent4.csv", "agent5.csv", "agent6.csv", "agent2.csv"]:
        fp = os.path.join(B2, f)
        if os.path.exists(fp):
            for r in csv.DictReader(open(fp, encoding="utf-8")):
                ks.append((f, r["brand"], r["name"]))
    return ks


def dup(q):
    nq = norm(q)
    for src, b, n in known():
        if nq in norm(n) or nq in norm(b + n):
            print(src, "|", b, "|", n)


def add(r):
    new = not os.path.exists(OUT)
    row = {c: "" for c in COLS}
    row.update(source_type="official_mall", collected_at="2026-11-26", collector="agent2")
    row.update({k: v for k, v in r.items() if k in COLS})
    row["full_ingredients_raw"] = re.sub(r"\s*[\r\n]+\s*", " ", row["full_ingredients_raw"]).strip()
    for src, b, n in known():
        if src == "agent2.csv" and norm(n) == norm(row["name"]):
            print("SKIP already in agent2:", row["name"]); return False
    with open(OUT, "a", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=COLS, quoting=csv.QUOTE_MINIMAL)
        if new:
            w.writeheader()
        w.writerow(row)
    print("ADDED", row["brand"], row["name"], len(row["full_ingredients_raw"]))
    return True


if __name__ == "__main__":
    a = sys.argv[1:]
    if a[0] == "dup":
        dup(a[1])
    elif a[0] == "addjson":
        d = json.load(open(a[1], encoding="utf-8"))
        for r in (d if isinstance(d, list) else [d]):
            add(r)
