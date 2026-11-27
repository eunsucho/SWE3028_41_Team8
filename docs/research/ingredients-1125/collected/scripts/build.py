# 사람이 확인한 "어디서부터 어디까지가 전성분인지"(시작·끝 표지)를 적어 두고,
# 캐시한 공식몰 HTML의 텍스트에서 그 구간을 그대로 잘라 CSV로 만든다. 성분 순서·표기는 건드리지 않는다.
# 줄바꿈만 공백으로 바꾼다(템플릿 규칙). 사용: py build.py [--ctx]  (--ctx: 기능성·용량 표기 주변 출력)
import sys, os, re, json, csv, io, hashlib
sys.path.insert(0, os.path.dirname(__file__))
import fetch

OUT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
CSV_PATH = os.path.join(OUT_DIR, "official_mall_20261125.csv")
COLS = ["brand", "name", "volume", "full_ingredients_raw", "source_url", "source_type", "collected_at", "collector",
        "product_class", "functional_types", "mfds_report_seq", "active_ingredients", "danawa_pcode", "evidence_file", "notes"]


def cache_text(url):
    q = urllib_quote(url)
    for key in (hashlib.md5(url.encode()).hexdigest()[:12], hashlib.md5(q.encode()).hexdigest()[:12]):
        p = os.path.join(fetch.SCRATCH, "cache", key + ".html")
        if os.path.exists(p):
            return fetch.text_of(open(p, encoding="utf-8").read())
    raise FileNotFoundError(url)


def urllib_quote(u):
    import urllib.parse
    return urllib.parse.quote(u, safe=":/?&=%#+,;@!$'()*~")


