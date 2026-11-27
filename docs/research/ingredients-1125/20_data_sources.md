# 20. 전성분·성분 사전 데이터 확보 경로 조사

- 조사일: 2026-11-25
- 목적: Supabase `products`(전성분 있는 72개, `source` 비어 있음)와 `ingredients`(16개)를 늘리고 근거를 붙일 때, 어떤 경로가 합법적이고 현실적인지 정리한다.
- 확인 방법: 웹 검색, 페이지 몇 개 열람, robots.txt 확인, 공공데이터포털 API 명세(swagger) 확인. 로그인·회원가입·API 키 신청은 하지 않았다. 대량 수집도 하지 않았다.
- 표기: **확인** = 이번에 원문 페이지에서 직접 봄 / **2차** = 기사·협회 요약으로만 봄 / **미확인** = 찾지 못했거나 열어 보지 못함 / **추정** = 확인한 사실에서 미루어 본 것

---

## 0. 한눈에 보기

| 경로 | 주는 것 | 전성분? | 자동 수집 | 두피로그에 쓰기 | 비고 |
|---|---|---|---|---|---|
| 식약처 기능성화장품 보고품목정보 API | 품목명·업체·효능효과·용법·보고일 | **없음** (확인) | 가능 (키 필요) | ○ 기능성 여부·보고번호 검증용 | 전성분 출처로는 못 씀 |
| 식약처 의약외품 제품 허가정보 API | 주성분·첨가제·효능효과 | 의약외품만 있음 | 가능 (키 필요) | △ 탈모 샴푸는 2017년 기능성화장품으로 넘어가서 해당 제품이 적을 것 (추정) | |
| 식약처 의약품 제품 허가정보 API | 원료성분(상세)·전문/일반 | 의약품만 있음 | 가능 (키 필요) | △ 케토코나졸 샴푸 같은 약국 제품용 | `kind='pharmacy'` 근거 |
| 식약처 화장품 원료성분정보 API | 표준명·영문명·CAS·기원·이명 | 성분 사전 | 가능 (키 필요) | ◎ 성분 이름 맞추기의 기준 | 이용 제한 없음 |
| 식약처 화장품 사용제한 원료정보 / 규제정보 API | 고시 원료명·한도·단서조항, 국가별 금지·제한 | 성분 사전 | 가능 (키 필요) | ◎ `caution` 근거 | 이용 제한 없음 |
| 의약품안전나라(nedrug) 웹 검색 | 기능성화장품·의약외품 상세 | 미확인 | **불가** (robots.txt `Disallow: /`) | ○ 사람이 하나씩 찾아보기만 | |
| 대한화장품협회(KCIA) 성분사전 | 표준명·INCI·CAS·배합목적·국내 한도 | 성분 사전 (제품 없음) | 약관상 영리 이용 금지, 크롤링 조항 없음 | ○ 사람이 확인하는 대조용 | 전체 내려받기·API 없음 (확인 범위 안) |
| 브랜드 공식몰 상세페이지 | 전성분(법정 표시) | 있음, 다만 이미지인 경우 많음 | 몰마다 다름 | ◎ 사람이 옮겨 적는 주 경로 | 표본 1곳: 텍스트 없음, 이미지 30장 |
| 올리브영·쿠팡·네이버쇼핑·11번가 | 상품정보 제공고시의 전성분 | 있음 | **불가** (봇 차단·robots 전면 금지) | ○ 사람이 보고 옮겨 적기만 | |
| 화해·글로우픽 | 성분 DB (화해 37만 제품, 2차) | 있음 | **불가** (robots가 API·상품정보 경로 금지, 공개 API 없음) | ✕ 데이터 가져오기 금지 | 약관 원문 미확인 |
| Open Beauty Facts | 바코드별 제품·성분 (ODbL) | 있음 | 가능 (전체 덤프 제공) | ✕ 한국 제품 52개뿐, 샴푸 미확인 | 동일조건 공유 의무 |
| EU CosIng | INCI·CAS·EC·기능·EU 규제 | 성분 사전 | 웹 검색 가능, 공식 API 명세 미확인 | ○ 영문 INCI 대조용 | |
| PubChem PUG REST | 이름 → CID·동의어·CAS | 성분 사전 (한글 없음) | 가능 (키 없음) | ○ 영문 동의어·CAS 확인용 | |

**결론 먼저**: 전성분 텍스트를 한꺼번에 주는 합법적인 공개 DB는 찾지 못했다. 식약처 API는 기능성 여부, 성분 이름, 규제 한도를 맞추는 데 쓰고, 전성분 자체는 **사람이 공식몰·판매처 상세페이지나 제품 용기를 보고 옮겨 적는 것**이 현실적인 유일한 경로다 (4장).

---

## 1. 제품 전성분 확보 경로

### 1-1. 식약처 공공데이터 (data.go.kr OpenAPI)

공통 조건 (각 API 상세 페이지에서 확인):
- 제공: 식품의약품안전처, REST, JSON/XML, 무료, 업데이트 "실시간"
- **이용허락범위: 제한 없음**
- 키: `serviceKey`가 필수. 공공데이터포털 회원가입 후 API마다 활용신청을 해야 한다 (이번에는 신청하지 않음). 개발계정은 **자동승인**, 하루 **10,000건**. 운영계정은 활용사례를 등록하면 트래픽을 늘릴 수 있다.
- 응답 필드는 data.go.kr 상세 페이지에 들어 있는 swagger 명세에서 확인했다. 페이지 본문 표에는 `header/body`만 나와서 명세를 따로 봤다.
- 데이터 건수(totalCount)는 키가 없어 호출하지 못했다 → **미확인**.

