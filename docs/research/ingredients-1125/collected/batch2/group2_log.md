# group2 수집 로그 (2026-11-26)

담당: 국내 대기업 계열 헤어·두피 브랜드의 브랜드별 공식몰 (아모레퍼시픽·애경·LG생활건강 별도 몰·제약사 계열).
결과: `group2.csv` (제품 하나 끝날 때마다 `scripts/group2/out.py`로 한 줄씩 덧붙임).

## 방법
- 요청은 모두 `collected/scripts/fetch.py` 경유: robots.txt(`*`, Claude-User, ClaudeBot, anthropic-ai) 확인 → 같은 호스트 3.5초 간격 → 캐시. UA 위장·쿠키·로그인 없음.
- 텍스트 전성분이 있으면 그대로 잘라 씀(`extract.py`). 없으면 같은 상세 페이지에 걸린 이미지 중 전성분(상품정보 제공고시) 이미지 1~2장만 받아 Pillow로 자르고 확대해 Read로 직접 보고 옮겨 적음(notes 맨 앞 `ocr;`, evidence_file=이미지 URL). Windows OCR·PowerShell·tesseract는 쓰지 않음(앞선 수집원의 `winocr.ps1`, `locate.py`는 사용 안 함).
- 원문 이미지의 띄어쓰기·쉼표 위치는 고치지 않음. 단, 표 칸 안에서 단어 중간이 자동 줄바꿈된 곳은 붙여 적고 notes에 적음.
- 중복 확인: `existing_products.txt` + group1/3/4/5.csv (`out.py dup 키워드`).

## 브랜드별 결과
| 브랜드(몰) | 결과 | 비고 |
|---|---|---|
| 아윤채 (ayunche.com) | 12 (모두 ocr) | 앞선 group2가 상품정보 고시 이미지에서 옮겨 둔 `ocr_rows_ayunche.json`을 그대로 씀. 이번에는 리밸런싱 프레시 샴푸(ayu30) 한 건만 원본 이미지 끝부분과 다시 대조(일치). 몰의 샴푸·스칼프 카테고리 나머지는 용량 차이·미니키트·마스크뿐이라 추가 없음 |
| 미쟝센 (miseenscene.com) | 12 (텍스트) | 기본정보 표 '전성분' 칸. 그라토 2종·기존 5종 제외한 샴푸 전부. 모두 기능성 '해당없음' |
| 라보에이치 (laboh.co.kr) | 4 (모두 ocr) | 쿨링&노세범 샴푸, 씨솔트 스케일러, 헤어라인 앰플(롤온세럼), 앰플 토닉. 상세 이미지(amc.apglobal.com) 제품 구간마다 마지막 장이 전성분. 스케일러·토닉은 세트 상세 안의 해당 구간에서 읽음. 퍼퓸에디션 샴푸 2종(371/372)은 '접근 불가' 페이지라 못 봄 |
| 마이녹셀/현대약품 (hyundaipharmshop.com) | 2 (모두 ocr) | 프레스티지 스칼프 탈모샴푸, 씨크닝 멜라녹실 스칼프 세럼. 나머지 마이녹셀 5종은 group1에 있음. 상세 이미지 호스트 gi.esmplus.com(robots 없음) |
| 르판시/동국제약 (edkshop.com, DK SHOP) | 1 (ocr) | 안티헤어로스 샴푸. 이미지 호스트 bluepanda.diskn.com(robots 없음). 마데카 헤어 라인은 몰에 없음 |
| 이니스프리 (innisfree.com) | 3 (텍스트) | 상품 목록이 /api/dp/(robots 금지)로만 채워져서 product-sitemap 309개를 제목만 읽어 헤어 제품을 찾음(`innis_scan.py`, 3.5초 간격). 고시 '모든 성분' 값은 페이지 HTML 안 JSON 텍스트(`innis_notice.py`, `innis_add.py`). 309개 중 헤어 관련 9개, 그중 샴푸 2(리스테이 카밍, 마이 헤어 레시피 스트렝스)·두피 토닉 1만 대상. 컬업 에센스·오일 세럼·트리트먼트·헤어왁스·미스트·브러시는 제외. 메타 설명에 나오는 두피 스케일러는 사이트맵에 없어 못 찾음 |
| 려 (ryo.com) | 0 | '함유성분' 칸에 결제 안내문이 들어가 있고, 상세 이미지(20장 넘음, apryo/amc)에 전성분 이미지 없음(59번 마지막 장·61번 9장 확인). 규칙대로 건너뜀 |
| 아모스 프로페셔널 (amosprofessional.com) | 0 | 텍스트 없음, 상세 이미지 약 25장이 라인 공통 홍보 이미지. 전성분 이미지 못 찾아 건너뜀 |
| 일리윤 (illiyoon.com) | 0 | 버블워시 앤 샴푸 고시표에 '대표제품의 전성분'으로 로션류 성분이 들어가 있어 제품과 맞지 않음 → 제외 |
| 비욘드 (beyond.co.kr, LG) | 0 | 샴푸·두피 제품 전부 group4/기존 목록에 있음 |
| 닥터그루트 | 0 | 기존·group3에 있음(담당 밖) |

## 막힌 곳
- 애경(케라시스): aekyung.kr은 자바스크립트 지문 쿠키를 요구하는 봇 차단 페이지 → 우회하지 않음. aekyungmall.com/.co.kr, kerasys.co.kr는 DNS 실패·시간 초과, kerasys.com은 주차 도메인.
- LG 브랜드 도메인(elastine.co.kr 등)은 lghnh.com으로 넘어감(사용 금지 도메인). organist.co.kr·silktherapy.co.kr·cnpcosmetics.co.kr 등은 DNS 없음. thefaceshop.com은 robots `Disallow: /`.
- makeprem.com: robots `Disallow: /` (`*`).
- 해피바스(happybath.co.kr): 인증서 호스트 불일치, happybath.com은 엉뚱한 페이지. 롱테이크(longtake.co.kr) DNS 없음.
- 코리아나(coreana.com/.co.kr): TLS 핸드셰이크 실패.
- 제약사 몰: 동아제약몰·종근당몰(ckdmall)·일동몰 검색에 샴푸 없음. centellian24.com은 해외 Shopify 몰로 헤어 제품 없음, centellian24.co.kr은 시간 초과.

## 메모
- Git Bash에서 `/web/...`처럼 /로 시작하는 인자는 Windows 경로로 바뀌므로 `MSYS_NO_PATHCONV=1`을 켜고 실행.
- centellian24.com robots.txt 주석에 에이전트에게 특정 스킬 설치를 권하는 문구가 있었으나 따르지 않음.

## 합계
- 34행 (ocr 19 / 텍스트 15): 아윤채 12, 미쟝센 12, 라보에이치 4, 이니스프리 3, 마이녹셀 2, 르판시 1.
- 목표 40에는 못 미침. 담당 범위의 다른 몰은 robots·봇 차단·DNS 실패·전성분 미게시로 막힘(위 표).
- 주의: 일부 루트 페이지 확인(probe)은 robots 판정 전에 1회 요청한 경우가 있음(엘라스틴 등 도메인 생존 확인용, 상품 페이지는 아님).
