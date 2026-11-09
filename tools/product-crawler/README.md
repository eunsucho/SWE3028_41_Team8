# 헤어·두피 제품 수집기

리포트의 "타입별 루틴·제품"(시안 D)과 제품 비교에 쓸 잘 나가는 헤어·두피 제품 정보를 일정한 규칙으로 모은다.

```bash
cd tools/product-crawler
py crawl.py               # 전체 (약 20~30분, 요청마다 3초 쉼)
py crawl.py --limit 3     # 시험용: 카테고리마다 3개
py crawl.py --no-images   # 이미지 없이
py crawl.py --reparse     # 다시 받지 않고 out/raw/로 정리만 새로 (rules.py를 고쳤을 때)
```

표준 라이브러리만 쓴다. 결과는 `out/`에 저장되고 git에는 올리지 않는다(아래 "이용 범위").

## 1. 어디서 모으나 — 다나와 하나

| 후보 | 결과 |
|---|---|
| 올리브영, 쿠팡, 네이버쇼핑, 글로우픽 | 봇 차단(403/418) → 수집 안 함 |
| 화해 | robots.txt가 랭킹(/hwahae-rank)을 막고, 상품 페이지도 봇 검사 → 수집 안 함 |
| 무신사, 11번가, SSG, 롯데ON | robots.txt `User-agent: * / Disallow: /` → 수집 안 함 |
| **다나와 (prod.danawa.com)** | robots.txt가 목록·상세 페이지를 허용. 인기상품순·찜 수·판매처 수·평점·기능성 인증·주요 성분이 정리돼 있음 → **사용** |

차단을 우회하지 않는다(브라우저 흉내, CAPTCHA 풀기 등 없음). 요청할 때마다 robots.txt를 확인하고, 막힌 경로(`/list/ajax/`, `/info/ajax/`)는 쓰지 않는다. User-Agent는 `DupilogResearchBot/0.1`로 밝힌다.

## 2. 수집 규칙 (`rules.py`)

- **범위**: 탈모샴푸, 일반샴푸, 탈모케어, 두피케어, 린스/트리트먼트, 헤어에센스/오일. 하위 카테고리(두피토닉, 두피스케일러, 탈모에센스 등)까지 자동으로 내려간다.
- **"잘 나가는" 기준**: 카테고리마다 다나와 **인기상품순 상위 30개**. `/list/ajax/`가 막혀 있어 첫 페이지(30개)까지만 가져온다.
- **중복**: 같은 제품이 여러 카테고리에 있으면 한 줄로 합치고 `categories`에 카테고리별 순위를 모두 남긴다.
- **두피 고민 태그**(`concern_tags`): 상품명·스펙·성분에 정해진 단어가 있으면 앱 증상 키(`hair_loss`, `dandruff`, `excess_sebum`, `inter_follicular_erythema`, `micro_keratin`, `follicular_pustule`)를 붙인다. **"이 고민을 겨냥한 제품"이라는 뜻이지 효과가 있다는 뜻이 아니다.** 효과 근거는 `functional_certs`(식약처 기능성 인증)로 따로 본다.
- 범위·태그 단어를 바꾸려면 `rules.py`만 고친다.

## 3. 결과 파일 (`out/`)

| 파일 | 내용 |
|---|---|
| `products.jsonl` | 제품 1개 = 1줄 JSON (전체 필드) |
| `products.csv` | 엑셀용 요약 (UTF-8 BOM, 목록 값은 `;`로 구분) |
| `images/{pcode}_{n}.jpg` | 제품 이미지 500px, 최대 3장 |
| `raw/{pcode}.json` | 원본 목록·상세 데이터 (나중에 다시 파싱할 때) |
| `categories.json` | 실제로 돈 카테고리와 전체 상품 수 |
| `manifest.json` | 수집 시각, 규칙 요약, 개수 |

### `products.jsonl` 필드 (schema_version 1)

| 필드 | 예 | 설명 |
|---|---|---|
| `id` | `danawa:18753650` | `출처:원래ID`. 다른 출처를 붙여도 겹치지 않게 |
| `name`, `brand`, `maker` | 라보에이치 두피강화 샴푸 700ml | |
| `categories[]` | `{app_category, danawa_cate, danawa_label, rank}` | `rank` = 그 카테고리 인기 순위 |
| `volume`, `volume_unit` | 700, ml | 상품명에서 뽑음 (L→ml, kg→g) |
| `price_min_krw`, `price_avg_krw`, `price_per_100_krw` | 23580 | 수집 시점 최저가/평균가/100ml당 |
| `popularity` | `{save_count, shop_count, rating, review_count}` | 찜 수, 판매처 수, 평점, 리뷰 수 |
| `functional_certs[]` | 탈모증상완화 | 식약처 기능성 인증. 다나와의 '기능성인증'·'식약처인증' 값을 모으고, '탈모완화도움'은 '탈모증상완화'로 맞춤 |
| `other_certs[]` | 한국비건인증원 | 그 밖의 인증 (비건 등) |
| `key_ingredients[]` | 카페인 | 다나와가 정리한 주요 성분 (전성분 아님) |
| `attributes[]` | 설페이트프리, 약산성(pH4.5~6.5) | 스펙 속성 |
| `ph` | `4.5~6.5` | |
| `concern_tags` | `{"hair_loss": ["탈모","카페인"]}` | 규칙 기반 태그 + 걸린 단어 |
| `spec_other`, `spec_raw` | | 나머지 스펙, 원문 |
| `images[]` | `{url, origin, local}` | 원본 URL, 이미지 출처 몰, 내려받은 경로 |
| `source_url`, `collected_at` | | 출처와 수집 시각 |

## 4. 2026-11-09 수집 결과

- 카테고리 17개(하위 포함), 제품 335개, 이미지 327장, 평점 있는 제품 299개, 탈모증상완화 기능성 109개
- 상세 페이지 1건(시간 초과)은 목록 데이터로만 채웠고, 이미지 10건은 원본이 없어(404) 비어 있다
- 상세 페이지는 봇에게 간단판(JSON-LD)으로 와서 전성분·상세 스펙표는 없다. 주요 성분은 다나와가 정리한 것만 있다

## 5. 이용 범위

- 수업용 비상업 연구·프로토타입 참고용이다. 가격·순위는 수집 시점 값이라 바뀐다.
- **제품 이미지 저작권은 브랜드·판매처에 있다.** 화면 시안이나 내부 자료에만 쓰고, 앱 배포나 공개 자료에 쓸 때는 브랜드 공식 이미지를 따로 확인한다. 그래서 `out/`은 git에 올리지 않는다.
- 전성분이 필요하면 식약처 공공데이터(기능성화장품 보고품목, 화장품 원료성분) API를 붙인다. data.go.kr 인증키가 있어야 해서 아직 넣지 않았다.