#### (1) 기능성화장품 보고품목정보 — 전성분 없음
- 페이지: https://www.data.go.kr/data/15095680/openapi.do (수정일 2026-08-10)
- 엔드포인트: `https://apis.data.go.kr/1471000/FtnltCosmRptPrdlstInfoService01`
  - `/getRptPrdlstInq01` 보고품목정보 조회. 요청 변수: `item_seq`, `item_name`, `cosmetic_report_seq`
  - `/getRptEntpInq01` 보고품목업체정보 조회. 요청 변수: `entp_seq`, `entp_name`, `bizrno`
- 응답 필드 (보고품목, 확인): `COSMETIC_REPORT_SEQ`(화장품보고일련번호), `ITEM_SEQ`, `ITEM_NAME`, `REPORT_FLAG_NAME`, `MANUF_NAME`, `MANUF_COUNTRY_NAME`, `ITEM_PH`, `COSMETIC_STD_NAME`, `ENTP_NAME`, `REPORT_DATE`, `CANCEL_APPROVAL_YN`, `EE_CODE`/`EE_NAME`(효능효과), `USAGE_DOSAGE`, `EE_DOC_DATA`(효능효과), `UD_DOC_DATA`(용법용량), `NB_DOC_DATA`(주의사항), `SPF`, `PA`, `EFFECT_YN1~3`(미백·주름·자외선) 등
- **전성분·유효성분·함량 필드는 없다** (확인).
- 쓸 곳: 제품이 실제로 "탈모 증상의 완화에 도움" 기능성으로 보고됐는지, 취하되지 않았는지(`CANCEL_APPROVAL_YN`) 확인하고 보고번호를 저장한다. 다나와 수집기의 `functional_certs`(판매처 표기)를 공식 데이터로 검증하는 데 맞다.
- 규모: 미확인. 참고로 다나와 수집분 335개 가운데 "탈모증상완화" 표기는 109개였다 (`tools/product-crawler/README.md`).

#### (2) 의약외품 제품 허가정보 — 주성분·첨가제 있음
- 페이지: https://www.data.go.kr/data/15095679/openapi.do (수정일 2025-09-11)
- 엔드포인트: `https://apis.data.go.kr/1471000/QdrgPrdtPrmsnInfoService03/getQdrgPrdtPrmsnInfoInq03`
- 응답 필드 (확인): `ITEM_SEQ`, `ITEM_NAME`, `ENTP_NAME`, `ITEM_PERMIT_DATE`, `ITEM_NO`, `CANCEL_CODE_NAME`/`CANCEL_DATE`, **`MAIN_INGR`(주성분)**, **`ADIT_INGR`(첨가제)**, `CLASS_NO`/`CLASS_NO_NAME`(품목코드), `PERMIT_KIND_CODE_NM`, `EE_DOC_DATA`, `UD_DOC_DATA`, `NB_DOC_DATA`
- 주의: 탈모 증상 완화 제품은 **2017-05-30부터 의약외품에서 기능성화장품으로 전환**됐다 (식약처 "의약외품의 기능성화장품 전환 절차 안내", 2017-04-27, 확인). 지금 파는 탈모 샴푸는 대부분 (1)에 있고 (2)에는 적을 것이다 (추정). 취하되지 않은 샴푸 품목이 얼마나 남았는지는 키가 없어 미확인이다.
- `ADIT_INGR`에 첨가제가 빠짐없이 들어 있는지도 응답을 못 봐서 미확인이다.

#### (3) 의약품 제품 허가정보 — 약국 샴푸용
- 페이지: https://www.data.go.kr/data/15095677/openapi.do
- 엔드포인트: `https://apis.data.go.kr/1471000/DrugPrdtPrmsnInfoService08`
  - `/getDrugPrdtPrmsnInq08` 목록: `ITEM_NAME`, `ENTP_NAME`, `SPCLTY_PBLC`(전문/일반), `ITEM_INGR_NAME`(주성분), `BIG_PRDT_IMG_URL` 등
  - `/getDrugPrdtPrmsnDtlInq08` 상세: `MATERIAL_NAME`(원료성분), `ETC_OTC_CODE`, `EE_DOC_ID`, `UD_DOC_ID`, `NB_DOC_ID` 등
- 쓸 곳: 케토코나졸 2% 샴푸 같은 약국 제품. 니조랄 2%액은 일반의약품으로 약국에서 판다 (데일리팜 2차). 앱의 `ingredients.kind = 'pharmacy'` 안내 근거로 쓸 수 있다. 일반 쇼핑 제품 DB로는 맞지 않는다.

#### (4)~(6) 성분 쪽 API는 2장·3장에 정리

### 1-2. 의약품안전나라 (nedrug.mfds.go.kr) 웹 검색
- robots.txt: `User-agent: * / Disallow: /` (확인) → **자동 수집 불가**.
- 사람이 브라우저로 기능성화장품(보고)·의약외품을 찾아보는 것은 괜찮다. 다만 기능성화장품 상세 화면에 원료와 분량이 나오는지는 robots 때문에 열어 보지 않았다 → **미확인**.
- 같은 데이터가 (1)·(2) API로 나오므로, 자동으로 할 일은 API로 하는 게 맞다.

