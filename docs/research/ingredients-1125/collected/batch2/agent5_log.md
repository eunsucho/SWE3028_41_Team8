# agent5 수집 기록 — 수입·살롱·약국 브랜드 한국 공식몰 (2026-11-26)

- 산출물: `agent5.csv` (행 수와 브랜드별 개수는 아래 1절). 만든 방법: `scripts/agent5/`
  - `f5.py` 한 건 받기(robots 확인 → 같은 도메인 3.5초 이상 간격, robots에 Crawl-delay가 있으면 그 값+0.5초 → 스크래치 캐시)
  - `rb.py` 여러 도메인 robots 확인, `sm.py` sitemap, `titles.py` 제목만 모으기, `ex.py` 전성분 후보 줄 뽑기, `img.py` 상세 이미지 1장 받기·자르기·확대
  - `picks5.json` 사람이 확인한 제품 목록(브랜드·이름·용량·출처 URL·잘라낼 위치·메모) → `build5.py`가 캐시한 페이지에서 그 구간을 그대로 잘라 CSV 작성. OCR 행은 `picks5.json`에 직접 옮겨 적은 값.
- 경로 규칙: 브랜드·한국 법인·공식 수입사(화장품책임판매업자)가 운영하는 사이트만. 올리브영·쿠팡·네이버·11번가·G마켓·SSG·무신사·화해·글로우픽·다나와·아모레몰·LG생활건강·헤어플러스·SI빌리지·면세점은 열지 않음 (WebSearch 결과에 신라면세점·컬리·SSG 링크가 나왔지만 열지 않음).
- robots: 도메인마다 `*`·`ClaudeBot`·`Claude-User`·`anthropic-ai` 네 가지를 모두 검사. **와일드카드(`*`, `$`)를 지원하는 Google 방식 매처를 따로 짰다** (`f5.py`의 `parse_groups/pick_group/allowed`). 파이썬 기본 `urllib.robotparser`는 `Disallow: /*?` 같은 와일드카드 규칙을 글자 그대로 비교해서 막힌 경로를 허용으로 잘못 판단할 수 있다 (지난번 `collected/scripts/fetch.py`도 기본 파서를 씀 — 참고). robots.txt가 401/403/429/5xx/연결 실패면 전면 금지로 처리.
- User-Agent: 비상업 학생 연구라고 밝힌 고정 문자열. 로그인·회원가입·쿠키 조작·CAPTCHA·봇 차단(Cloudflare/DataDome) 우회 없음. 403·챌린지가 나오면 그 도메인은 더 시도하지 않거나(전면 차단) 200이 나온 페이지만 씀.
- 전성분은 고치지 않음: 줄바꿈→공백, 앞뒤 공백 정리만. 원문 앞에 붙은 처방 코드(로레알파리 '1243651 G' 등)·'[전성분]' 표시는 성분이 아니어서 뺐고 notes에 적음. 원문 속 각주·괄호 설명·오탈자·띄어쓰기는 그대로 두고 notes에 적음.
- OCR: 텍스트가 없고 상세 이미지에만 있는 제품은 같은 페이지의 이미지 중 1~2장만 받아(스크래치 폴더) Pillow로 잘라 1.4~2배 확대해 읽고 한 번 더 대조. 줄바꿈에서 갈린 성분명은 붙여 씀(notes에 표시). OCR 행은 notes가 `ocr;`로 시작.
- product_class: 모든 행 cosmetic (페이지에 기능성·의약외품 표기를 찾지 못함. 레오놀그렐·사봉·몰튼브라운은 고시표에 '기능성 해당없음' 명시). functional_types·mfds_report_seq·active_ingredients·danawa_pcode·evidence_file은 비움.

## 1. 결과 요약

(아래 표는 최종 CSV 기준. 러쉬는 3절 참고)

