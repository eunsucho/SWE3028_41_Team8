# 텍스트 전성분이 있는 공식몰 페이지: u(캐시 URL 정규식), start/end(전성분 구간 정규식, 사람이 확인함)
CUR = dict(start=r"\[전성분\]\s*", end=r"\s*\[사용기한/제조번호\]")
NESH = dict(start=r"\n\s*전성분\s*\n\s*", end=r"\s*\n")
SID = dict(start=r"\n\s*전성분\s*\n\s*", end=r"\s*\n\s*[Ii]ngredients")
ARO = dict(start=r"제조국 한국 \n 전성분 ", end=r"\s*\n")
BEY = dict(start=r"주요성분 \|\s*", end=r"\s*\|?\s*\n\s*기능성 여부")
WEL = dict(start=r"\n\s*전성분\s*\n\s*", end=r"\s*\|\s*\n")
F = "functional_cosmetic"
HL = "탈모 증상 완화"
CUR_N = "공식몰 상품 상세 하단 상품정보 텍스트 '[전성분]' 칸. "
NESH_N = "공식몰 상품 상세 텍스트 '전성분' 칸. "
SID_N = "공식몰(시드물, makeshop) 상세 텍스트 '전성분' 블록(바로 뒤 영문 Ingredients는 뺌). "
ARO_N = "상품정보고시 '전성분' 칸. 끝의 '*리모넨 … *에센셜오일에서 자연적으로 발견되는 성분' 같은 각주 표기도 칸 원문 그대로 둠(쪼갤 때 주의). "
BEY_N = "상품정보고시 칸 이름이 '주요성분'(전성분 칸 없음). 목록이 길어 전성분으로 보이나 용기 대조 필요. "
WEL_N = "웰코스 공식몰(welcosmall.com) 상품정보고시 '전성분' 칸. "

