import json, re, sys
base = r"C:/Users/eunsu/Desktop/2026/dupilog"
prods = [json.loads(l) for l in open(base+"/tools/product-crawler/out/products.jsonl", encoding="utf-8")]
ts = open(base+"/app/src/data/products.ts", encoding="utf-8").read()
have = re.findall(r'"brand":\s*"([^"]*)",\s*"name":\s*"([^"]*)"', ts)
havenames = set(n for b,n in have)
out=[]
for p in prods:
    cats = {c["app_category"] for c in p["categories"]}
    pt = p.get("product_type") or ""
    shamp = bool(cats & {"shampoo_hairloss","shampoo_general"}) or "샴푸" in pt
    tonic = bool(cats & {"scalp_care","hairloss_care"})
    if not (shamp or tonic): continue
    if any(x in pt for x in ["린스","트리트먼트","오일"]) and not shamp: continue
    hl = "탈모증상완화" in "".join(p.get("functional_certs") or [])
    pri = 1 if (shamp and hl) else (2 if shamp else 3)
    out.append(dict(pri=pri, pcode=p["id"].split(":")[1], brand=p["brand"], maker=p["maker"], name=p["name"], pt=pt, cats=sorted(cats), certs=p.get("functional_certs"), vol=p.get("volume"), have=p["name"] in havenames))
out.sort(key=lambda x:x["pri"])
for o in out:
    print(o["pri"], o["pcode"], o["brand"], "|", o["maker"], "|", o["name"], "|", o["pt"], "|", ",".join(o["cats"]), "|HAVE" if o["have"] else "")
print(len(out), sum(o["have"] for o in out), len(have), file=sys.stderr)