| 브랜드 | 도메인 (운영) | 행 | 방식 | 비고 |
|---|---|---|---|---|
| 케라스타즈 | www.kerastase.co.kr (엘오케이) | 19 | 텍스트 | 샴푸('방') 15, 두피 스크럽 2, 두피 앰플 2. 공백 구분 원문 |
| 레오놀그렐 | www.leonorgreyl.co.kr (수입·책임판매 ㈜룻츠커뮤니케이션즈) | 9 | 텍스트 | 샴푸 7, 두피 토닉 1, 두피 세럼 1. 원문에 `*`표시·괄호 설명 포함 |
| 로고나 | www.logona.co.kr (로고나코리아, 수입 남강무역) | 6 | 텍스트 2 + OCR 4 | 고시표 '모든 원료성분'이 '상세페이지 참고'인 4개는 상세 이미지에서 |
| 니옥신 | www.nioxin.co.kr (니옥신코리아, 웰라/㈜휴비스트코스메틱스) | 5 | OCR 5 | 샴푸 NO.1~4 (한 이미지에 4개 성분이 함께 있음), 나이트 덴시티 레스큐 두피 세럼 |
| 로레알파리 | www.lorealparis.co.kr | 4 | 텍스트 | 엘세브 샴푸 4 (드림랭스는 기존 84개라 뺌) |
| 몰튼브라운 | moltonbrownkorea.com (몰튼 브라운 공식몰) | 4 | 텍스트 | 1개는 헤어 듀오 세트 페이지의 '샴푸:' 부분 |
| 이솝 | kr.aesop.com (엘오케이) | 3 | 텍스트 | '전성분' 단락 |
| 사봉 | sabon.co.kr (㈜비엔에프통상) | 3 | 텍스트 | 로우 샴푸 1, 두피 스크럽 2 (기존 '쿨링 민트' 스크럽은 뺌) |
| 앤허니 | www.andhoney.co.kr (앤허니 코리아) | 2 | OCR 2 | 용량 표기 없음. 실키 이미지는 글자 번짐 심함(2배 확대로 재확인) |
| 그로운알케미스트 | grownalchemist.co.kr (한국 공식몰) | 1 | 텍스트 | |
| 러쉬 | www.lush.co.kr (러쉬코리아) | 3절 | 텍스트 | 모바일 상세 '전 성분 표기' |

## 2. 도메인별 robots·접근 결과

### 2-1. 허용 — 실제로 제품 페이지를 받은 곳
| 도메인 | robots 요약 | 메모 |
|---|---|---|
| www.kerastase.co.kr | `*?r=*`, `*/api/`, `*query=*` 등 파라미터만 금지 | sitemap 76건. `/제품/genesis-homme` 목록 페이지는 HTTP 500 |
| www.lorealparis.co.kr | `*q=`, `*key-ingredient` 등 파라미터만 금지 | sitemap 67건 |
| kr.aesop.com | (www.aesop.com/kr 의 링크로 찾음) 허용 | www.aesop.com sitemap_index는 HTTP 403이라 받지 않음. Crawl-delay 5 지킴 |
| www.leonorgreyl.co.kr | cafe24 기본 규칙, 상품 허용 | sitemap 없음 → 분류 목록 6개에서 상품 링크 |
| www.logona.co.kr | `/makeshop/`만 금지 | sitemap의 상품 124건 중 118건은 '존재하지 않는 상품' → 분류 목록 8개에서 현재 상품 30건 |
| www.nioxin.co.kr / gi.esmplus.com(이미지) | cafe24 기본 규칙 / robots 없음(404) | 상세는 이미지뿐 |
| www.andhoney.co.kr / ecimg.cafe24img.com(이미지) | cafe24 기본 규칙 / 허용 | 상세는 이미지뿐 |
| imglogna.cafe24.com(이미지) | robots 없음(404) | 로고나 상세 이미지 |
| grownalchemist.co.kr | cafe24 기본 규칙 (bingbot Crawl-delay 10 → 간격 10.5초로 지킴) | |
| moltonbrownkorea.com (www.moltonbrown.co.kr에서 넘어감) | 허용 | '헤어' 검색 결과 7건 |
| sabon.co.kr | cafe24 기본 규칙 | sitemap 161건 |
| www.lush.co.kr | `/upload/qa/*`, `/products/preview/*`만 금지 | 3절 |
| www.klorane.com/kr-kr | `*/api/plp/products*` 등 금지, Crawl-delay 5 | 한국 사이트 상품 21건, **영문 INCI만** (2-3) |
| www.lorealprofessionnel.co.kr | `/search`, `/login` 등만 금지 | 2-2 참고 |

### 2-2. 막힘 (가져오지 않음)
| 도메인 | 결과 |
|---|---|
| www.bioderma.co.kr | robots `User-agent: * / Disallow: /` |
| www.plantur39.co.kr | robots.txt가 HTTP 429 → 전면 금지로 처리 |
| www.kiehls.co.kr | robots는 허용이지만 첫 화면이 Cloudflare 챌린지(HTTP 403 "Just a moment...") → 중단 |
| kr.loccitane.com | 첫 화면이 DataDome 챌린지(`DDUser-Challenge`)로 302 → 중단 |
| www.lorealprofessionnel.co.kr | 상품 70건 요청 중 52건이 HTTP 403(Cloudflare). 200으로 받은 18건(리스 언리미티드·앱솔루트 리페어·프로롱거·안티-디스컴포트 샴푸, 아미넥실 앰플, 세리옥실 세럼 등)은 제품 정보표에 **전성분 칸이 없음** → 0건. 403 페이지는 다시 요청하지 않음 |
| www.babyface.co.kr | robots에서 `anthropic-ai` 금지 (대상 브랜드 아님, 확인만) |

