# group3.csv 만들기.
# (1) 텍스트 전성분: 캐시한 공식몰 HTML 텍스트에서 사람이 확인한 시작·끝 표지 사이를 그대로 잘라 씀(줄바꿈만 공백으로).
# (2) 이미지 전성분: ocr_rows.py / ocr_rows2.py 에 눈으로 옮긴 값을 씀(notes 맨 앞 'ocr;').
# 사용: py -I build3.py [--show]
import sys, os, re, io, csv
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.stdout.reconfigure(encoding="utf-8")
import f3
from ocr_rows import OCR
from ocr_rows2 import OCR2

OUT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "group3.csv"))
COLS = ["brand", "name", "volume", "full_ingredients_raw", "source_url", "source_type", "collected_at", "collector",
        "product_class", "functional_types", "mfds_report_seq", "active_ingredients", "danawa_pcode", "evidence_file", "notes"]

ARO_S, ARO_E = r"제조국 한국 \n 전성분 ", r"\s*\n"
ARO_N = "상품정보고시 '전성분' 칸. 기능성 칸 '{}'. 제조·책임판매 (주)아로마티카"
NES_S, NES_E = r"\n 전성분 \n", r"\s*\n"
NES_N = "상품정보 '전성분' 칸. 책임판매 주식회사 레이어스코스메틱, 제조업자 '본품에 기재'. 페이지에 기능성 표기 없음"
MIS_S, MIS_E = r"\n 전성분\n ", r"\s*\n"
MIS_N = "상세 안내 '전성분' 칸. 원문이 '피피지-7'에서 끝나 뒤가 잘린 것으로 보임(사이트 원문 그대로 둠). 제품 정보 '용량 700ml', '기능성 해당없음'. 미쟝센 몰(아모레퍼시픽 운영 cafe24)"

TEXT = [
    dict(url="https://aromatica.co/product/탈모케어-티트리-퓨리파잉-샴푸-400ml/1397/", s=ARO_S, e=ARO_E, brand="아로마티카", name="티트리 퓨리파잉 샴푸", volume="400ml",
         pc="functional_cosmetic", ft="탈모 증상 완화", notes=ARO_N.format("탈모 증상 완화 기능성 화장품") + ". 원문 끝 '*리모넨*에센셜오일에서 자연적으로 발견되는 성분'까지 한 줄로 붙어 있어 그대로 둠. 같은 제품 180ml·750ml·리필 500ml 페이지도 있음"),
    dict(url="https://aromatica.co/product/티트리-퓨리파잉-토닉-100ml/1399/", s=ARO_S, e=ARO_E, brand="아로마티카", name="티트리 퓨리파잉 토닉", volume="100ml",
         pc="functional_cosmetic", ft="탈모 증상 완화", notes=ARO_N.format("탈모기능성") + ". 원문 끝 각주 문장이 두 번 반복된 것도 그대로 둠"),
    dict(url="https://aromatica.co/product/탈모케어-퀴노아-프로틴-샴푸-400ml/1404/", s=ARO_S, e=ARO_E, brand="아로마티카", name="퀴노아 프로틴 샴푸", volume="400ml",
         pc="functional_cosmetic", ft="탈모 증상 완화", notes=ARO_N.format("탈모증상완화") + ". 리필 500ml 페이지도 있음"),
    dict(url="https://aromatica.co/product/탈모케어-로즈마리-스칼프-스크럽-165g/1412/", s=ARO_S, e=ARO_E, brand="아로마티카", name="로즈마리 스칼프 스크럽", volume="165g",
         pc="functional_cosmetic", ft="탈모 증상 완화", notes=ARO_N.format("탈모 증상 완화 기능성 화장품")),
    dict(url="https://aromatica.co/product/탈모케어-로즈마리-솔트-스크럽-샴푸-300g/2026/", s=ARO_S, e=ARO_E, brand="아로마티카", name="로즈마리 솔트 스크럽 샴푸", volume="300g",
         pc="functional_cosmetic", ft="탈모 증상 완화", notes=ARO_N.format("탈모 증상 완화 기능성 화장품")),
    dict(url="https://aromatica.co/product/유칼립투스-탈모케어-샴푸-1l/2401/", s=ARO_S, e=ARO_E, brand="아로마티카", name="유칼립투스 탈모케어 샴푸", volume="1L",
         pc="cosmetic", ft="", notes=ARO_N.format("해당 없음") + ". 페이지 위쪽에 '일부가 리뉴얼 되었습니다' 안내 있음. 리필 500ml 페이지도 있음"),
    dict(url="https://aromatica.co/product/레몬그라스-탈모케어-샴푸-1l/2402/", s=ARO_S, e=ARO_E, brand="아로마티카", name="레몬그라스 탈모케어 샴푸", volume="1L",
         pc="cosmetic", ft="", notes=ARO_N.format("해당 없음") + ". 페이지 위쪽에 '일부가 리뉴얼 되었습니다' 안내 있음. 리필 500ml 페이지도 있음"),
    dict(url="https://aromatica.co/product/탈모케어-로즈마리-루트-볼류마이징-스칼프-앰플-20ml/2405/", s=ARO_S, e=ARO_E, brand="아로마티카", name="로즈마리 루트 볼류마이징 스칼프 앰플", volume="20ml",
         pc="functional_cosmetic", ft="탈모 증상 완화", notes=ARO_N.format("탈모 증상 완화 기능성 화장품").replace("제조·책임판매 (주)아로마티카", "제조업자 '제품 내 별도 표기' / 책임판매 (주)아로마티카")),
    dict(url="https://aromatica.co/product/로즈마리제라늄-스칼프-스크럽-165g/2740/", s=ARO_S, e=ARO_E, brand="아로마티카", name="로즈마리&제라늄 스칼프 스크럽", volume="165g",
         pc="cosmetic", ft="", notes="상품정보고시 '전성분' 칸. 고시표에 기능성 칸 없음. 제조·책임판매 (주)아로마티카"),
    dict(url="https://aromatica.co/product/로즈마리-스칼프-스케일링-샴푸-바-135g/1303/", s=ARO_S, e=ARO_E, brand="아로마티카", name="로즈마리 스칼프 스케일링 샴푸 바", volume="135g",
         pc="cosmetic", ft="", notes=ARO_N.format("해당 없음") + ". 고체 샴푸 바. 기존 84개의 '로즈마리 스칼프스케일링 샴푸'(액상)와 다른 제품"),
    dict(url="https://nesh.co.kr/product/소이바이옴-스칼프-밸런싱-샴푸/28/", s=NES_S, e=NES_E, brand="네쉬", name="소이바이옴 스칼프 밸런싱 샴푸", volume=None, pc="cosmetic", ft="", notes=NES_N),
    dict(url="https://nesh.co.kr/product/석류바이옴-스칼프-부스팅-샴푸/43/", s=NES_S, e=NES_E, brand="네쉬", name="석류바이옴 스칼프 부스팅 샴푸", volume=None, pc="cosmetic", ft="", notes=NES_N + ". 원문이 쉼표 뒤 공백 없이 붙어 있음"),
    dict(url="https://nesh.co.kr/product/민트바이옴-스칼프-딥클렌징-샴푸/50/", s=NES_S, e=NES_E, brand="네쉬", name="민트바이옴 스칼프 딥클렌징 샴푸", volume=None, pc="cosmetic", ft="", notes=NES_N),
    dict(url="https://nesh.co.kr/product/민트바이옴-스칼프-퓨리파잉-스크럽/52/", s=NES_S, e=NES_E, brand="네쉬", name="민트바이옴 스칼프 퓨리파잉 스크럽", volume=None, pc="cosmetic", ft="", notes=NES_N),
    dict(url="https://www.miseenscene.com/product/그라토-로즈마리-스칼프-샴푸/72/", s=MIS_S, e=MIS_E, brand="미쟝센", name="그라토 로즈마리 스칼프 샴푸", volume="700ml", pc="cosmetic", ft="", notes=MIS_N),
    dict(url="https://www.miseenscene.com/product/그라토-안티-댄드러프-샴푸/71/", s=MIS_S, e=MIS_E, brand="미쟝센", name="그라토 안티 댄드러프 샴푸", volume="700ml", pc="cosmetic", ft="", notes=MIS_N),
]