### 1-3. 법정 표시 의무 — 왜 상세페이지에 전성분이 있나
- 화장품 전성분 표시제는 2008-10-18부터 시행됐다 (KCIA FAQ, 확인). 제조에 쓴 모든 성분을 용기·포장에 한글로 표시하고, 많이 든 것부터 적는다 (식약처 자료, 2차).
- 예외 (2013년 개정 자료 기준, 현행 여부 미확인): 10ml(g) 이하 포장은 전성분 표시 의무가 없다. 10ml 초과~50ml 이하는 일부만 표시할 수 있는데, 이때도 기능성 효능 원료, 배합한도 고시 원료, 샴푸·린스의 인산염 등은 빼지 못한다. 제조 과정에서 제거된 성분이나 원료에 딸려 들어온 미량 보존제·안정화제는 생략할 수 있다. pH 조절 성분은 중화 생성물로 적을 수 있다.
  - → **전성분에 없다고 해서 정말 안 든 것은 아닐 수 있다.** 앱 문구에 넣을 만하다.
- 온라인 판매: 판매 페이지의 "상품정보 제공고시" 표에 **"화장품법에 따라 기재·표시하여야 하는 모든 성분"** 항목이 있다. G마켓 판매 페이지에서 확인했다. 공정위 고시 원문은 미확인이다. 판매처가 이 칸에 "상세페이지 참조"라고만 적고 실제 전성분을 이미지에 넣는 경우가 있다.
- 2024-02-07 시행 개정 화장품법은 성분 등 표시사항의 기재 위치를 명확히 했다 (korea.kr 2차).

### 1-4. 제조사 공식몰·판매처 상세페이지

| 사이트 | robots.txt (확인) | 비고 |
|---|---|---|
| 올리브영 | robots.txt 대신 "잠시만 기다려 주세요" 봇 검사 페이지 | 기존 수집기에서도 403/418 (README) |
| 쿠팡 | robots.txt부터 403 Access Denied | |
| 네이버 쇼핑 검색 (search.shopping.naver.com) | `User-agent: * / Disallow: /` | |
| 스마트스토어 | ClaudeBot·GPTBot 등 AI 봇 명시 차단 | |
| 11번가 | `User-agent: * / Disallow: /` (검색엔진만 허용) | |
| 아모레몰 (아모레퍼시픽 공식몰) | 허용 목록에 없는 봇은 `Disallow: /` | |
| 닥터포헤어 공식몰 (Cafe24) | 관리자·회원·API 경로만 막음 | 상품 페이지 1개 확인: HTML 텍스트에 전성분 없음, 상세 이미지 30장 → OCR이 필요하다 |

- 각 몰의 이용약관(자동 수집 금지 조항)은 원문을 열어 보지 못했다 → **미확인**. 다만 robots.txt가 막거나 봇 검사를 하는 곳은 **자동 수집하지 않는다**. 수집기 README의 "차단을 우회하지 않는다"는 원칙과 같다.
- 사람이 브라우저로 상세페이지를 보고 전성분을 옮겨 적는 것은 일반 열람이라 robots와 상관없다. 출처 URL과 수집일을 남기면 된다.
- 상세 이미지를 OCR로 읽는 것은 사람이 받은 이미지 한 장씩에 쓸 때만 현실적이다. 이미지 저작권은 브랜드·판매처에 있다 (README 5장). **원본 이미지는 내부 검수용으로만 두고 앱이나 공개 저장소에 올리지 않는다.**

### 1-5. 화해·글로우픽 등 앱 DB — 가져오기 금지

- **화해** (hwahae.co.kr) robots.txt (확인): `/api/`, `/app/`, `/hwahae-rank`, `/product-search`, `/hwahae-award`, `/goods-view`, `/product-information`, `/curators-*` 금지. 성분·상품 정보 경로와 API가 막혀 있다. 기존 수집기는 상품 페이지에서도 봇 검사를 만났다 (README).
- **글로우픽** (glowpick.com) robots.txt (확인): `/api`, `/searches`, `/webview`, `/profiles`, `/documents`, `/deep-link`, `/dev` 금지. 기존 수집기는 403/418을 받았다 (README).
- 공개 API: 둘 다 개발자용 공개 API를 찾지 못했다. 화해 운영사 버드뷰는 기업·학교와 제휴할 때만 데이터를 제공한 사례가 있다 (신세계디에프 2025, 동덕여대 2016, 2차).
- 약관: 두 곳 모두 약관 페이지가 스크립트로 그려져서 조문을 읽지 못했다 → **조문은 미확인**.
- **판단: 두피로그에 쓰면 안 된다.** robots.txt가 API와 상품정보 경로를 명시적으로 막고 공개 API도 없다. 앱 화면을 손으로 옮겨 적어 DB를 만드는 것도 결국 그 회사 DB를 복제하는 것이다. 원래 출처인 브랜드·판매처 상세페이지나 제품 용기에서 직접 가져와야 한다.
  - 참고 (일반론, 이번에 법조문을 확인하지 않음): DB 전부나 상당 부분을 복제하면 저작권법상 데이터베이스제작자 권리 문제가 생길 수 있다.