### 2-3. 영문 INCI만 (english_only, CSV에 넣지 않음)
| 도메인 | 내용 |
|---|---|
| www.klorane.com/kr-kr | 피오니 샴푸 등 21개 상품 모두 '전성분' 아래 영문 INCI(대문자, 마침표 구분). 페이지에 "구매하기 버튼을 통해 한글 표기 전성분을 확인"하라는 안내 — 구매 버튼은 외부 판매처로 가므로 따라가지 않음 |
| www.renefurterer.com/kr-kr, www.sisley-paris.com/ko-KR | 지난번(crawl_log.md) 확인대로 영문 INCI만 → 이번에 다시 받지 않음 |

### 2-4. 공식 사이트는 있지만 대상 제품·전성분이 없음
| 도메인 | 내용 |
|---|---|
| www.olaplex.kr | 분류 페이지에 상품 링크 없음, `detail.html?product_no=10~26` 모두 404 (27~45 일부 요청 후 중단) |
| www.wella.co.kr | 염모제(일루미나·콜레스톤) 소개만 |
| www.drbronnerskorea.com | 상품 65건 모두 캐스틸 솝·바솝·립밤 (샴푸 없음) |
| www.larocheposay.co.kr | 공식몰. sitemap 184건에 헤어 제품 없음 |
| www.paulmitchell.co.kr | Wix 사이트, 상세(예: teatree-special-상세)가 이미지 64장뿐이고 텍스트 259자 → 전성분 이미지 위치를 1~2장 안에 특정할 수 없어 시도 안 함 |
| www.mandom.co.kr | 맨담코리아, 헤어 제품은 스타일링(스프레이·왁스·젤·폼)·드라이 샴푸 분류뿐 |
| www.davineskorea.co.kr | `/lander`로 넘기는 주차 도메인 (다비네스 한국 판매는 신세계인터내셔날 — SI빌리지는 규칙상 제외) |
| www.aromase.co.kr | 대만 본사 영문 사이트(aromase.com)로 넘어감 |
| www.botanist.co.kr | '슈플마켓'(다른 쇼핑몰) |
| www.ducray.com/kr-kr | 404 (한국 사이트 없음) |
| www.lionkorea.co.kr, www.mentholatum.co.kr | 거의 빈 페이지 |
| www.schwarzkopf-professional.co.kr | 글로벌 영문 사이트로 넘어감 |
| www.cetaphil.co.kr, www.eucerin.co.kr, www.physiogel.co.kr, www.aveeno.co.kr, www.neutrogena.co.kr, www.jomalone.co.kr, www.jurlique.co.kr, www.shiseido.co.kr | 한국 사이트 확인만(헤어·샴푸 라인 없음 또는 확인 안 함) |

### 2-5. 접속 안 됨 (DNS 없음 → robots도 못 받음, 아무것도 가져오지 않음)
aveda.co.kr / aveda.kr, vichy.co.kr / vichy.kr, laroche-posay.co.kr, avene.co.kr / avene.kr / avenekorea.com, uriage.co.kr / uriage.kr, aderma.co.kr, nizoral.co.kr / nizoral.kr, johnmasters.co.kr / johnmastersorganics.co.kr / johnmasters.kr, davines.co.kr / davines.kr, phyto.co.kr / phyto.kr / phytoparis.co.kr, oribe.co.kr, tsubaki.co.kr / tsubaki.kr, finetoday.co.kr, shiseido-professional.co.kr, moroccanoil.co.kr / .kr, olaplex.co.kr, thebodyshop.co.kr, kevinmurphy.co.kr, redken.co.kr, matrix.co.kr, goldwell.co.kr, marianila.co.kr, lebel.co.kr, milbon.kr, kracie.co.kr, kao.co.kr, sebamed.co.kr, alpecin.co.kr, drhauschka.co.kr, rahua.co.kr, christophe-robin.kr 등 (전체는 스크래치 `robots/`·`fetch_log.jsonl`).