# start: 이 정규식 바로 뒤부터, end: 이 정규식 바로 앞까지 (nth: start의 몇 번째 매치)
PICKS = [
    dict(pcode="66033521", url="https://modamoda.co.kr/product/제로-그레이-블랙-샴푸-10-300g/190/",
         start=r"화장품법에 따라 기재해야 하는 모든 성분\s*", end=r"\s*\n\s*기능성 화장품 식품의약품안전처 심사필 여부",
         brand="모다모다", name="제로 그레이 블랙 샴푸 10", volume="300g", product_class="functional_cosmetic",
         functional_types="탈모증상 완화에 도움을 준다", notes="고시표 '기능성 화장품 식품의약품안전처 심사필 여부: Y'. 기능성 문구는 고시표 '제품 주요 사양' 칸. 다나와 같은 제품 500g(pcode 112674724)도 같은 전성분으로 볼 수 있으나 500g 페이지는 공식몰에 없어 대조 못 함"),
    dict(pcode="7394833", url="https://www.welcosmall.com/shop/detail.php?pno=CAF1A3DFB505FFED0D024130F58C5CFA",
         start=r"\n\s*전성분 \|\s*", end=r"\s*\|\s*\n\s*용량 및 중량",
         brand="과일나라", name="고귀한아름다움 채 지청 자양 샴푸액", volume="520ml", product_class="cosmetic",
         functional_types="", notes="공식몰 상품명 '지청 자양 샴푸액'. 고시표 '기능성유무: 해당없음' (다나와는 탈모증상완화로 표기)"),
    dict(pcode="17780579", url="https://aromatica.co/product/탈모케어-로즈마리-루트-인핸서-100ml/1414/",
         start=r"제조국 한국 \n 전성분 ", end=r"\s*\n",
         brand="아로마티카", name="로즈마리 루트 인핸서", volume="100ml", product_class="functional_cosmetic",
         functional_types="탈모기능성", notes="고시표 '식품의약품안전처 심사 필 유무: 탈모기능성'. 상품정보고시의 전성분을 옮김. 같은 페이지 위쪽 상세 설명의 전성분은 '덱스 판테놀' 대신 '판테놀'로 적혀 있어 두 표기가 다름. 다나와 항목은 리필 100ml"),
    dict(pcode="123134302", url="https://aromatica.co/product/탈모케어-로즈마리-pdrn-스칼프-세럼-100ml/2656/",
         start=r"제조국 한국 \n 전성분 ", end=r"\s*\n",
         brand="아로마티카", name="로즈마리 PDRN 스칼프 세럼", volume="100ml", product_class="functional_cosmetic",
         functional_types="탈모 증상 완화 기능성", notes="고시표 '식품의약품안전처 심사 필 유무: 탈모 증상 완화 기능성'"),
    dict(pcode="111885578", url="https://sabon.co.kr/product/스칼프-스크럽-쿨링-민트/839/",
         start=r"All Ingredients \| ", end=r"\s*\n\s*\|\s*\n\s*사용할 때 주의사항",
         brand="사봉", name="스칼프 스크럽 쿨링 민트", volume="90g", product_class="cosmetic",
         functional_types="", notes="고시표 칸 이름 'All Ingredients'. 수입품(제조국 프랑스, 책임판매 (주)비엔에프통상)"),
    dict(pcode="12334190", url="https://www.kerastase.co.kr/제품/genesis/제네시스-세럼",
         start=r"전성분\s*\n\s*(?=정제수)", end=r"\s*\n",
         brand="케라스타즈", name="제네시스 세럼", volume="90ml", product_class="cosmetic",
         functional_types="", notes="브랜드 공식 사이트(엘오케이 유한회사 운영, 판매 기능 없음). 원문이 쉼표 없이 공백으로 구분됨 — 쪼갤 때 주의"),
    # 104610923 케라스타즈 스티뮬리스트: 씻어내지 않는 스프레이인데 원문 목록에 소듐라우레스설페이트 등 세정 성분이 있고 끝이 잘려 있어
    # 다른 제품(샴푸) 목록으로 보임 → 그 제품의 전성분이라고 확신할 수 없어 CSV에서 뺌 (crawl_log 2-5)
    dict(pcode="93067226", url="https://www.kerastase.co.kr/제품/specifique/serum-potentialiste",
         start=r"전체 성분 리스트 \n ", end=r"\s*\n",
         brand="케라스타즈", name="포텐셜리스테 세럼", volume="90ml", product_class="cosmetic",
         functional_types="", notes="브랜드 공식 사이트(판매 기능 없음). 원문이 쉼표 없이 공백으로 구분됨"),
    dict(pcode="12257480", url="https://www.sisley-paris.com/ko-KR/%EB%A6%AC%EB%B0%94%EC%9D%B4%ED%83%88%EB%9D%BC%EC%9D%B4%EC%A7%95-%EB%B3%BC%EB%A5%98%EB%A7%88%EC%9D%B4%EC%A7%95-%EC%83%B4%ED%91%B8-100190.html",
         start=r"성분\s*(?=AQUA/WATER)", end=r"(?<=ACETYL CEDRENE\.)",
         brand="헤어리추얼바이시슬리", name="리바이탈라이징 볼류마이징 샴푸", volume="", product_class="cosmetic",
         functional_types="", notes="한국 공식 사이트지만 전성분이 영문 INCI로만 적혀 있음(한글 표기 없음). 원문 뒤의 제형 코드 'IL#10A'는 뺌. 페이지에 200ml·500ml가 함께 있어 용량은 비움(다나와 500ml)"),
    dict(pcode="6110194", url="https://www.sisley-paris.com/ko-KR/%EB%A6%AC%EB%B0%94%EC%9D%B4%ED%83%88%EB%9D%BC%EC%9D%B4%EC%A7%95-%ED%8F%AC%ED%8B%B0%ED%8C%8C%EC%9E%89-%EC%84%B8%EB%9F%BC-169210.html",
         start=r"성분\s*(?=정제수, 변성알코올, 글리세린)", end=r"(?<=시트랄\.)",
         brand="헤어리추얼바이시슬리", name="리바이탈라이징 포티파잉 세럼", volume="60ml", product_class="cosmetic",
         functional_types="", notes="같은 몰에 후속 '리바이탈라이징 포티파잉 슈퍼 세럼'(뉴 포뮬러)이 따로 있음. 이 행은 기존 '포티파잉 세럼' 페이지 기준"),
    dict(pcode="40782734", url="https://www.renefurterer.com/kr-kr/p/potisya-potisya-eneojaijing-syampu-3282770109009-dc3af3fd",
         start=r"상세 구성\n ", end=r"\s*\n",
         brand="르네휘테르", name="포티샤 에너자이징 샴푸", volume="600ml", product_class="cosmetic",
         functional_types="", notes="브랜드 한국 공식 사이트(피에르파브르, 판매 기능 없음). 전성분이 영문 INCI(마침표 구분)로만 적혀 있음(한글 표기 없음)"),
    dict(pcode="7865155", url="https://kr.atomy.com/product/000620",
         start=r"기재˙표시하여야 하는 모든 성분 \n ", end=r"\s*\n",
         brand="애터미", name="생모단수", volume="200ml", product_class="functional_cosmetic",
         functional_types="탈모 증상 완화",
         notes="상품정보고시 칸의 원문(오탈자 '소늄시트레이트', '뽕 나무뿌리추출물', '피이지40…' 그대로). 같은 페이지 상세 설명 표에는 '소듐시트레이트', '피이지-40하이드로제네이티드캐스터오일'로 바르게 적힌 목록이 따로 있음. 상세 표 '효과: 탈모 증상 완화(판테놀, 살리실릭애씨드, 멘톨 성분 함유)' — 함량은 없음"),
    dict(pcode="18686792", url="https://curlyshyll.kr/product/커리쉴-퓨리파잉-스케일러-120g/192/",
         start=r"\[전성분\]\s*", end=r"\s*\[사용기한/제조번호\]",
         brand="커리쉴", name="퓨리파잉 스케일러", volume="120g", product_class="cosmetic",
         functional_types="", notes=""),
    dict(pcode="106690976", url="https://nesh.co.kr/product/pdrn-스피큘샷-스칼프-세럼/85/",
         start=r"", end=r"\s*\n",
         brand="네쉬", name="PDRN 스피큘 샷 스칼프 세럼", volume="50ml", product_class="functional_cosmetic",
         functional_types="탈모증상완화", notes="원문이 쉼표 뒤 공백 없이 붙어 있음. 기능성 표기는 고시표가 아니라 상품요약정보('안티에이징 탈모증상완화 기능성 세럼')에서 봄"),
    dict(pcode="19173878", url="https://www.beyond.co.kr/product/detail.html?product_no=1960",
         start=r"주요성분 \| \n ", end=r"\s*\|\s*\n\s*기능성 여부",
         brand="비욘드", name="힐링포스 스캘프 클리닉 세럼", volume="120ml", product_class="functional_cosmetic",
         functional_types="탈모 증상 완화 기능성",
         notes="고시표 칸 이름이 '주요성분'(정제수부터 시작하는 목록이라 전성분으로 보이나 전체인지 용기 확인 필요). 공식몰 상품명 '[탈모증상 완화 기능성] 힐링포스 스캘프 클리닉 두피 세럼 120ml'"),
]


