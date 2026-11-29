# 결정 기록 (ADR)

"왜 이렇게 만들었지?"에 답하는 기록. 결정을 바꾸면 기존 파일을 지우지 말고 상태를 `대체됨`으로 바꾸고 새 번호를 쓴다.

| 번호 | 결정 | 상태 |
| --- | --- | --- |
| [0001](0001-react-native-expo.md) | 앱은 React Native + Expo | 채택 |
| [0002](0002-supabase-backend.md) | 백엔드는 Supabase (Firebase 대신) | 채택 |
| [0003](0003-async-analysis-server-writes.md) | 분석은 비동기, 결과는 서버만 쓴다 | 일부 대체(0008) |
| [0004](0004-camera-expo-camera-first.md) | 카메라는 expo-camera로 시작, 필요하면 VisionCamera | 채택 |
| [0005](0005-demo-backend-mock-analyzer.md) | 데모 백엔드 + 가짜 분석기로 먼저 만든다 | 데모 백엔드 폐기 (11-17) |
| [0006](0006-shared-judge-cases.md) | 판정 규칙은 공유 테스트 케이스로 고정 | 채택 |
| [0007](0007-experiment-comparison.md) | 실험 결과 = 기준 2장 평균 vs 최근 같은 조건 2번 평균 | 일부 대체(0011): 기준 사진 2장 → 기준 기록 1개 |
| [0008](0008-on-device-analysis.md) | AI 분석은 폰 안에서, 서버 분석은 예비 | 채택 |
| [0009](0009-presence-by-expected-value.md) | 증상 '있음'은 기대값 0.5 이상 (grade 대신) | 채택 |
| 0010 | 한 번 촬영에 3장, 항목마다 중앙값 | 보류. 초기엔 부위별 1장. 코드·기록은 브랜치 `feature/three-shot-median` |
| [0011](0011-one-capture-experiment-as-period.md) | 촬영은 하나, 해보기는 기간 표시 (기준 사진 모드 없앰) | 채택 |
| [0012](0012-tabs-home-record.md) | 탭은 홈 · 기록 · [찍기] · 성분 · 마이, 해보기 탭 없앰 | 채택 |
| [0013](0013-first-trial-flow.md) | 첫 체험 v3: 첫 촬영 → 유형 공개 → 그 유형의 고민 → 지금 샴푸 → 고민 기준 궁합 → 해보기 | 채택 (11/29 개정) |
| [0015](0015-home-detail-tab.md) | 홈 = 지금 상태 + 월별 변화, 기록 탭 → 상세 탭 (자리별) | 채택 |