PICKS = [
    # ── 커리쉴 (curlyshyll.kr, cafe24)
    dict(u=r"curlyshyll\.kr/product/.*/179/$", **CUR, brand="커리쉴", name="딥 모이스처 샴푸", volume="1.6L", notes=CUR_N),
    dict(u=r"curlyshyll\.kr/product/.*/182/$", **CUR, brand="커리쉴", name="쿨 허브 샴푸", volume="1.6L", notes=CUR_N),
    dict(u=r"curlyshyll\.kr/product/.*/184/$", **CUR, brand="커리쉴", name="리바이탈라이징 샴푸", volume="500ml", pc=F, ft=HL,
         notes=CUR_N + "상세 텍스트 '[기능성 화장품] … [효능·효과] 탈모 증상의 완화에 도움을 준다'"),
    dict(u=r"curlyshyll\.kr/product/.*/191/$", **CUR, brand="커리쉴", name="리프레싱 스케일러", volume="120g", notes=CUR_N),
    dict(u=r"curlyshyll\.kr/product/.*/194/$", **CUR, brand="커리쉴", name="루트 레미디 스칼프 토닉", volume="100ml", pc=F, ft=HL,
         notes=CUR_N + "'[기능성 화장품] [효능·효과] 탈모 증상의 완화에 도움을 준다'"),
    dict(u=r"curlyshyll\.kr/product/.*/197/$", **CUR, brand="커리쉴", name="루트 레미디 스칼프 샴푸 (중건성)", volume="360ml", pc=F, ft=HL,
         notes=CUR_N + "'[기능성 화장품] [효능·효과] 탈모 증상의 완화에 도움을 준다'"),
    dict(u=r"curlyshyll\.kr/product/.*/204/$", **CUR, brand="커리쉴", name="에프터 살롱 케어 샴푸 (극손상)", volume="500ml", notes=CUR_N + "페이지 용량 표기 '500ml / 360ml'"),
    dict(u=r"curlyshyll\.kr/product/.*/211/$", **CUR, brand="커리쉴", name="뉴트리션 서포트 샴푸", volume="330ml", notes=CUR_N),
    dict(u=r"curlyshyll\.kr/product/.*/271/$", **CUR, brand="커리쉴", name="리바이탈라이징 앰플", volume="50ml", pc=F, ft=HL,
         notes=CUR_N + "두피 앰플. '[기능성 화장품] [효능·효과] 탈모 증상의 완화에 도움을 준다'"),
    # ── 네쉬 (nesh.co.kr, cafe24)
    dict(u=r"nesh\.co\.kr/product/.*/28/$", **NESH, brand="네쉬", name="소이바이옴 스칼프 밸런싱 샴푸", volume="480ml", pc=F, ft=HL,
         notes=NESH_N + "기능성은 상품요약정보 '민감성 두피를 위한 탈모기능성 샴푸'로 봄"),
    dict(u=r"nesh\.co\.kr/product/.*/43/$", **NESH, brand="네쉬", name="석류바이옴 스칼프 부스팅 샴푸", volume="480ml", pc=F, ft=HL,
         notes=NESH_N + "원문이 쉼표 뒤 공백 없이 붙어 있음. 기능성은 상품요약정보 '탈모기능성 샴푸'로 봄"),
    dict(u=r"nesh\.co\.kr/product/.*/50/$", **NESH, brand="네쉬", name="민트바이옴 스칼프 딥클렌징 샴푸", volume="250ml", pc=F, ft=HL,
         notes=NESH_N + "기능성은 상품요약정보 '지성두피용 탈모기능성 샴푸'로 봄"),
    dict(u=r"nesh\.co\.kr/product/.*/52/$", **NESH, brand="네쉬", name="민트바이옴 스칼프 퓨리파잉 스크럽", volume="180ml", notes=NESH_N + "두피 스크럽"),
    # ── 시드물 (sidmool.com)
    dict(u=r"branduid=77031$", **SID, brand="시드물", name="티트리 비오틴 샴푸", volume="400g", notes=SID_N),
    dict(u=r"branduid=77227$", **SID, brand="시드물", name="갈라톡사이드 탈모 샴푸 (무향)", volume="400ml", notes=SID_N + "제품명에 '탈모'가 있으나 페이지에서 기능성 심사 표기를 찾지 못해 cosmetic으로 둠"),
    dict(u=r"branduid=77279$", **SID, brand="시드물", name="갈라톡사이드 탈모 샴푸 플로럴 (알러지프리향)", volume="400ml", notes=SID_N + "무향 제품과 끝에 '향료'만 다름. 기능성 표기 찾지 못함"),
    dict(u=r"branduid=76903$", **SID, brand="시드물", name="퓨어스테 에코 수딩 샴푸", volume="400g", notes=SID_N),
    dict(u=r"branduid=77186$", **SID, brand="시드물", name="천토수 쿨링 샴푸", volume="400g", notes=SID_N),
    dict(u=r"branduid=77262$", **SID, brand="시드물", name="스칼프 힐스 판테놀 샴푸바", volume="100g", notes=SID_N + "고체 샴푸바"),
    dict(u=r"branduid=84$", **SID, brand="시드물", name="알로에 허브 샴푸2", volume="400ml", notes=SID_N),
    dict(u=r"branduid=77110$", **SID, brand="시드물", name="알로에 허브샴푸 (오리지널)", volume="500ml", notes=SID_N),
    dict(u=r"branduid=77432$", **SID, brand="시드물", name="카퍼트리 두피 앰플", volume="100ml", notes=SID_N + "두피 앰플"),
    dict(u=r"branduid=77152$", **SID, brand="시드물", name="닥터트럽 판테놀 샴푸", volume="200ml", notes=SID_N + "원문 '소듐클로라이드 소듐메틸올레오일타우레이트' 사이 쉼표 없음(줄바꿈 자리). 그대로 둠"),
    dict(u=r"branduid=77021$", **SID, brand="시드물", name="닥터트럽 스칼프 토닉", volume="100ml", pc=F, ft=HL,
         notes=SID_N + "기능성은 상세 '탈모 증상 완화에 도움' 문구로 봄(심사 번호 미확인)"),
    dict(u=r"branduid=243$", **SID, brand="시드물", name="검정 모발도원 샴푸", volume="300g", pc=F, ft=HL,
         notes=SID_N + "상세 '- 기능성 화장품/ 탈모 증상 완화에 도움'. 원문에 '청피엑스산'(영문란도 한글 그대로) 있음"),
    dict(u=r"branduid=76950$", **SID, brand="시드물", name="홍삼 모발도원 샴푸", volume="400g", pc=F, ft=HL,
         notes=SID_N + "상세 '탈모 증상의 완화 & 비듬에 도움' 문구로 기능성 봄(심사 번호 미확인)"),
    # ── 아로마티카 (aromatica.co, cafe24) — 로즈마리 스칼프 스케일링 샴푸는 기존 84개와 겹쳐 뺌
    dict(u=r"aromatica\.co/product/.*/1397/$", **ARO, brand="아로마티카", name="티트리 퓨리파잉 샴푸", volume="400ml", pc=F, ft="탈모 증상 완화 기능성 화장품", notes=ARO_N + "고시표 심사 필 유무 '탈모 증상 완화 기능성 화장품'"),
    dict(u=r"aromatica\.co/product/.*/1399/$", **ARO, brand="아로마티카", name="티트리 퓨리파잉 토닉", volume="100ml", pc=F, ft="탈모기능성", notes=ARO_N + "고시표 '탈모기능성'. 원문 '덱스 판테놀' 띄어쓰기 그대로"),
    dict(u=r"aromatica\.co/product/.*/1404/$", **ARO, brand="아로마티카", name="퀴노아 프로틴 샴푸", volume="400ml", pc=F, ft="탈모증상완화",
         notes=ARO_N + "페이지에 고시표가 두 개 있음. 첫 번째(400ml, 심사 필 '탈모증상완화')를 씀. 두 번째 표(퀴노아씨추출물 45.5%로 시작, '해당없음')는 다른 품목(구성품)으로 보여 쓰지 않음"),
    dict(u=r"aromatica\.co/product/.*/1412/$", **ARO, brand="아로마티카", name="로즈마리 스칼프 스크럽", volume="165g", pc=F, ft="탈모 증상 완화 기능성 화장품", notes=ARO_N + "두피 스크럽"),
    dict(u=r"aromatica\.co/product/.*/2026/$", **ARO, brand="아로마티카", name="로즈마리 솔트 스크럽 샴푸", volume="300g", pc=F, ft="탈모 증상 완화 기능성 화장품", notes=ARO_N),
    dict(u=r"aromatica\.co/product/.*/2401/$", **ARO, brand="아로마티카", name="유칼립투스 탈모케어 샴푸", volume="1L", notes=ARO_N + "고시표 심사 필 유무 '해당 없음'(이름에 '탈모케어'). 상세에 '일부가 리뉴얼 되었습니다' 안내"),
    dict(u=r"aromatica\.co/product/.*/2402/$", **ARO, brand="아로마티카", name="레몬그라스 탈모케어 샴푸", volume="1000ml", notes=ARO_N + "고시표 심사 필 유무 '해당 없음'. 상세에 '일부가 리뉴얼 되었습니다' 안내"),
    dict(u=r"aromatica\.co/product/.*/2405/$", **ARO, brand="아로마티카", name="로즈마리 루트 볼류마이징 스칼프 앰플", volume="20ml", pc=F, ft="탈모 증상 완화 기능성 화장품", notes=ARO_N),
    # ── 비욘드 (beyond.co.kr, cafe24) — 힐링포스 세럼은 기존 84개
    dict(u=r"beyond\.co\.kr/product/.*/1273/$", **BEY, brand="비욘드", name="프로페셔널 디펜스 샴푸", volume="500ml", pc=F, ft=HL, notes=BEY_N + "고시표 기능성 여부 '탈모 증상 완화'"),
    dict(u=r"beyond\.co\.kr/product/.*/1350/$", **BEY, brand="비욘드", name="힐링포스 스캘프 클리닉 샴푸", volume="500ml", pc=F, ft="탈모 증상 완화 기능성", notes=BEY_N),
    dict(u=r"beyond\.co\.kr/product/.*/1642/$", **BEY, brand="비욘드", name="아르간 테라피 리페어링 샴푸", volume="500ml", notes=BEY_N + "기능성 여부 '해당사항없음'"),
    dict(u=r"beyond\.co\.kr/product/.*/1866/$", **BEY, brand="비욘드", name="엔젤키즈 샴푸", volume="700ml", notes=BEY_N + "어린이 샴푸"),
    dict(u=r"beyond\.co\.kr/product/.*/2004/$", **BEY, brand="비욘드", name="롱웨어 퍼퓸드 샴푸 파우더리 머스크", volume="950ml", notes=BEY_N),
    # ── 웰코스 브랜드 (welcosmall.com, 자체몰)
    dict(u=r"pno=ACC3E0404646C57502B480DC052C4FE1", **WEL, brand="과일나라", name="더스트 제로 스칼프 스케일링 샴푸", volume="500ml", notes=WEL_N + "기능성유무 '해당없음'"),
    dict(u=r"pno=019D385EB67632A7E958E23F24BD07D7", **WEL, brand="어라운드미", name="스칼프 너리싱 샴푸", volume="230ml", notes=WEL_N),
    dict(u=r"pno=B3967A0E938DC2A6340E258630FEBD5A", **WEL, brand="컨퓸", name="토탈헤어 쿨 샴푸", volume="", notes=WEL_N + "용량 표기 없음"),
    dict(u=r"pno=9C82C7143C102B71C593D98D96093FDE", **WEL, brand="포레스트스토리", name="B7 안티 헤어로스 쿨 샴푸", volume="1000ml", notes=WEL_N + "상품 문구 '#탈모 증상 완화'지만 고시표 기능성유무 '해당없음' → cosmetic"),
    dict(u=r"pno=02A32AD2669E6FE298E607FE7CC0E1A0", **WEL, brand="포레스트스토리", name="B7 안티그레이 블랙 샴푸", volume="500ml", pc=F, ft="", notes=WEL_N + "고시표 기능성유무 '유'(종류 표기 없음, 상품 문구 '#새치케어 #탈모관리샴푸')"),
    dict(u=r"pno=E2230B853516E7B05D79744FBD4C9C13", **WEL, brand="컨퓸", name="블랙로즈 피피티 샴푸", volume="750ml", notes=WEL_N),
    dict(u=r"pno=6BC24FC1AB650B25B4114E93A98F1EBA", **WEL, brand="포레스트스토리", name="B7 안티 헤어로스 샴푸", volume="1000ml",
         notes=WEL_N + "'샴푸&헤어팩 1000ml' 세트 페이지의 전성분(목록 하나, 세정 성분으로 보아 샴푸). 상품 문구 '탈모 증상 완화 기능성'이지만 고시표 '해당없음' → cosmetic"),
    dict(u=r"pno=50C3D7614917B24303EE6A220679DAB3", start=r"\[컨퓸 아르간 헤어 샴푸\]\s*", end=r"\s*\n\s*\[컨퓸 아르간 헤어 컨디셔너\]",
         brand="컨퓸", name="아르간 헤어 샴푸", volume="750ml", notes=WEL_N + "샴푸&컨디셔너 세트 페이지에서 '[컨퓸 아르간 헤어 샴푸]' 부분만"),
    dict(u=r"pno=E94550C93CD70FE748E6982B3439AD3B", start=r"\[포레스트스토리 아르간 씨피티 헤어 샴푸\]\s*", end=r"\s*\n\s*\[포레스트스토리 아르간 씨피티 헤어 헤어팩\]",
         brand="포레스트스토리", name="아르간 씨피티 헤어 샴푸", volume="1000ml", notes=WEL_N + "샴푸&헤어팩 세트 페이지에서 샴푸 부분만"),
]
