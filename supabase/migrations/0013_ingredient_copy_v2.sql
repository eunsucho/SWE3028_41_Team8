-- 성분 사전 문구 2차 (11/29 사용자 검수 반영): 하는 일을 2~3문장으로 늘리고, 위약 등 낯선 말을 풀어 씀.
-- 앱 예비본(app/src/data/ingredients.ts)과 같은 값. 0008 시드도 같은 값으로 다시 만들었다.

update public.ingredients set what = '비듬을 만드는 곰팡이(말라세지아)가 덜 자라게 해요. 비듬 샴푸에 자주 들어가는 성분이고, 거품을 두피에 잠시 두었다가 헹구라고 안내하는 제품이 많아요. 비듬과 가려움이 함께 있는 두피에 맞아요.', evidence = '비듬이 있는 사람들에게 피록톤올아민 샴푸와 징크피리치온 샴푸를 나눠 쓰게 한 시험에서 두 샴푸 모두 비듬이 비슷하게 줄었어요. 비듬과 함께 가려움도 줄었다는 연구가 있어요.' where key = 'piroctone';
update public.ingredients set what = '비듬을 만드는 곰팡이(말라세지아)가 덜 자라게 해요. 피록톤올아민, 징크피리치온과 함께 비듬 샴푸에 많이 쓰이는 성분이에요. 비듬과 가려움이 있는 두피에 맞아요.', evidence = '클림바졸이 든 샴푸를 징크피리치온 샴푸와 견주어 본 시험이 있어요. 비듬이 있는 사람이 썼을 때 비듬과 가려움이 함께 줄었다는 연구가 있어요.' where key = 'climbazole';
update public.ingredients set what = '비듬을 만드는 곰팡이(말라세지아)가 덜 자라게 해요. 헹군 뒤에도 두피 표면에 아주 얇게 남아서 작용해요. 오래전부터 비듬 샴푸에 쓰여 온 대표 성분이에요.', evidence = '다른 비듬 샴푸를 시험할 때 견주는 기준으로 쓰일 만큼 많이 연구된 성분이에요. 이 샴푸를 3주 쓴 뒤 두피의 가려움과 가려움을 일으키는 물질(히스타민)이 함께 줄었다는 연구가 있어요.' where key = 'zpt';
update public.ingredients set what = '두피에 붙은 각질을 부드럽게 풀어서 떨어지게 해요. 각질이 하얗게 일어나거나 기름기와 각질이 뭉친 두피에 맞아요. 샴푸에는 적은 양이 들어가고, 바로 헹궈 내요.' where key = 'salicylic';
update public.ingredients set evidence = '세정 성분으로 자극한 피부에 판테놀 크림을 바르니 보호막이 더 빨리 돌아왔다는 연구가 존재해요 (두피만 대상으로 한 연구는 아니에요)' where key = 'panthenol';
update public.ingredients set what = '피지가 지나치게 나오는 것을 줄이는 데 도움을 줘요. 비타민 B3의 한 형태로, 얼굴 화장품에도 널리 쓰여요. 기름기가 많은 두피에 맞아요.', evidence = '2% 나이아신아마이드를 얼굴에 4주 발랐더니 피지가 줄었다는 연구가 존재해요 (두피를 대상으로 한 연구는 아니에요)' where key = 'niacinamide';
update public.ingredients set what = '티트리 나무 잎에서 얻은 오일로, 비듬을 만드는 곰팡이가 덜 자라게 해요. 비듬이나 뾰루지가 신경 쓰이는 두피에 쓰여요. 샴푸에는 보통 적은 양이 들어가요.', evidence = '연구에 따르면 비듬이 있는 사람을 두 무리로 나눠 한쪽은 5% 티트리 샴푸를, 다른 쪽은 티트리만 뺀 같은 샴푸(위약)를 4주 쓰게 했어요. 티트리 샴푸 쪽은 비듬 점수가 41% 줄었고, 티트리를 뺀 샴푸 쪽은 11% 줄었어요. 시판 샴푸는 농도가 이보다 낮을 수 있어요.' where key = 'teatree';
update public.ingredients set evidence = '남성형 탈모에 카페인을 바른 연구를 모아 봤더니, 실험실에서 모낭을 키워 본 연구가 많고 사람을 대상으로 제대로 비교한 시험은 적고 규모도 작았어요. 그래서 실제로 머리카락이 덜 빠지는지는 아직 판단하기 어려워요.' where key = 'caffeine';
update public.ingredients set what = '머리카락과 손톱을 만드는 데 필요한 비타민(비타민 B7)이에요. 몸에 부족하면 머리카락이 가늘어지거나 빠질 수 있어요. 샴푸에는 탈모 증상 완화 기능성 원료로 들어가요.' where key = 'biotin';
update public.ingredients set what = '박하에서 얻는 성분으로, 두피에 시원한 느낌을 줘요. 감은 뒤 상쾌한 느낌을 주려고 넣는 경우가 많아요. 탈모 증상 완화 기능성 원료(엘-멘톨)로도 쓰여요.', evidence = '팔 피부 실험 2개에서 가려움이 줄었다는 결과와 아니라는 결과 모두가 존재하며, 아직 두피 연구는 없어요.' where key = 'menthol';
update public.ingredients set what = '비듬을 만드는 곰팡이를 줄이는 약 성분이에요. 처방 없이 약국에서 살 수 있는 약 샴푸에 들어 있어요(예: 니조랄). 일반 비듬 샴푸로 나아지지 않을 때 약사와 상담해 볼 수 있어요.', evidence = '지루피부염(비듬이 심하고 붉어지는 두피 피부염) 시험 51개, 9,052명의 결과를 한데 모아 분석한 연구가 있어요. 2% 케토코나졸은 약 성분만 뺀 같은 제품(위약)보다 증상을 더 줄였어요. 여러 시험을 모은 결과라 근거가 튼튼한 편이에요.' where key = 'ketoconazole';
update public.ingredients set what = '머리카락이 자라는 기간을 늘리고 가늘어진 머리카락이 굵어지도록 돕는 바르는 약이에요. 처방 없이 약국에서 살 수 있어요. 효과를 보려면 몇 달 동안 꾸준히 발라야 해요.', evidence = '남성형 탈모와 여성형 탈모 진료지침에서 모두 권하는 바르는 약이에요. 여러 시험에서 약 성분을 뺀 같은 용액(위약)보다 머리카락이 더 늘었어요.' where key = 'minoxidil';
update public.ingredients set what = '거품이 잘 나고 기름을 잘 씻어 내는 강한 세정 성분이에요. 값이 싸서 많은 샴푸에 쓰여요. 두피가 예민하면 따갑거나 붉어질 수 있어요.', evidence = '사람 피부에 직접 붙여 비교한 시험에서 순한 세정 성분(SLES)보다 자극이 뚜렷하고 오래갔어요. 샴푸는 바로 헹궈 내서 피부에 닿는 시간이 짧아 자극이 덜할 수 있지만, 붉은기가 있거나 예민한 두피에는 자극이 될 수 있어요.' where key = 'sls';
update public.ingredients set evidence = '헹궈 내는 비누에 조금만 들어도 이 성분에 대한 알레르기가 있는 사람 대부분이 반응했어요. 2022년 유럽 피부 검사 환자의 2.9%가 반응했어요.' where key = 'mit';
update public.ingredients set what = '리모넨, 리날룰처럼 알레르기를 일으킬 수 있어서 일정량 넘게 들면 전성분에 이름을 따로 적어야 하는 향 성분이에요. 모두 25종이 정해져 있어요. 향 알레르기가 있었다면 전성분에서 이 이름들을 확인해 보세요.', evidence = '성분마다 알레르기를 일으키는 정도가 크게 달라요. 피부 검사 연구에서 하이드록시시트로넬알은 반응한 사람이 많은 편이었고, 리날룰과 리모넨은 적은 편이었어요. 이름이 적혀 있다고 모두 위험한 건 아니에요.' where key = 'allergen_fragrance';
update public.ingredients set what = '피부 속 보습 성분과 같은 물질이에요. 적게 들어가면 수분을 붙잡고, 많이 들어가면 각질을 부드럽게 해요. 각질이 일어나고 건조한 두피에 맞아요.', evidence = '두피 건선이 있는 사람이 우레아 5%와 살리실산이 함께 든 샴푸를 4주 쓴 시험에서, 이 성분들을 뺀 같은 샴푸(위약)를 쓴 사람보다 증상 점수가 더 줄었어요.' where key = 'urea';
update public.ingredients set what = '피부 각질 사이를 메우는 지질이에요. 벽돌 사이를 채우는 시멘트처럼 수분이 날아가지 않게 막아 줘요. 비듬이 있는 두피에서는 이 성분이 적다고 알려져 있어요.' where key = 'ceramide';
update public.ingredients set what = '히알루론산은 물을 많이 머금는 보습 성분이에요. 원래 피부 속에 있는 성분이고, 샴푸에는 감은 뒤 두피가 당기지 않게 하려고 넣어요. 전성분에는 소듐하이알루로네이트라고 적혀 있기도 해요.' where key = 'hyaluronic';
update public.ingredients set what = '병풀(시카)에서 얻은 성분이에요. 붉고 예민한 피부를 진정하려고 화장품에 많이 써요. 마데카소사이드, 아시아티코사이드 같은 성분도 병풀에서 나와요.' where key = 'centella';
update public.ingredients set what = '감초 뿌리에서 얻은 성분이에요. 붉고 예민한 피부를 가라앉히려고 화장품에 써요. 샴푸에는 보통 아주 적은 양이 들어가요.' where key = 'licorice';
update public.ingredients set evidence = '로즈마리 오일을 두피에 매일 6개월 바른 시험이 하나 있어요. 시험이 하나뿐이고 샴푸처럼 바로 헹궈 낼 때는 연구되지 않아서, 샴푸 속 로즈마리가 머리카락에 도움이 되는지는 아직 알 수 없어요.' where key = 'rosemary_oil';
update public.ingredients set what = '검정콩에서 얻은 추출물이에요. 국내 탈모 샴푸에 자주 들어가요. 다만 두피나 머리카락에 어떤 도움을 주는지는 아직 연구가 거의 없어요.' where key = 'black_bean';
update public.ingredients set what = '인삼 뿌리에서 얻은 추출물이에요. 탈모 샴푸에 자주 들어가지만, 두피에 바르거나 샴푸로 감았을 때의 효과는 아직 연구되지 않았어요.' where key = 'ginseng';
