"""수집 규칙: 어떤 카테고리를, 몇 개, 어떤 필드로 정리하는지 한곳에 모아 둔다.

이 파일만 고치면 수집 범위·태그 규칙이 바뀐다 (crawl.py는 건드리지 않아도 된다).
"""

# ── 1. 수집 범위 ─────────────────────────────────────────────
# 다나와 카테고리 URL 코드. 하위 카테고리가 있으면 crawl.py가 자동으로 내려가서 함께 모은다.
# app_category: 우리 앱에서 쓸 분류 이름 (다나와 분류가 바뀌어도 이 이름은 유지)
CATEGORIES = [
    {'cate': '18313576', 'app_category': 'shampoo_hairloss', 'label': '탈모샴푸'},
    {'cate': '18313515', 'app_category': 'shampoo_general', 'label': '일반샴푸'},
    {'cate': '18232895', 'app_category': 'hairloss_care', 'label': '탈모케어'},
    {'cate': '18255416', 'app_category': 'scalp_care', 'label': '두피케어'},
    {'cate': '18241113', 'app_category': 'conditioner_treatment', 'label': '린스/트리트먼트'},
    {'cate': '18232903', 'app_category': 'essence_oil', 'label': '헤어에센스/오일'},
]

# 카테고리마다 다나와 '인기상품순' 첫 페이지(최대 30개)만 모은다.
# 다나와 robots.txt가 목록 추가 로딩(/list/ajax/)을 막고 있어서 그 이상은 가져오지 않는다.
TOP_N = 30

# 요청 사이 간격(초). prod.danawa.com robots.txt에는 Crawl-delay가 없지만 서버 부담을 줄이려 3초 쉰다.
# (검색 도메인 search.danawa.com은 Crawl-delay 10초라 아예 쓰지 않는다.)
DELAY_SEC = 3
IMAGE_DELAY_SEC = 1

USER_AGENT = 'DupilogResearchBot/0.1 (student capstone research; non-commercial)'


# ── 2. 두피 고민 태그 (규칙 기반, 참고용) ─────────────────────
# 상품명·요약 스펙·주요성분에 아래 단어가 있으면 태그를 붙인다.
# 키는 앱의 증상 키(scalpDegree.ts)와 같게 맞췄다. '효과가 있다'는 뜻이 아니라 '이 고민을 겨냥한 제품'이라는 뜻.
CONCERN_KEYWORDS = {
    'hair_loss': ['탈모', '두피강화', '모발강화', '카페인', '비오틴', '나이아신아마이드', '덱스판테놀', '살리실산', '엘-멘톨'],
    'dandruff': ['비듬', '징크피리치온', '피록톤올아민', '클림바졸', '케토코나졸', '각질', '스케일러', '스케일링'],
    'excess_sebum': ['지성', '피지', '쿨링', '멘톨', '딥클렌징', '노폐물', '유분'],
    'inter_follicular_erythema': ['진정', '민감', '시카', '병풀', '판테놀', '알란토인', '약산성', '저자극'],
    'micro_keratin': ['건성', '보습', '각질', '세라마이드', '히알루론'],
    'follicular_pustule': ['트러블', '여드름', '티트리', '항균', '뾰루지'],
}

# 식약처 기능성 인증 표기 (다나와 스펙의 '기능성인증: ...', '식약처인증: ...' 값).
# 같은 인증을 다르게 적은 것은 하나로 맞춘다. 비건 인증 등 나머지 '...인증'은 other_certs로 간다.
FUNCTIONAL_CERT_KEYS = ['기능성인증', '식약처인증']
CERT_ALIASES = {'탈모완화도움': '탈모증상완화'}

# 스펙 문구 가운데 '속성'으로 따로 모을 것
ATTRIBUTE_WORDS = ['설페이트프리', '실리콘프리', '파라벤프리', '약산성', '비건', '무향', '저자극', '펌프형', '튜브형', '대용량', '리필']