def text_rows(show):
    rows = []
    for p in TEXT:
        h = open(os.path.join(f3.SCRATCH, "cache", f3.ckey(p["url"]) + ".html"), encoding="utf-8").read()
        t = f3.text_of(h)
        m0 = re.search(p["s"], t)
        if not m0:
            print("START NOT FOUND", p["url"]); continue
        s = m0.end()
        m1 = re.compile(p["e"]).search(t, s + 5)
        raw = re.sub(r"\s*\n\s*", " ", t[s: m1.start() if m1 else len(t)]).strip()
        vol = p["volume"]
        if vol is None:
            mv = re.search(r"\n 용량 \n\s*([^\n]+)", t)
            vol = mv.group(1).strip() if mv else ""
        if show:
            print("#####", p["brand"], p["name"], vol, len(raw))
            print("   ", raw[:90], "...", raw[-70:])
        rows.append(dict(brand=p["brand"], name=p["name"], volume=vol, full_ingredients_raw=raw, source_url=p["url"],
                         product_class=p["pc"], functional_types=p["ft"], evidence_file="", notes=p["notes"]))
    return rows


def ocr_rows():
    rows = []
    for r in OCR + OCR2:
        rows.append(dict(brand=r["brand"], name=r["name"], volume=r["volume"], full_ingredients_raw=r["ing"], source_url=r["url"],
                         product_class=r["pc"], functional_types=r["ft"], evidence_file=r["img"],
                         notes="ocr; " + r["notes"]))
    return rows


def main():
    show = "--show" in sys.argv
    rows = text_rows(show) + ocr_rows()
    seen = set()
    for r in rows:
        k = (r["brand"], r["name"])
        assert k not in seen, k
        seen.add(k)
        r.update(source_type="official_mall", collected_at="2026-11-26", collector="group3", mfds_report_seq="",
                 active_ingredients="", danawa_pcode="")
        assert "\n" not in r["full_ingredients_raw"]
    buf = io.StringIO()
    buf.write(",".join(COLS) + "\n")
    for r in rows:
        out = []
        for c in COLS:
            v = r[c] or ""
            if c == "full_ingredients_raw":
                out.append('"' + v.replace('"', '""') + '"')
            else:
                s = io.StringIO(); csv.writer(s, lineterminator="").writerow([v]); out.append(s.getvalue())
        buf.write(",".join(out) + "\n")
    if show:
        print("rows", len(rows), "ocr", sum(1 for r in rows if r["notes"].startswith("ocr;")))
        return
    open(OUT, "w", encoding="utf-8", newline="").write(buf.getvalue())
    print("wrote", OUT, len(rows))


if __name__ == "__main__":
    main()