### 1-6. Open Beauty Facts (오픈 데이터)
- 데이터 (확인, https://world.openbeautyfacts.org/data): 전체 MongoDB 덤프, JSONL(`openbeautyfacts-products.jsonl.gz`), CSV(탭 구분), Parquet(Hugging Face). 매일 밤 새로 만든다. 단건 API는 `https://world.openbeautyfacts.org/api/v2/product/{barcode}.json`. API로 DB를 긁으면 차단될 수 있으니 덤프를 받으라고 안내한다.
- 라이선스: DB는 **ODbL 1.0**, 내용은 DbCL 1.0, 이미지는 CC BY-SA. 출처를 표기해야 하고, 고친 DB를 공개적으로 쓰면 **ODbL로 다시 공개해야 한다(동일조건 공유)**. 앱에서 사용자가 제품을 추가하게 하면 그 기여를 OBF에 돌려보내라는 요구도 있다.
- 한국 커버리지 (확인): 국가 페이지(`/country/south-korea`)에 **제품 52개**. 샴푸가 있는지, 한국어 성분이 있는지는 미확인이다.
- **판단: 주 경로로는 부적합하다.** 넣으면 우리 `products` 표 전체가 ODbL 동일조건 공유 대상이 될 수 있다.

---

## 2. 성분 이름 정규화 (한글 표준명 ↔ INCI ↔ CAS)

### 2-1. 식약처 화장품 원료성분정보 API — 기준으로 쓸 것
- 페이지: https://www.data.go.kr/data/15111774/openapi.do (수정일 2025-08-12)
- 엔드포인트: `https://apis.data.go.kr/1471000/CsmtcsIngdCpntInfoService01/getCsmtcsIngdCpntInfoService01`
- 요청: `serviceKey`(필수), `pageNo`, `numOfRows`, `type`, `INGR_KOR_NAME`(표준명)
- 응답 (확인): `INGR_KOR_NAME`(표준명), `INGR_ENG_NAME`(영문명), `CAS_NO`, `ORIGIN_MAJOR_KOR_NAME`(기원 및 정의), `INGR_SYNONYM`(이명)
- 이용허락범위 제한 없음. 키가 필요하다. 전체 건수는 미확인이다. 연계데이터 "화장품원료성분정보조회"(https://www.data.go.kr/data/2719/linkedData.do)도 목록에 있다.
- 쓰는 법: 전 페이지를 한 번 받아 `ingredient_dictionary`로 저장해 둔다 (하루 10,000건 한도 안에서). 그 뒤 전성분을 한 칸씩 표준명 정확 일치 → 이명 일치 → 사람 검수 순서로 맞춘다. 이명(`INGR_SYNONYM`)에 구명칭이 얼마나 들어 있는지는 응답을 못 봐서 미확인이다.

### 2-2. 대한화장품협회(KCIA) 성분사전
- 웹: https://kcia.or.kr/cid/ (성분 상세 예: `ingd_view.php?no=2783` 징크피리치온)
- 상세 화면 필드 (확인): 성분코드, 성분명, 구명칭/이명, 영문명(INCI), CAS No., EC No., 기원 및 정의, 시성식, 배합목적, 국내 규제 정보(보존제·기타 배합한도, 기능성), 관련 성분, 해외 규제 링크. "성분의 기원"은 회원사만 본다.
- 근거: 화장품법 제12조와 시행규칙 제21조제2호에 따라 협회 성분명 표준화 위원회가 명칭을 정한다. 소개 페이지에는 "총 4,887개 원료 표준화 완료"라고 나오는데 기준 시점은 없다 (확인).
- 이용 조건 (서비스이용약관, 확인):
  - 제9조②: 서비스로 얻은 정보를 사전승낙 없이 복제·전송·배포 등으로 **영리목적** 이용하거나 제3자가 이용하게 해서는 안 된다
  - 제11조④: 사전 동의 없이 서비스로 영리행위를 할 수 없다
  - 자동 수집(크롤링)을 따로 다룬 조항은 없다. robots.txt는 없다(404). 전체 내려받기나 API도 찾지 못했다.
- 판단: 비상업 캡스톤이라 사람이 하나씩 찾아보고 대조하는 용도로는 쓸 수 있다. 다만 사전 전체를 긁어 앱 DB로 옮기는 것은 하지 않는다. 같은 표준명은 2-1 식약처 API(이용 제한 없음)에서 받는다.

### 2-3. EU CosIng
- 웹 DB: https://ec.europa.eu/growth/tools-databases/cosing/ (INCI, CAS, EC 번호 검색. 사용자 안내서 확인)
- API: `https://api.tech.ec.europa.eu/cosing20/1.0/api/...`가 실제로 있다 (`/annexes/III/export-csv`는 HEAD 요청에 405로 응답, 서버 존재만 확인). 공식 명세와 전체 성분 목록 내려받기는 **미확인**. data.europa.eu 카탈로그 검색에서도 CosIng 데이터셋을 찾지 못했다.
- 제3자 api.store에 "CosIng Ingredients and Fragrance inventory API"가 올라와 있다. 계정이 필요하고 라이선스는 적혀 있지 않다 → 쓰지 않는다.
- 쓸 곳: 영문 INCI 철자와 기능(function) 확인, EU 규제 비교. 한글 이름은 없다.

### 2-4. PubChem PUG REST
- 키 없이 호출된다 (확인, 이번에 2건 호출):
  - `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/dexpanthenol/synonyms/JSON` → CID 131204. 동의어에 `D-Panthenol`, `81-13-0` 등이 있다
  - `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/panthenol/cids/JSON` → CID 4678 (라세미체, 다른 화합물)
- 요청 속도 제한 같은 이용 정책 문서는 스크립트로 그려져서 읽지 못했다 → 미확인. 대량으로 쓰지 말고 이름이 애매한 성분 몇 개만 확인하는 데 쓴다.
- 한글 이름은 없다. 영문 동의어와 CAS를 이어 주는 보조 수단이다.

### 2-5. 표기 변형 처리 — 우리가 별칭표를 따로 둬야 한다

| 앱에서 보는 이름 | 실제 전성분에 나오는 이름 | 근거 | 처리 |
|---|---|---|---|
| 살리실산 | **살리실릭애씨드** (표준명, INCI Salicylic Acid, CAS 69-72-7) | KCIA no=812. 구명칭·이명 칸이 비어 있다 (확인) | 표준명 사전에 "살리실산"이 없다. 우리 별칭표에 `살리실산 → salicylic_acid`를 직접 넣는다 |
| 덱스판테놀 | 덱스판테놀 (KCIA no=21747, CAS 81-13-0) | 확인 | 별도 성분 |
| 판테놀 | 판테놀 (KCIA no=3528, CAS 81-13-0(D형)·16485-10-2) | 확인 | KCIA는 덱스판테놀과 **다른 성분으로** 등록한다. CAS 81-13-0이 겹친다 |
| 징크피리치온 | 징크피리치온 / 징크피리치온액(50%) | KCIA no=2783, 고시 원료규격 (2차) | 같은 키로 묶되, 함량을 볼 때는 50% 액인지 구분한다 |
| 엘-멘톨 | 엘-멘톨, 멘톨 | 고시명 엘-멘톨 (2차) | 별칭표에서 묶는다 |

- 권장: `ingredient_aliases(alias text primary key, ingredient_key text references ingredients(key), source text)` 표를 새로 만든다. 출처가 식약처 이명이면 `mfds_synonym`, 우리가 넣었으면 `manual`로 남긴다.
- 덱스판테놀과 판테놀은 **앱 매칭에서는 같은 "판테놀류"로 보여 주되 표시 이름은 전성분 원문대로** 두는 것을 권한다. 탈모 기능성 고시 원료는 덱스판테놀이라 "판테놀"만 든 제품을 고시 원료가 든 제품으로 단정하면 안 된다.
- 전성분 문자열을 쪼갤 때: 쉼표로만 자르면 **`1,2-헥산다이올`처럼 이름 안의 쉼표**가 깨진다. 숫자 사이 쉼표는 자르지 않고, 괄호 안 내용("(50%)", 추출물 부위 등)은 한 성분으로 유지한다.

---

## 3. 규제 목록 (성분 사전 근거 보강용)

### 3-1. 탈모 증상 완화 기능성화장품
- 범위: 화장품법 시행규칙 제2조 기능성화장품 범위 안의 "탈모 증상의 완화에 도움을 주는 화장품"이다. 2017-05-30 의약외품에서 전환됐다 (확인). 조문 원문은 law.go.kr에서 본문이 열리지 않아 미확인이고, 현행 시행규칙은 [시행 2026-04-02, 총리령 제2109호]다 (확인).
- **고시 원료**: 「기능성화장품 기준 및 시험방법」 별표9 (탈모 증상 완화 기능성화장품 각조)
  - 덱스판테놀, 비오틴, 엘-멘톨, 징크피리치온, 징크피리치온액(50%). 2018-12 고시 제2018-111호로 원료규격이 생겼다 (코스모닝, 2차). 2025-12-16 고시 제2025-89호 기준으로도 "4개"다 (파이낸셜뉴스 2026-05, 2차).
  - 원료규격(순도) 예: 덱스판테놀 98.0~102.0%, 비오틴 98.5~101.0%, 엘-멘톨 98.0~101.0%, 징크피리치온액(50%) 47.0~53.0%. law.go.kr 별표9 파일 미리보기 문구로 2차 확인했고, 파일은 내려받지 않았다.
  - 불일치: 2020 행정예고(공고 제2020-467호, 확인)에 나이아신아마이드와 살리실릭애씨드 단일 원료규격 추가안이 있었다. 경향신문 2021은 고시 성분이 "6가지"라고 썼다. **현행 별표9 원료 목록이 4종인지 6종인지는 미확인**이다.
- **심사자료 제출이 면제되는 성분·함량 조합**: 「기능성화장품 심사에 관한 규정」 별표4
  - 2020-10-07 행정예고(공고 제2020-435호, 확인)에서 탈모 증상 완화 제품을 면제 대상에 넣었다. 조합 내용은 코스모닝 2020-10-07 기사(2차) 기준이다:
    - 조합 A: 덱스판테놀 **0.2%** + 살리실릭애씨드 0.25% + 엘-멘톨 0.3%
    - 조합 B: 나이아신아마이드 0.3% + 덱스판테놀 0.5% + 비오틴 0.06% + 징크피리치온액(50%) 2.0%
    - 제형: 로션제·액제·크림제 (「기준 및 시험방법」 행정예고, 확인)
  - 불일치: 경향신문 2021-09-24는 조합 A의 덱스판테놀을 **0.1%**로 적었다. **확정 고시 별표4 원문은 첨부파일(hwp/pdf)이라 열지 않았다 → 미확인.** 앱에 숫자를 넣기 전에 원문을 사람이 확인해야 한다.
  - 현행 심사 규정: 고시 제2026-75호 (2026-11-10 일부개정, 시행 2027-11-11, law.go.kr 확인). 직전은 고시 제2025-88호 (2025-12-16, 식약처 https://www.mfds.go.kr/brd/m_207/view.do?seq=15119, 별표4는 고형제 추가와 염모제 정비).
- 앱에 쓸 점: 이 조합을 쓰면 자료 제출이 **면제**될 뿐이다. 이 조합이 아닌 탈모 기능성 제품도 심사를 받으면 존재할 수 있다. 그래서 "기능성 = 위 성분 함유"로 단정하지 않고 1-1(1) API의 보고 여부를 기준으로 삼는다.

### 3-2. 비듬·가려움
- 비듬·가려움을 따로 다루는 기능성화장품 범주가 있는지는 미확인이다 (시행규칙 제2조 원문을 못 봄).
- 확인된 것은 원료 한도다. **징크피리치온은 "비듬 및 가려움을 덜어주고 씻어내는 제품(샴푸, 린스) 및 탈모증상의 완화에 도움을 주는 화장품에 총 징크피리치온으로서 1.0%"까지 쓸 수 있고, 그 밖의 제품에는 쓸 수 없다.** 보존제로는 씻어내는 제품에 0.5%까지다 (「화장품 안전기준 등에 관한 규정」, KCIA no=2783, 확인). → 일반 화장품 비듬 샴푸도 ZPT를 1.0%까지 넣을 수 있다.
- 케토코나졸 2% 샴푸(니조랄 등)는 **일반의약품**이다 (데일리팜, 2차). 1-1(3) 의약품 API의 대상이다.
- 의약외품 쪽 비듬 기준(성분·함량)은 찾지 못했다 → 미확인.

### 3-3. 사용상 제한 원료 (「화장품 안전기준 등에 관한 규정」 별표2)
두피 샴푸에 자주 나오는 것만 적었다. 출처는 KCIA 성분 상세의 "국내 규제 정보"이고 원 고시 별표 파일은 열지 않았다.

| 성분 | 보존제 한도 | 기타 배합한도 | 출처 |
|---|---|---|---|
| 징크피리치온 | 씻어내는 제품 0.5%, 기타 금지 | 비듬·가려움 씻어내는 제품(샴푸·린스), 탈모 완화 화장품에 1.0%, 기타 금지 | KCIA no=2783 (확인) |
| 살리실릭애씨드 및 그 염류 | 0.5%. 영유아·만 13세 이하 표시 제품 금지(샴푸 제외) | 인체세정용 2%, 씻어내는 두발용 3%. **기능성화장품 유효성분으로 쓸 때만** 허용 | KCIA no=812 (확인) |
| 피록톤올아민 | 씻어내는 제품 1.0%, 기타 0.5% | — | KCIA no=4049 (검색 요약, 2차) |
| 클림바졸 | 국내 한도 미확인 | (EU: 샴푸 비듬 방지 2%, Reg. 2019/698, 2차) | 미확인 |

- 주의사항 고시: 살리실릭애씨드 함유 제품(샴푸 등 바로 씻어내는 제품 제외)은 "만 3세 이하 영유아에게는 사용하지 말 것"을 표시해야 한다 (KCIA no=812, 확인).
- 최근 개정: 「화장품 안전기준 등에 관한 규정」 고시 제2025-63호 (2025-09-02, 자외선 차단성분 위주, 확인).
- 전체 목록은 API로 받는다:
  - **화장품 사용제한 원료정보** https://www.data.go.kr/data/15111772/openapi.do — `https://apis.data.go.kr/1471000/CsmtcsUseRstrcInfoService`
    - `/getCsmtcsUseRstrcInfoService`: `REGULATE_TYPE`(구분), `INGR_STD_NAME`, `INGR_ENG_NAME`, `CAS_NO`, `INGR_SYNONYM`, `COUNTRY_NAME`, `NOTICE_INGR_NAME`(고시원료명), `PROVIS_ATRCL`(단서조항), `LIMIT_COND`(제한사항)
    - `/getCsmtcsUseRstrcNatnInfoService`: 배합금지국가 (`REGL_CODE`, `INGR_CODE`, `COUNTRY_NAME`, `NOTICE_INGR_NAME`, `PROVIS_ATRCL`, `LIMIT_COND`)
  - **화장품 규제정보** https://www.data.go.kr/data/15111773/openapi.do — `https://apis.data.go.kr/1471000/CsmtcsReglMaterialInfoService/getCsmtcsReglMaterialInfoService`: `INGR_STD_NAME`, `INGR_ENG_NAME`, `PROH_NATIONAL`(금지국가), `LIMIT_NATIONAL`(제한국가)
  - 둘 다 이용허락범위 제한 없음, 키 필요 (확인)

### 3-4. 착향제 알레르기 유발성분
- 근거: 「화장품 사용할 때의 주의사항 및 알레르기 유발성분 표시에 관한 규정」. 착향제 안에 이 성분이 있으면 "향료"로만 적을 수 없고 성분명을 따로 적어야 한다. 성분마다 **씻어내는 제품 0.01% 초과, 씻어내지 않는 제품 0.001% 초과**일 때 표시한다. 합산하지 않는다 (KCIA FAQ, 확인).
- 현재 **25종** (KCIA FAQ 확인, 코스인코리아 2019-09-23 2차). 25종 정확한 목록이 실린 현행 고시 원문은 **미확인**.
- 2008-10-02 식약청 공고 "착향제 구성 성분 중 기재·표시 권장 성분"의 **26종** (CAS 포함, 확인, https://www.mfds.go.kr/brd/m_641/view.do?seq=5795):
  아밀신남알(122-40-7), 벤질알코올(100-51-6), 신나밀알코올(104-54-1), 시트랄(5392-40-5), 유제놀(97-53-0), 하이드록시시트로넬알(107-75-5), 이소유제놀(97-54-1), 아밀신나밀알코올(101-85-9), 벤질살리실레이트(118-58-1), 신남알(104-55-2), 쿠마린(91-64-5), 제라니올(106-24-1), 하이드록시이소헥실3-사이클로헥센카복스알데하이드(31906-04-4), 아니스에탄올(105-13-5), 벤질신나메이트(103-41-3), 파네솔(4602-84-0), 부틸페닐메칠프로피오날(80-54-6), 리날룰(78-70-6), 벤질벤조에이트(120-51-4), 시트로넬롤(106-22-9), 헥실신남알(101-86-0), 리모넨(5989-27-5), 메칠2-옥티노에이트(111-12-6), 알파-이소메칠이오논(127-51-5), 참나무이끼추출물(90028-68-5), 나무이끼추출물(90028-67-4)
  - 26종에서 25종이 된 차이는 하이드록시이소헥실3-사이클로헥센카복스알데하이드(HICC)가 배합금지가 되면서 빠진 것으로 보인다 (추정. 이 성분이 배합금지라는 KoreaScience 논문 요약만 봄).
- 참고: EU는 2023년에 대상을 약 80여 종으로 넓혔다 (2차). 한국 기준과 섞지 않는다.
- 앱에 쓸 점: 이 목록은 `kind='caution'`(조심할 성분)의 "향료 알레르기" 묶음으로 넣기 좋다. 다만 전성분에 이름이 적혔다는 것은 기준 농도를 넘었다는 뜻일 뿐이고, 누구에게나 위험하다는 뜻은 아니다.

---

## 4. 추천

### 추천 경로 1 — 사람이 상세페이지·용기를 보고 옮겨 적기 (전성분의 주 경로)
1. **대상 고르기**: 다나와 수집 결과 `tools/product-crawler/out/products.csv`(335개)에서 고른다. 기준은 탈모샴푸·두피케어 인기 순위 위쪽, 그리고 `functional_certs`에 "탈모증상완화"가 있는 109개를 먼저. brand와 name을 그대로 가져와 이름이 흔들리지 않게 한다.
2. **출처 우선순위**:
   ① 브랜드 공식몰 상세페이지의 "상품정보 제공고시 → 화장품법에 따라 기재·표시하여야 하는 모든 성분" 텍스트
   ② 그 칸이 "상세페이지 참조"면 상세 이미지의 전성분 부분을 사람이 읽거나, 그 이미지 한 장만 OCR한 뒤 대조 검수
   ③ 실제 제품 용기 사진 (가장 확실하다. 리뉴얼 버전 차이도 잡힌다)
   올리브영·쿠팡·네이버도 **사람이 브라우저로 보는 것**은 된다. 자동 수집은 하지 않는다.
3. **기능성 확인 (키 받은 뒤)**: 탈모 기능성이라고 적힌 제품은 1-1(1) 보고품목 API에서 `item_name`으로 찾아 보고번호와 효능효과를 붙인다.
4. **정규화**: 2-1 원료성분 API 사전과 2-5 별칭표로 `product_ingredients`를 연결한다. 맞지 않은 성분명은 목록으로 뽑아 사람이 본다.
5. 수고: 공식몰에 텍스트가 있으면 제품당 몇 분이면 된다. 이미지만 있으면 더 걸린다 (추정, 재 보지 않음).

### 추천 경로 2 — 식약처 OpenAPI 키를 받아 사전·규제 근거 채우기
- 사람이 해야 할 일: data.go.kr 회원가입 → 아래 API마다 **활용신청** (개발계정 자동승인, 일 10,000건). 이번 조사에서는 신청하지 않았다.
  - 화장품 원료성분정보 (15111774) → 성분 표준명·영문명·CAS·이명
  - 화장품 사용제한 원료정보 (15111772) → `caution` 한도·단서조항
  - 기능성화장품 보고품목정보 (15095680) → 제품 기능성 검증
  - (필요 시) 의약외품 (15095679), 의약품 (15095677)
- 키는 `.env`에만 두고 git에 올리지 않는다. 전성분 자체는 이 경로로 나오지 않는다 (확인).

### 수집 템플릿 (CSV, UTF-8, 한 줄 = 제품 하나)

| 칼럼 | 필수 | 예 | 설명 |
|---|---|---|---|
| `brand` | ○ | 닥터포헤어 | 다나와 수집값과 같게 |
| `name` | ○ | 폴리젠 샴푸 | 용량은 빼고 |
| `volume` | | 500ml | 같은 이름 다른 용량을 구분 |
| `full_ingredients_raw` | ○ | 정제수, 소듐라우레스설페이트, … | **원문 그대로** 붙여 넣기. 줄바꿈만 없앤다 |
| `source_url` | ○ | https://… | 전성분을 본 바로 그 페이지 |
| `source_type` | ○ | official_mall / retailer / package_photo / mfds | |
| `collected_at` | ○ | 2026-11-25 | |
| `collector` | | 홍길동 | 팀 안에서 누가 넣었는지 |
| `product_class` | ○ | cosmetic / functional_cosmetic / quasi_drug / otc_drug | 표시 기준 |
| `functional_types` | | 탈모증상완화 | 용기·상세페이지의 "기능성화장품" 문구 그대로 |
| `mfds_report_seq` | | (보고일련번호) | API로 확인한 뒤 채움 |
| `active_ingredients` | | 덱스판테놀 0.2%; 살리실릭애씨드 0.25% | 용기·상세에 함량이 적혀 있을 때만. 없으면 비움 |
| `danawa_pcode` | | 18753650 | 다나와 수집분과 연결 |
| `evidence_file` | | evidence/18753650_1.jpg | 내부 보관 경로. 공개하지 않는다 |
| `notes` | | 리뉴얼 전 버전 | |

### DB 칼럼 제안 (`products`, 0005_catalog.sql 기준)
- 지금 칼럼: `brand`, `name`(**unique**), `full_ingredients text[]`, `source`, `active`, `updated_at`
- 추가 제안:
  - `source_url text`, `collected_at date`: 지금 `source` 한 칸에 섞어 쓰지 말고 나눈다. 72개 기존 제품에 출처를 다시 채울 때도 이 두 칸을 쓴다
  - `full_ingredients_raw text`: 쪼개기 전 원문. 쪼개기 규칙(1,2-헥산다이올 문제)을 고쳤을 때 다시 만들 수 있다
  - `product_class text check (product_class in ('cosmetic','functional_cosmetic','quasi_drug','otc_drug'))`
  - `functional_types text[]`, `mfds_report_seq text`
  - `active_ingredients jsonb`: 예) `[{"name":"덱스판테놀","pct":0.2}]`
  - `volume_ml int`, `danawa_pcode text`
  - 제약 변경: `name unique` → `unique (brand, name)`. 브랜드가 달라도 제품명이 같을 수 있다
- 별도 표: `ingredient_aliases` (2-5), 그리고 식약처 사전을 받아 둘 `mfds_ingredient_dictionary(std_name, eng_name, cas_no, synonyms, fetched_at)`

---

## 5. 출처

공공데이터·정부
- 공공데이터포털 식약처 "화장품" 검색 결과 (데이터셋 목록): https://www.data.go.kr/tcs/dss/selectDataSetList.do?keyword=화장품&org=식품의약품안전처
- 화장품 원료성분정보: https://www.data.go.kr/data/15111774/openapi.do
- 기능성화장품 보고품목정보: https://www.data.go.kr/data/15095680/openapi.do
- 화장품 사용제한 원료정보: https://www.data.go.kr/data/15111772/openapi.do
- 화장품 규제정보: https://www.data.go.kr/data/15111773/openapi.do
- 화장품 제조(판매)업 정보: https://www.data.go.kr/data/15020628/openapi.do
- 의약외품 제품 허가 정보: https://www.data.go.kr/data/15095679/openapi.do
- 의약품 제품 허가정보: https://www.data.go.kr/data/15095677/openapi.do
- 의약품안전나라 robots.txt: https://nedrug.mfds.go.kr/robots.txt
- 식약처 의약외품의 기능성화장품 전환 절차 안내 (2017-04-27): https://www.mfds.go.kr/brd/m_641/view.do?seq=27038
- 식약처 기능성화장품 심사에 관한 규정 일부개정고시 제2025-88호: https://www.mfds.go.kr/brd/m_207/view.do?seq=15119
- 식약처 화장품 안전기준 등에 관한 규정 일부개정고시 제2025-63호: https://www.mfds.go.kr/brd/m_207/view.do?seq=15097
- 식약처 심사 규정 개정 행정예고 (공고 제2020-435호): https://www.mfds.go.kr/brd/m_209/view.do?seq=43363
- 식약처 기준 및 시험방법 개정 행정예고 (공고 제2020-467호): https://www.mfds.go.kr/brd/m_209/view.do?seq=43369
- 식약처 심사 규정 개정 행정예고 (공고 제2026-409호): https://www.mfds.go.kr/brd/m_209/view.do?seq=44290
- 식약청 착향제 기재·표시 권장 성분 공고 (2008): https://www.mfds.go.kr/brd/m_641/view.do?seq=5795
- 국가법령정보센터 기능성화장품 심사에 관한 규정: https://www.law.go.kr/행정규칙/기능성화장품심사에관한규정

협회·오픈 데이터·기타
- KCIA 성분사전 소개 / 이용약관: https://kcia.or.kr/cid/about/intro_01.php , https://kcia.or.kr/cid/about/intro_03.php
- KCIA FAQ: https://kcia.or.kr/cid/cs/faq.php
- KCIA 성분 상세 (징크피리치온 2783, 살리실릭애씨드 812, 덱스판테놀 21747, 판테놀 3528): https://kcia.or.kr/cid/search/ingd_view.php?no=2783
- Open Beauty Facts 데이터 / 한국: https://world.openbeautyfacts.org/data , https://world.openbeautyfacts.org/country/south-korea
- PubChem PUG REST (호출 예): https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/dexpanthenol/synonyms/JSON
- CosIng: https://ec.europa.eu/growth/tools-databases/cosing/
- robots.txt: https://www.hwahae.co.kr/robots.txt , https://www.glowpick.com/robots.txt , https://search.shopping.naver.com/robots.txt , https://smartstore.naver.com/robots.txt , https://www.11st.co.kr/robots.txt , https://www.amoremall.com/robots.txt , https://www.drforhair.co.kr/robots.txt

기사 (2차)
- 코스모닝, 탈모완화 심사자료 면제 (2020-10-07): https://www.cosmorning.com/mobile/article.html?no=38072
- 코스모닝, 탈모완화 원료규격 신설 (2019-01-01): https://cosmorning.com/29637/
- 경향신문, 기능성 제품의 함정 (2021-09-24): https://www.khan.co.kr/article/202109240849001
- 파이낸셜뉴스 (2026-05-18): https://www.fnnews.com/news/202605181630507950
- 코스인코리아, 알레르기 유발성분 25종 (2019-09-23): https://www.cosinkorea.com/news/article.html?no=32684
- 데일리팜, 니조랄 판권: https://dailypharm.com/user/news/62783

---

## 6. 남은 확인 (사람이 직접)
1. 「기능성화장품 심사에 관한 규정」 별표4 원문: 조합 A의 덱스판테놀이 0.1%인지 0.2%인지, 현행 조합 목록
2. 「기능성화장품 기준 및 시험방법」 별표9 현행 원료 목록: 4종인지 6종인지
3. 현행 착향제 알레르기 유발성분 25종 고시 원문
4. 클림바졸의 국내 배합한도 (사용제한 원료 API로 확인 가능)
5. API 키를 받은 뒤: 보고품목 API `totalCount`, 의약외품 API에 남은 샴푸 품목 수, 원료성분 API 이명 칸의 실제 내용
6. 올리브영·쿠팡·화해·글로우픽 이용약관의 자동 수집 금지 조문 (robots·봇 차단만으로 이미 자동 수집은 하지 않기로 했으므로 결론은 바뀌지 않는다)
