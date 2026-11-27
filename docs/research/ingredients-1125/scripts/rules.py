# 성분 분류 규칙 (2026-11-25 초안). 화장품 성분 지식 기반 수기 분류 + 접미사 규칙.
# 이 파일만 고치면 build_classification.py 결과가 다시 만들어진다.
import re

CLASS = {
    'S1': '세정제(강)', 'S2': '세정제(중)', 'S3': '세정제(순)',
    'PRE': '보존제', 'FRA': '향료', 'ALG': '알레르기 표시 향 성분',
    'HUM': '보습제', 'EMO': '유연제·오일', 'CON': '컨디셔닝', 'SIL': '실리콘',
    'THK': '점증·유화', 'PH': 'pH 조절·킬레이트', 'COL': '색소', 'SOL': '용제',
    'DAN': '비듬 유효성분', 'KER': '각질 성분', 'SOO': '진정 계열 추출물',
    'HL': '탈모 마케팅 성분', 'COOL': '쿨링', 'AA': '아미노산·단백질(모발용)',
    'PLT': '기타 식물 추출물', 'ETC': '기타 기능 성분', 'UNK': '불명',
}

# ── 1) 표기 정규화: 원문 → canonical ─────────────────────────────
SPELLING = {
    '메칠클로로이소치아졸리논/메칠이소치아졸리논(3:1)': '메틸클로로이소치아졸리논/메틸이소치아졸리논(3:1)',
    '살리실산(살리실릭애씨드)': '살리실릭애씨드',
    '바이오틴': '비오틴',
    '글리신': '글라이신',
    '시트론넬올': '시트로넬올',
    '피피지-3카프릴릴에테르': '피피지-3카프릴릴에터',
    '피피지-3미리스틸에테르': '피피지-3미리스틸에터',
    '다이카프릴릴에테르': '다이카프릴릴에터',
    '다이카프릴릴에텔': '다이카프릴릴에터',
    '라우라미드디이에이': '라우라마이드디이에이',
    '다이소듐라우리릴설포석시네이트': '다이소듐라우릴설포석시네이트',
    '다이소듐라우리레스설포석시네이트': '다이소듐라우레스설포석시네이트',
    '알파-아이소메틸이오논': '알파-아이소메틸아이오논',
    '피톤올아민': '피록톤올아민',
    '대왕송잎추출물': '대왕소나무잎추출물',
    '피이지-6카프릴릭/카프릭글리세라이즈': '피이지-6카프릴릭/카프릭글리세라이드',
    '페퍼민트잎/잎/줄기오일': '페퍼민트잎/줄기오일',
    '레몬밤잎': '레몬밤잎오일',   # 원문에서 '레몬밤잎', '오일' 두 줄로 쪼개짐(닥터방기원 쿨 탈모샴푸)
}
SPELLING_NOTE = {
    '피톤올아민': '피록톤올아민 오기로 추정(헤드앤숄더 애플 프레쉬, 같은 라인 전 제품에 피록톤올아민)',
    '레몬밤잎': "원문 '레몬밤잎'+'오일'이 한 성분(레몬밤잎오일)이 쪼개진 것으로 추정",
    '오일': "앞 줄 '레몬밤잎'과 붙어야 하는 조각으로 추정 — 단독 성분 아님",
    '페퍼민트잎/잎/줄기오일': "'잎' 중복 오기",
    '다이소듐라우리릴설포석시네이트': "'라우릴' 오기",
    '다이소듐라우리레스설포석시네이트': "'라우레스' 오기",
    '알파-아이소메틸이오논': "'아이오논' 오기",
    '라우라미드디이에이': "'라우라마이드' 표기 변형",
}


def canonical(raw: str) -> str:
    s = raw.split('*')[0]
    s = s.replace('※', '').replace('™', '').replace('／', '/').strip()
    return SPELLING.get(s, s)