def main():
    ctx = "--ctx" in sys.argv
    rows = []
    for p in PICKS:
        t = cache_text(p["url"])
        if p["pcode"] == "106690976":
            m0 = re.search(r"정제수,변성알코올", t); s = m0.start()
        else:
            m0 = re.search(p["start"], t)
            if not m0:
                print("START NOT FOUND", p["pcode"]); continue
            s = m0.end()
        m1 = re.compile(p["end"]).search(t, s + 5)
        e = m1.start() if m1 else len(t)
        raw = re.sub(r"\s*\n\s*", " ", t[s:e]).strip()
        if ctx:
            print("#####", p["pcode"], p["name"], len(raw))
            print("   RAW:", raw[:120], "...", raw[-80:])
            for m in re.finditer(r"기능성|탈모 ?증상|의약외품", t):
                print("   ctx:", repr(t[max(0, m.start() - 40): m.start() + 60]))
                break
        rows.append({"brand": p["brand"], "name": p["name"], "volume": p["volume"], "full_ingredients_raw": raw,
                     "source_url": p["url"], "source_type": "official_mall", "collected_at": "2026-11-25", "collector": "",
                     "product_class": p["product_class"], "functional_types": p["functional_types"], "mfds_report_seq": "",
                     "active_ingredients": p.get("active", ""), "danawa_pcode": p["pcode"], "evidence_file": "", "notes": p["notes"]})
    buf = io.StringIO()
    w = csv.DictWriter(buf, fieldnames=COLS, quoting=csv.QUOTE_MINIMAL, lineterminator="\n")
    w.writeheader()
    for r in rows:
        # 전성분 칸은 항상 따옴표로 감싼다
        line = io.StringIO(); w2 = csv.writer(line, lineterminator="\n")
        vals = [r[c] for c in COLS]
        out = []
        for c, v in zip(COLS, vals):
            if c == "full_ingredients_raw":
                out.append('"' + v.replace('"', '""') + '"')
            else:
                sio = io.StringIO(); csv.writer(sio, lineterminator="").writerow([v]); out.append(sio.getvalue())
        buf.write(",".join(out) + "\n")
    if not ctx:
        open(CSV_PATH, "w", encoding="utf-8", newline="").write(buf.getvalue())
        print("wrote", CSV_PATH, len(rows))


if __name__ == "__main__":
    main()