## 3. 러쉬 (www.lush.co.kr)
- 메뉴·분류 목록이 스크립트로 그려져 HTML에 상품 목록이 없음. 대신 sitemap.xml의 `/seo/item/…` 1,148건(각 1KB 안팎, 제목만 있는 페이지)을 3.5초 간격으로 받아 제목을 모으고, 샴푸로 보이는 이름만 `/m/products/view/…` 모바일 상세(서버에서 그림)를 받아 '전 성분 표기' 줄을 씀. 상세의 제목이 '이름_분류'(예: '진저_샴푸', '고디바_샴푸 바')라서 분류로 샴푸를 확인.
- `/seo/item/` 페이지에 `meta robots noindex,noarchive`가 있음(색인 금지 표시이고 robots.txt 경로 금지는 아님). 받은 HTML은 스크래치에만 둠.
- 결과: 제목 1,148건 중 905건까지 받고 수집원 세션이 끝나 중단됨(남은 243건 미확인). 상세 11건 중 샴푸 3건(진저 샴푸, 고디바 샴푸 바, 스노우 페어리 트러클 샴푸 바)만 넣음. 나머지 8건은 트리트먼트·컨디셔너·보디 제품.
- 이어서 (본 세션, 11/26 오후): 남은 243건은 제품이 아니라 분류·게시판 페이지였음(제품 905건은 제목까지 다 받은 상태). 이름에 '샴푸'가 없는 샴푸가 많아, 배쓰 밤·향수·카드처럼 이름으로 확실히 아닌 것만 빼고 458건 상세를 받아 h1의 '이름_분류'로 골랐다. 샴푸·샴푸 바·솔리드 샴푸·두피 트리트먼트 21건을 `agent5_lush.csv`에 추가. 페이지 형식이 두 가지(<strong>…</strong> / <span>…</span>)라 둘 다 읽음. 헤어랩 보태니컬 워시 3건은 전 성분 표기가 없어 뺌, 드라이 샴푸·헤어 오일도 뺌.

## 4. 제품별 메모 · 뺀 것
- **케라스타즈 방 디발렁(specifique/bain-divalent, 200ml)**: '전체 성분 리스트'가 정제수·하이드록시프로필스타치포스페이트·쿼터늄-87·스테아릴알코올·베헨트라이모늄클로라이드…로 세정 성분이 없는 컨디셔너형 목록. 샴푸 페이지에 다른 제품 목록이 들어간 것으로 보여 뺌 (지난번 스티뮬리스트와 같은 문제).
- 케라스타즈 디스플린 '방 플루이드알리스트 설페이트 프리' URL인데 목록 2번째가 소듐라우레스설페이트 → 넣되 notes에 적음. 방 포스 아키텍트는 목록 뒤쪽에 세틸알코올·베헨트라이모늄메토설페이트가 있음(그대로, notes).
- 케라스타즈 제네시스 큐어 앰플·아미넥실 포스 R 42: 두피 앰플(6ml). 페이지에서 기능성 표기를 찾지 못해 cosmetic.
- 니옥신 '다이아부스트 헤어 씨크닝 세럼'(product_no=94): 모발에 바르는 씨크닝 세럼이라 대상(두피 세럼)에서 뺌. 컨디셔너·트리트먼트·키트도 뺌.
- 로고나 솔리드 샴푸바 2종(햄프씨드&엘더베리, 햄프씨드&네틀): 상세 이미지 7장 중 2장(shampoobar_06, _05)을 봤지만 전성분이 없어 중단 → image_only.
- 레오놀그렐 대용량(방부 샴푸 1000ml, 뱅 떼에스 샴푸 1000ml)은 페이지에 텍스트가 없어 뺌(일반 용량 페이지 없음).
- 몰튼브라운 코스탈 사이프러스 & 씨 펜넬 샴푸는 단품 페이지를 못 찾아 '헤어 듀오 기프트 세트' 고시표의 '샴푸:' 부분만 씀.
- 사봉 데드씨 스칼프 스크럽 원문에 '씨실트' 표기(그대로).
- 앤허니 실키 스무스: 이미지 2행 끝에 흐릿하게 겹친 '료' 글자가 있으나 잔상으로 보고 뺌(notes).
- 로레알파리 엘세브 드림랭스 샴푸는 기존 84개에 있어 뺌.

## 5. 남은 일
1. 러쉬 샴푸는 이름 기준으로만 골랐으므로 빠진 것이 있을 수 있다(3절).
2. 앤허니 2종 용량은 페이지에 없음 — 용기 확인 필요.
3. 레오놀그렐 원문은 성분명 뒤에 '(코코넛유래, 유화제)' 같은 설명과 `*`가 붙어 있어 성분 매칭 전에 정리 규칙이 필요(원문은 그대로 둠).
4. OCR 11행은 사람이 원본 이미지(notes에 URL)와 한 번 더 대조 권장.