# ── 2) 분류표: canonical | class | group_key | concern | note ──────────
# concern: 보습·장벽 / 진정 / 쿨링·가려움 / 각질 / 탈모 / 자극 / 비듬 / 기름기 (복수는 ;)
TABLE = r'''
정제수|SOL|water||
에탄올|SOL|ethanol|자극|건조·따가움 가능
변성알코올|SOL|ethanol|자극|건조·따가움 가능
아이소프로필알코올|SOL|isopropyl_alcohol|자극|
다이프로필렌글라이콜|SOL|dipropylene_glycol||향 용제 겸 보습
헥실렌글라이콜|SOL|hexylene_glycol||
트라이에틸시트레이트|SOL|triethyl_citrate||향 고정·용제
부탄|SOL|propellant||드라이샴푸 분사제
프로판|SOL|propellant||드라이샴푸 분사제
아이소부탄|SOL|propellant||드라이샴푸 분사제
메틸퍼플루오로아이소부틸에터|SOL|methyl_perfluorobutyl_ether||휘발성 용제
메틸퍼플루오로부틸에터|SOL|methyl_perfluorobutyl_ether||휘발성 용제
빙하수|SOL|water||물(마케팅 표기)
토탄수|SOL|peat||토탄 추출수
시트릭애씨드|PH|citric_acid||
소듐시트레이트|PH|citric_acid||
다이소듐이디티에이|PH|edta||킬레이트
테트라소듐이디티에이|PH|edta||킬레이트
펜타소듐펜테테이트|PH|pentetate||킬레이트
소듐메타포스페이트|PH|phosphate||킬레이트
다이소듐포스페이트|PH|phosphate||완충
소듐하이드록사이드|PH|hydroxide||
포타슘하이드록사이드|PH|hydroxide||
하이드로클로릭애씨드|PH|hydrochloric_acid||
아미노메틸프로판올|PH|aminomethyl_propanol||
소듐카보네이트|PH|carbonate||
락틱애씨드|PH|lactic_acid|각질|AHA지만 샴푸에선 보통 pH 조절 농도
소듐락테이트|HUM|lactic_acid|보습·장벽|NMF 성분, pH 완충 겸
아세틱애씨드|PH|acetic_acid||
소듐아세테이트|PH|acetic_acid||
석시닉애씨드|PH|succinic_acid||
파이틱애씨드|PH|phytic_acid||킬레이트
비니거|PH|vinegar||식초, 헤어 린스 마케팅
글루코노락톤|PH|gluconolactone|각질|PHA. 샴푸에선 pH·킬레이트 용도가 주
소듐벤조에이트|PRE|benzoate||
벤조익애씨드|PRE|benzoate||
포타슘솔베이트|PRE|sorbate||
소르빅애씨드|PRE|sorbate||
페녹시에탄올|PRE|phenoxyethanol||
메틸클로로이소치아졸리논/메틸이소치아졸리논(3:1)|PRE|mit|자극|사전 mit
데하이드로아세틱애씨드|PRE|dehydroacetic_acid||
소듐살리실레이트|PRE|salicylate_salt||살리실산 염. 보존제 용도(사전 salicylic과 구분)
벤질알코올|PRE|benzyl_alcohol|자극|보존제이자 알레르기 25종 목록 성분 — 표시만으로 용도 구분 불가
1,2-헥산다이올|PRE|hexanediol||보존 보조·보습
카프릴릴글라이콜|PRE|caprylyl_glycol||보존 보조·보습
에틸헥실글리세린|PRE|ethylhexylglycerin||보존 보조
하이드록시아세토페논|PRE|hydroxyacetophenone||보존 보조·산화방지
글리세릴카프릴레이트|PRE|glyceryl_caprylate||보존 보조·유화
트로폴론|PRE|tropolone||항균
헥사메딘다이이세티오네이트|PRE|hexamidine||항균·보존
향료|FRA|fragrance|자극|사전 fragrance
오일|UNK|oil_fragment||
리날룰|ALG|linalool|자극|알레르기 25종
리모넨|ALG|limonene|자극|알레르기 25종
헥실신남알|ALG|hexyl_cinnamal|자극|알레르기 25종
제라니올|ALG|geraniol|자극|알레르기 25종
시트로넬올|ALG|citronellol|자극|알레르기 25종
알파-아이소메틸아이오논|ALG|alpha_isomethyl_ionone|자극|알레르기 25종
하이드록시시트로넬알|ALG|hydroxycitronellal|자극|알레르기 25종
벤질살리실레이트|ALG|benzyl_salicylate|자극|알레르기 25종. 살리실산(각질)과 무관
쿠마린|ALG|coumarin|자극|알레르기 25종
벤질벤조에이트|ALG|benzyl_benzoate|자극|알레르기 25종
시트랄|ALG|citral|자극|알레르기 25종
부틸페닐메틸프로피오날|ALG|butylphenyl_methylpropional|자극|알레르기 25종(EU 사용 금지 성분, 릴리알)
유제놀|ALG|eugenol|자극|알레르기 25종
아밀신남알|ALG|amyl_cinnamal|자극|알레르기 25종
4-터피네올|FRA|terpinen_4_ol||티트리 오일 주성분, 향 용도
소듐라우릴설페이트|S1|sls|자극|사전 sls
암모늄라우릴설페이트|S1|sls|자극|사전 sls
소듐라우레스설페이트|S1|sles|자극|SLS보다 순하지만 황산계. 사전 sls에 미포함
암모늄라우레스설페이트|S1|sles|자극|황산계. 사전 sls에 미포함
소듐C10-15알케스설페이트|S1|sles|자극|황산계
소듐C14-16올레핀설포네이트|S1|aos|자극|설포네이트계, 탈지력 강함
티이에이-도데실벤젠설포네이트|S1|dodecylbenzenesulfonate|자극|
소듐코코일이세티오네이트|S2|isethionate||
소듐이세티오네이트|S2|isethionate||
소듐라우로일메틸이세티오네이트|S2|isethionate||
소듐메틸코코일타우레이트|S2|taurate||
소듐메틸올레오일타우레이트|S2|taurate||
다이소듐라우레스설포석시네이트|S2|sulfosuccinate||
다이소듐라우릴설포석시네이트|S2|sulfosuccinate||
다이소듐운데실렌아미도엠이에이-설포석시네이트|S2|sulfosuccinate||
소듐라우로일사코시네이트|S2|sarcosinate||
포타슘올리베이트|S2|soap||비누(알칼리)
코코넛애씨드|S2|soap||알칼리와 비누화되어 세정
다이소듐코코일글루타메이트|S3|amino_acid_surfactant||아미노산계
소듐코코일글루타메이트|S3|amino_acid_surfactant||아미노산계
소듐라우로일글루타메이트|S3|amino_acid_surfactant||아미노산계
티이에이-코코일글루타메이트|S3|amino_acid_surfactant||아미노산계
소듐코코일알라니네이트|S3|amino_acid_surfactant||아미노산계
포타슘코코일글리시네이트|S3|amino_acid_surfactant||아미노산계
소듐라우로일메틸아미노프로피오네이트|S3|amino_acid_surfactant||아미노산계
소듐다이라우미도글루타미드라이신|S3|amino_acid_surfactant||제미니형 아미노산계
포타슘운데실레노일하이드롤라이즈드콩단백질|S3|protein_surfactant||단백질계
코코일하이드롤라이즈드콩단백질|S3|protein_surfactant||단백질계
코카미도프로필베타인|S3|betaine_surfactant|자극|양쪽성. 원료 불순물(DMAPA) 접촉 알레르기 보고
라우릴베타인|S3|betaine_surfactant||양쪽성
코코-베타인|S3|betaine_surfactant||양쪽성
바바수아미도프로필베타인|S3|betaine_surfactant||양쪽성
라우릴하이드록시설테인|S3|sultaine||양쪽성
다이소듐코코암포다이아세테이트|S3|amphoacetate||양쪽성
소듐코코암포아세테이트|S3|amphoacetate||양쪽성
코코-글루코사이드|S3|glucoside||비이온 당계
라우릴글루코사이드|S3|glucoside||비이온 당계
데실글루코사이드|S3|glucoside||비이온 당계
카프릴릴/카프릴글루코사이드|S3|glucoside||비이온 당계
다이소듐코코-글루코사이드시트레이트|S3|glucoside||
소듐라우레스-6카복실레이트|S3|laureth_carboxylate||
소듐라우레스-4카복실레이트|S3|laureth_carboxylate||
라우레스-6카복실릭애씨드|S3|laureth_carboxylate||
소듐라우릴글라이콜카복실레이트|S3|laureth_carboxylate||
코카마이드엠이에이|THK|cocamide||기포·점증 보조
코카마이드메틸엠이에이|THK|cocamide||기포·점증 보조
코카마이드미파|THK|cocamide||기포·점증 보조
코카마이드디이에이|THK|cocamide_dea|자극|DEA계, 접촉 알레르기 보고
라우라마이드디이에이|THK|cocamide_dea|자극|DEA계
피피지-2하이드록시에틸코카마이드|THK|cocamide||기포·점증 보조
소듐클로라이드|THK|salt||점도 조절(소금)
암모늄클로라이드|THK|salt||점도 조절
소듐설페이트|THK|salt||점도 조절
암모늄설페이트|THK|salt||점도 조절
씨솔트|KER|sea_salt|각질|물리 스크럽 마케팅. 녹으면 소금(점도 조절)과 같음
소듐자일렌설포네이트|THK|xylenesulfonate||점도 조절(하이드로트로프)
소듐폴리나프탈렌설포네이트|THK|dispersant||분산제
글라이콜다이스테아레이트|THK|glycol_distearate||펄화제
트라이하이드록시스테아린|THK|trihydroxystearin||현탁·점증
카보머|THK|carbomer||
아크릴레이트/C10-30알킬아크릴레이트크로스폴리머|THK|acrylates_crosspolymer||
피이지-크로스폴리머|THK|peg_crosspolymer||
피이지-1크로스폴리머|THK|peg_crosspolymer||
스타이렌/아크릴레이트코폴리머|THK|opacifier||불투명화
하이드록시프로필메틸셀룰로오스|THK|cellulose||
마이크로크리스탈린셀룰로오스|THK|cellulose||
아라비아고무나무검|THK|gum||
하이드록시프로필구아|THK|guar||비양이온 구아
알진|THK|algin||
덱스트린|THK|dextrin||
세틸알코올|THK|fatty_alcohol||지방알코올
스테아릴알코올|THK|fatty_alcohol||지방알코올
세테아릴알코올|THK|fatty_alcohol||지방알코올
미리스틸알코올|THK|fatty_alcohol||지방알코올
라우릴알코올|THK|fatty_alcohol||지방알코올
아이소스테아릴알코올|THK|fatty_alcohol||지방알코올
글리세릴스테아레이트|THK|glyceryl_ester||유화
글리세릴올리에이트|THK|glyceryl_ester||유화·유연
글리세릴시트레이트/락테이트/리놀리에이트/올리에이트|THK|glyceryl_ester||유화
하이드로제네이티드레시틴|THK|lecithin||유화. 리포좀 마케팅
폴리솔베이트20|THK|polysorbate||가용화
폴록사머407|THK|poloxamer||가용화
라우레스-2|THK|laureth||비이온 유화·가용화
라우레스-3|THK|laureth||비이온
라우레스-4|THK|laureth||비이온
라우레스-20|THK|laureth||비이온
라우레스-23|THK|laureth||비이온
C12-15파레스-3|THK|pareth||비이온
C12-13파레스-9|THK|pareth||비이온
C12-13알케스-9|THK|pareth||비이온
트라이데세스-7|THK|trideceth||비이온
트라이데세스-10|THK|trideceth||비이온
피이지-40하이드로제네이티드캐스터오일|THK|peg_hco||향 가용화
피이지-60하이드로제네이티드캐스터오일|THK|peg_hco||향 가용화
피이지-6카프릴릭/카프릭글리세라이드|THK|peg_glyceride||가용화
피이지-7글리세릴코코에이트|THK|peg_glyceride||유연·가용화
피이지-2라우레이트|THK|peg_ester||
피이지-150펜타에리스리틸테트라스테아레이트|THK|peg_thickener||점증
피이지-120메틸글루코스디올리에이트|THK|peg_thickener||점증
피이지-150|THK|peg||
피이지-45M|THK|peg||미끄럼·피막
피이지-14M|THK|peg||미끄럼·피막
피이지-10|THK|peg||
피피지-30스테아레스-4|THK|ppg_ether||
폴리글리세릴-10스테아레이트|THK|polyglyceryl||유화
폴리글리세릴-4카프레이트|THK|polyglyceryl||가용화
사이클로덱스트린|ETC|cyclodextrin||포접(냄새·향 캡슐)
하이드록시프로필사이클로덱스트린|ETC|cyclodextrin||포접
셀룰로오스아세테이트부티레이트|ETC|encapsulation||피막·캡슐 소재
콜레스테릴헥실다이카바메이트풀루란|ETC|encapsulation||나노 캡슐 소재
글리세린|HUM|glycerin|보습·장벽|
부틸렌글라이콜|HUM|butylene_glycol||보습·용제
프로판다이올|HUM|propanediol||보습·용제
프로필렌글라이콜|HUM|propylene_glycol|자극|보습·용제, 접촉 알레르기 보고
메틸프로판다이올|HUM|methylpropanediol||
펜틸렌글라이콜|HUM|pentylene_glycol||보존 보조 겸
피피지-10솔비톨|HUM|sorbitol||
솔비톨|HUM|sorbitol||
자일리톨|HUM|xylitol|보습·장벽|
자일리틸글루코사이드|HUM|xylitol|보습·장벽|아쿠아실 계열
안하이드로자일리톨|HUM|xylitol|보습·장벽|아쿠아실 계열
에리스리톨|HUM|erythritol||
만니톨|HUM|mannitol||
말티톨|HUM|maltitol||
트레할로오스|HUM|trehalose|보습·장벽|
수크로오스|HUM|sucrose||
이노시톨|HUM|inositol||
글라이코젠|HUM|glycogen||
베타인|HUM|betaine|보습·장벽|트라이메틸글라이신(세정제 베타인과 다름)
피씨에이|HUM|pca|보습·장벽|NMF
소듐피씨에이|HUM|pca|보습·장벽|NMF
징크피씨에이|ETC|zinc|기름기|피지 조절 마케팅
하이드록시에틸우레아|HUM|urea|보습·장벽|
이눌린|HUM|inulin|보습·장벽|프리바이오틱 마케팅
베타-글루칸|HUM|beta_glucan|보습·장벽;진정|
하이드롤라이즈드옥수수전분|HUM|starch||
소듐하이알루로네이트|HUM|hyaluronic|보습·장벽|
하이알루로닉애씨드|HUM|hyaluronic|보습·장벽|
하이드롤라이즈드하이알루로닉애씨드|HUM|hyaluronic|보습·장벽|
소듐아세틸레이티드하이알루로네이트|HUM|hyaluronic|보습·장벽|
소듐하이알루로네이트크로스폴리머|HUM|hyaluronic|보습·장벽|
하이드롤라이즈드소듐하이알루로네이트|HUM|hyaluronic|보습·장벽|
포타슘하이알루로네이트|HUM|hyaluronic|보습·장벽|
하이드록시프로필트라이모늄하이알루로네이트|CON|hyaluronic|보습·장벽|양이온화 히알루론산
판테놀|HUM|panthenol|진정;보습·장벽|사전 panthenol
덱스판테놀|HUM|panthenol|진정;보습·장벽;탈모|사전 panthenol. 탈모 증상 완화 고시 성분
세라마이드엔피|HUM|ceramide|보습·장벽|
세라마이드에이피|HUM|ceramide|보습·장벽|
세라마이드에이에스|HUM|ceramide|보습·장벽|
세라마이드이오피|HUM|ceramide|보습·장벽|
세라마이드엔에스|HUM|ceramide|보습·장벽|
하이드록시프로필비스팔미타마이드엠이에이|HUM|ceramide|보습·장벽|유사 세라마이드
피토스핑고신|HUM|ceramide|보습·장벽|세라마이드 전구체
콜레스테롤|HUM|cholesterol|보습·장벽|장벽 지질
글라이코스핑고리피드|HUM|glycolipid|보습·장벽|
글라이코리피드|HUM|glycolipid|보습·장벽|
리놀레익애씨드|EMO|fatty_acid||장벽 지방산
올레익애씨드|EMO|fatty_acid||
스테아릭애씨드|EMO|fatty_acid||
라우릭애씨드|EMO|fatty_acid||
카프릴릭/카프릭트라이글리세라이드|EMO|mct||
아이소프로필미리스테이트|EMO|ipm||
아이소프로필팔미테이트|EMO|ipm||
다이카프릴릴에터|EMO|dicaprylyl_ether||
다이-C12-13알킬말레이트|EMO|alkyl_malate||
코코-카프릴레이트/카프레이트|EMO|coco_caprylate||
피피지-3카프릴릴에터|EMO|ppg_ether||
피피지-3미리스틸에터|EMO|ppg_ether||
피피지-14부틸에터|EMO|ppg_ether||
스쿠알란|EMO|squalane|보습·장벽|
시어버터|EMO|shea|보습·장벽|
야자씨버터|EMO|palm_kernel||
식물성오일|EMO|plant_oil||
헥사데센|UNK|olefin||C16 올레핀. 원료(올레핀설포네이트) 잔류 표기로 추정
테트라데센|UNK|olefin||C14 올레핀. 원료 잔류 표기로 추정
다이메티콘|SIL|dimethicone||
다이메티콘올|SIL|dimethicone||
아모다이메티콘|SIL|amodimethicone||
메톡시아모다이메티콘/실세스퀴옥세인코폴리머|SIL|amodimethicone||
메톡시피이지/피피지-7/3아미노프로필다이메티콘|SIL|amodimethicone||
사이클로테트라실록세인|SIL|cyclosiloxane||D4, EU 씻어내는 제품 0.1% 제한
폴리쿼터늄-6|CON|polyquaternium||
폴리쿼터늄-7|CON|polyquaternium||
폴리쿼터늄-10|CON|polyquaternium||
폴리쿼터늄-11|CON|polyquaternium||
폴리쿼터늄-22|CON|polyquaternium||
폴리쿼터늄-51|CON|polyquaternium||MPC 폴리머(보습 마케팅)
폴리쿼터늄-67|CON|polyquaternium||
폴리쿼터늄-76|CON|polyquaternium||
구아하이드록시프로필트라이모늄클로라이드|CON|cationic_guar||
하이드록시프로필구아하이드록시프로필트라이모늄클로라이드|CON|cationic_guar||
스테아트라이모늄클로라이드|CON|quat||
세트리모늄클로라이드|CON|quat||
라우트라이모늄클로라이드|CON|quat||
다이스테아릴다이모늄클로라이드|CON|quat||
스테아라미도프로필다이메틸아민|CON|amidoamine||
아크릴아미도프로필트라이모늄클로라이드/아크릴레이트코폴리머|CON|cationic_polymer||
메타크릴로일에틸베타인/아크릴레이트코폴리머|CON|film_polymer||피막
청색1호|COL|colorant_tar|자극|타르색소
적색227호|COL|colorant_tar|자극|타르색소
황색4호|COL|colorant_tar|자극|타르색소
적색504호|COL|colorant_tar|자극|타르색소
황색203호|COL|colorant_tar|자극|타르색소
황색5호|COL|colorant_tar|자극|타르색소
자색401호|COL|colorant_tar|자극|타르색소
카라멜|COL|caramel||
티타늄디옥사이드|COL|titanium_dioxide||펄·불투명
합성플루오르플로고파이트|COL|mica_pearl||펄
크로뮴하이드록사이드그린|COL|chromium_green||
호박가루|ETC|amber_powder||마케팅 성분
실리카|ETC|absorbent|기름기|흡착
카올린|ETC|clay|기름기|피지 흡착
몬모릴로나이트|ETC|clay|기름기|피지 흡착
화산재|ETC|clay|기름기|흡착
씨실트|ETC|clay|기름기|흡착(머드)
옥수수전분|ETC|starch_powder|기름기|드라이샴푸 흡착
쌀전분|ETC|starch_powder|기름기|드라이샴푸 흡착
피록톤올아민|DAN|piroctone|비듬|사전 piroctone
클림바졸|DAN|climbazole|비듬|사전 climbazole
징크피리치온|DAN|zpt|비듬;탈모|사전 zpt. 탈모 증상 완화 고시 성분
티트리잎오일|DAN|teatree|비듬|사전 teatree. 의약품·고시 성분 아님, 근거 시험은 5% 농도
징크클로라이드|ETC|zinc|기름기|피지·수렴
살리실릭애씨드|KER|salicylic|각질;기름기|사전 salicylic
카프릴로일살리실릭애씨드|KER|lha|각질|LHA(살리실산 유도체). 사전 salicylic 포함 여부 결정 필요
나이아신아마이드|ETC|niacinamide|기름기|사전 niacinamide
비오틴|HL|biotin|탈모|사전 biotin. 탈모 증상 완화 고시 성분
카페인|HL|caffeine|탈모|사전 caffeine
멘톨|COOL|menthol|쿨링·가려움;탈모|사전 menthol. 엘-멘톨은 탈모 증상 완화 고시 성분
멘틸락테이트|COOL|menthyl_lactate|쿨링·가려움|멘톨 유도체, 사전 menthol 미포함
캠퍼|COOL|camphor|쿨링·가려움;자극|
콘민트잎추출물|COOL|mint|쿨링·가려움|추출물은 멘톨 함량 낮음
콘민트오일|COOL|mint|쿨링·가려움;자극|멘톨 다량 함유 정유
콘민트잎/줄기오일|COOL|mint|쿨링·가려움;자극|
페퍼민트오일|COOL|mint|쿨링·가려움;자극|멘톨 함유 정유
페퍼민트잎/줄기오일|COOL|mint|쿨링·가려움;자극|
페퍼민트잎추출물|COOL|mint|쿨링·가려움|
박하추출물|COOL|mint|쿨링·가려움|
스피어민트추출물|COOL|mint|쿨링·가려움|
폴스애플민트잎추출물|COOL|mint|쿨링·가려움|
애플민트잎추출물|COOL|mint|쿨링·가려움|
유칼립투스잎오일|COOL|eucalyptus|쿨링·가려움;자극|청량 정유
유칼립투스잎추출물|COOL|eucalyptus|쿨링·가려움|
아데노신|HL|adenosine|탈모|국내 주름 고시 성분, 모발용은 마케팅
카퍼트라이펩타이드-1|HL|peptide|탈모|
아세틸테트라펩타이드-3|HL|peptide|탈모|카필렉실 계열 마케팅
트록세루틴|HL|troxerutin|탈모|혈행 마케팅(확신 낮음)
알지닌/라이신폴리펩타이드|HL|peptide|탈모|
인삼추출물|HL|ginseng|탈모|
인삼수|HL|ginseng|탈모|
검정콩추출물|HL|black_bean|탈모|블랙푸드 마케팅
검은깨추출물|HL|black_sesame|탈모|
하수오뿌리추출물|HL|fallopia|탈모|
맥주효모추출물|HL|yeast|탈모|
약모밀추출물|HL|houttuynia|탈모;진정|어성초
참당귀뿌리추출물|HL|angelica|탈모|
왜당귀뿌리추출물|HL|angelica|탈모|
천궁뿌리추출물|HL|cnidium|탈모|
측백나무잎추출물|HL|thuja|탈모|측백엽
측백나무씨추출물|HL|thuja|탈모|
한련초추출물|HL|eclipta|탈모|
흑미추출물|HL|black_rice|탈모|블랙푸드 마케팅
흑미강추출물|HL|black_rice|탈모|
흑미검정추출물|HL|black_rice|탈모|
은행나무잎추출물|HL|ginkgo|탈모|혈행 마케팅
가시오갈피뿌리추출물|HL|eleuthero|탈모|
동충하초추출물|HL|cordyceps|탈모|
돌콩추출물|HL|glycine_soja|탈모|엑소좀 마케팅
로즈마리잎오일|HL|rosemary|탈모;자극|미녹시딜 2%와 비교한 소규모 시험 있음
로즈마리잎추출물|PLT|rosemary|탈모|
로즈마리꽃추출물|PLT|rosemary||
소듐디엔에이|SOO|pdrn|진정|PDRN 마케팅
병풀추출물|SOO|centella|진정|시카
병풀잎추출물|SOO|centella|진정|시카
병풀꽃/잎/줄기추출물|SOO|centella|진정|시카
하이드롤라이즈드병풀단백질|AA|centella|진정|
마데카소사이드|SOO|centella|진정|병풀 유래 단일 성분
알란토인|SOO|allantoin|진정|추출물 아님, 진정 성분
하이드록시페닐프로파미도벤조익애씨드|SOO|anti_itch|진정;쿨링·가려움|귀리 아베난쓰라마이드 유사체(가려움 완화 마케팅)
마트리카리아꽃수|SOO|chamomile|진정|
마트리카리아꽃/잎추출물|SOO|chamomile|진정|
캐모마일꽃오일|SOO|chamomile|진정;자극|
쇠뜨기/(아르니카 몬타나/마트리카리아)꽃추출물|SOO|chamomile|진정|복합 추출물
알로에베라잎추출물|SOO|aloe|진정;보습·장벽|
녹차추출물|SOO|green_tea|진정|
녹차수|SOO|green_tea|진정|
녹차씨추출물|SOO|green_tea||
녹차씨오일|EMO|green_tea||
황금추출물|SOO|scutellaria|진정|
스페인감초뿌리추출물|SOO|licorice|진정|
프로폴리스추출물|SOO|propolis|진정;자극|접촉 알레르기 잘 알려진 성분
꿀추출물|HUM|honey|보습·장벽|
로얄젤리추출물|HUM|royal_jelly|보습·장벽|
모란뿌리추출물|SOO|paeonia|진정|
모란가지/꽃/잎추출물|SOO|paeonia|진정|
작약뿌리추출물|SOO|paeonia|진정|
쇠비름추출물|SOO|portulaca|진정|
버지니아풍년화껍질/잎/잔가지추출물|SOO|witch_hazel|진정;기름기|수렴
귀리커넬추출물|SOO|oat|진정;쿨링·가려움|
귀리펩타이드|AA|oat|진정|
포트마리골드꽃추출물|SOO|calendula|진정|
고삼뿌리추출물|SOO|sophora|진정;비듬|항균 마케팅
인도멀구슬나무잎추출물|SOO|neem|진정;비듬|님, 항균 마케팅
인도멀구슬나무꽃추출물|SOO|neem|진정|
오레가노잎추출물|PLT|oregano|비듬|항균 마케팅
라벤더오일|FRA|lavender|자극|정유(향 용도)
라벤더꽃추출물|PLT|lavender||
라벤더추출물|PLT|lavender||
티트리꽃/잎/줄기추출물|PLT|teatree|비듬|오일 아님 — 사전 teatree 근거(5% 오일)와 다름
티트리잎추출물|PLT|teatree|비듬|오일 아님
티트리잎수|PLT|teatree|비듬|오일 아님
티트리추출물|PLT|teatree|비듬|오일 아님
베르가모트오일|FRA|bergamot|자극|정유(향 용도)
오렌지껍질오일|FRA|orange|자극|정유(향 용도)
바질오일|FRA|basil|자극|정유
스타아니스열매/씨오일|FRA|star_anise|자극|정유
연필향나무오일|FRA|cedarwood|자극|정유
솔잣나무오일|FRA|pine|자극|정유
분비나무오일|FRA|fir|자극|정유
아틀라스시다나무껍질오일|FRA|cedarwood|자극|정유
라임전초오일|FRA|lime|자극|정유
멕시칸주니퍼오일|FRA|juniper|자극|정유
커먼자스민오일|FRA|jasmine|자극|정유
발삼아미리스껍질오일|FRA|amyris|자극|정유
레몬밤잎오일|FRA|lemon_balm|자극|정유(원문 쪼개짐 복원)
레티놀|ETC|retinol|자극|비타민A
토코페롤|ETC|vitamin_e||산화방지
토코페릴아세테이트|ETC|vitamin_e||
아스코빌팔미테이트|ETC|vitamin_c||산화방지
소듐아스코빌포스페이트|ETC|vitamin_c||
피리독신|ETC|vitamin_b6||
피리독신에이치씨엘|ETC|vitamin_b6||
티아민에이치씨엘|ETC|vitamin_b1||
사이아노코발아민|ETC|vitamin_b12||
폴릭애씨드|ETC|folic_acid||
카르니틴|AA|carnitine||
타우린|AA|taurine||
알지닌|AA|arginine||pH 조절 겸
알라닌|AA|amino_acid||
트레오닌|AA|amino_acid||
세린|AA|amino_acid||
히스티딘|AA|amino_acid||
히스티딘에이치씨엘|AA|amino_acid||
페닐알라닌|AA|amino_acid||
아스파틱애씨드|AA|amino_acid||
발린|AA|amino_acid||
아이소류신|AA|amino_acid||
메티오닌|AA|amino_acid||
프롤린|AA|amino_acid||
글루타믹애씨드|AA|amino_acid||
라이신|AA|amino_acid||
라이신에이치씨엘|AA|amino_acid||
타이로신|AA|amino_acid||
류신|AA|amino_acid||
시스테인|AA|amino_acid||
시스틴|AA|amino_acid||
글라이신|AA|amino_acid||
트립토판|AA|amino_acid||
아스파라진|AA|amino_acid||
글루타민|AA|amino_acid||
오르니틴|AA|amino_acid||
시트룰린|AA|amino_acid||
하이드롤라이즈드콜라겐|AA|hydrolyzed_protein||
하이드롤라이즈드밀단백질|AA|hydrolyzed_protein||
하이드롤라이즈드케라틴|AA|hydrolyzed_protein||
하이드롤라이즈드콩단백질|AA|hydrolyzed_protein||
하이드롤라이즈드쌀단백질|AA|hydrolyzed_protein||
하이드롤라이즈드옥수수단백질|AA|hydrolyzed_protein||
하이드롤라이즈드실크|AA|hydrolyzed_protein||
하이드롤라이즈드익스텐신|AA|hydrolyzed_protein||
하이드롤라이즈드꿀단백질|AA|hydrolyzed_protein||
하이드롤라이즈드태반단백질|AA|hydrolyzed_protein||
하이드롤라이즈드로얄젤리단백질|AA|hydrolyzed_protein||
하이드롤라이즈드아마란스단백질|AA|hydrolyzed_protein||
하이드롤라이즈드효모단백질|AA|hydrolyzed_protein||
하이드롤라이즈드아보카도단백질|AA|hydrolyzed_protein||
하이드롤라이즈드유청단백질|AA|hydrolyzed_protein||
하이드롤라이즈드엘라스틴|AA|hydrolyzed_protein||
하이드롤라이즈드식물성단백질|AA|hydrolyzed_protein||
우유단백질추출물|AA|milk_protein||
밀글루텐|AA|hydrolyzed_protein||
젤라틴|AA|gelatin||
하이드롤라이즈드금사연둥지추출물|PLT|birds_nest||제비집 추출물(동물 유래)
생강추출물|HL|ginger|탈모|탈모 샴푸 단골 마케팅(근거 약함)
마시멜로뿌리추출물|SOO|althaea|진정|
별꽃추출물|SOO|stellaria|진정;쿨링·가려움|가려움 완화 민간 소재
관동화잎추출물|PLT|coltsfoot|비듬|머위류(콜츠푸트) 비듬 마케팅
편백잎추출물|PLT|hinoki||피톤치드·냄새 마케팅
효모추출물|ETC|yeast||
비피다발효용해물|ETC|ferment|보습·장벽|발효물(마이크로바이옴 마케팅)
비피다발효여과물|ETC|ferment|보습·장벽|발효물
락토바실러스발효용해물|ETC|ferment|보습·장벽|발효물
락토바실러스발효물|ETC|ferment|보습·장벽|발효물
락토바실러스/아세로라체리발효물|ETC|ferment||발효물
락토바실러스/석류발효추출물|ETC|ferment||발효물
락토바실러스/콩발효추출물|ETC|ferment||발효물
락토코쿠스발효용해물|ETC|ferment|보습·장벽|발효물
락토코쿠스발효물|ETC|ferment||발효물
류코노스톡/무발효여과물|ETC|ferment||발효물(보존 보조로도 쓰임)
스트렙토코쿠스 테르모필루스발효물|ETC|ferment||발효물
바실러스/소이빈발효추출물|ETC|ferment||발효물
아스퍼질러스발효물|ETC|ferment||발효물
클로렐라발효물|ETC|ferment||발효물
카페익애씨드|ETC|polyphenol||산화방지
탄닉애씨드|ETC|polyphenol|기름기|수렴
갈릭애씨드|ETC|polyphenol||산화방지
'''

# 오일·버터(식물성 유연제) — 별도 목록이 없으면 '…오일' 접미사로 EMO
# 비누풀·무환자 등 사포닌 식물
SAPONIN = {'비누풀잎추출물', '무환자추출물', '트리리프솝베리열매추출물', '퀼라자껍질추출물', '시카카이열매추출물'}

FUNC_NOTE = {
    '아미노산·단백질(모발용)': '',
}


def load_table():
    t = {}
    for line in TABLE.strip().splitlines():
        parts = line.split('|')
        assert len(parts) == 5, line
        name, cls, grp, concern, note = parts
        assert cls in CLASS, line
        assert name not in t, name
        t[name] = (CLASS[cls], grp, concern, note)
    return t


TBL = load_table()


def classify(can: str):
    """canonical → (function_class, group_key, candidate_concern, note)"""
    if can in TBL:
        return TBL[can]
    if can in SAPONIN:
        return (CLASS['PLT'], 'saponin_plant', '', '천연 사포닌, 세정 보조 마케팅')
    if re.search(r'(오일|버터)$', can):
        return (CLASS['EMO'], '', '', '식물성 오일')
    if re.search(r'(추출물|수|수액|여과물|발효물)(\(.*\))?$', can):
        return (CLASS['PLT'], '', '', '')
    return (CLASS['UNK'], '', '', '규칙 없음')
