<img src="docs/images/banner.ko.png" alt="두피로그. 내 두피를 알아가는 기록" width="100%">

# 두피로그

[English](README.md)

샴푸를 바꾸면 내 두피에 맞는지 몇 주는 써 봐야 안다. 그런데 정수리는 거울로 잘 보이지 않고, 한 달 전 상태는 기억나지 않는다.

두피로그는 USB 현미경을 폰에 꽂아 두피를 찍고, 지난번 사진과 비교해 무엇이 달라졌는지 알려주는 안드로이드 앱이다. 사진은 서버가 아니라 폰 안에서 AI가 분석한다.

2026년 캡스톤 디자인(SWE3028) 8팀이 만들었다.

## 화면

<table>
  <tr>
    <td width="25%"><img src="docs/images/receipt.gif" alt="찍은 사진을 넣으면 영수증이 나오고 증상별로 지난번과 비교하는 화면"></td>
    <td width="25%"><img src="docs/images/home.png" alt="홈 화면. 두피 유형, 눈에 띄는 증상, 쓰는 샴푸"></td>
    <td width="25%"><img src="docs/images/spots.png" alt="다섯 자리를 찍은 결과를 머리 그림에 표시한 화면"></td>
    <td width="25%"><img src="docs/images/tracking.png" alt="샴푸를 바꾼 뒤 22일 동안의 변화 화면"></td>
  </tr>
  <tr>
    <td valign="top">찍으면 영수증이 나온다. 여섯 증상을 하나씩 지난번과 비교한다.</td>
    <td valign="top">지금 두피 유형과 가장 눈에 띄는 증상, 쓰고 있는 샴푸.</td>
    <td valign="top">정수리부터 뒤통수까지 다섯 자리를 찍으면 자리마다 점수가 나온다.</td>
    <td valign="top">샴푸를 바꾼 날부터 증상이 어떻게 움직였는지 본다.</td>
  </tr>
</table>

화면 속 기록은 예시다. 검은 캐릭터는 두플갱어로, 내 두피 상태에 따라 머리카락 색과 모양이 달라진다.

## 분석은 어떻게 하나

<img src="docs/images/architecture.ko.png" alt="USB 현미경, 폰 안의 앱, Supabase로 이어지는 구조" width="820">

1. 모델이 두피 사진인지 먼저 확인한다. 아니면 다시 찍자고 권한다. 초점이 크게 나간 사진도 여기서 걸린다.
2. 모델이 기름기, 붉은기, 각질, 비듬, 뾰루지, 탈모를 각각 4단계로 본다. PVT-v2-b0를 학습해 TFLite로 바꿨고 파일은 6.9MB다. 테스트셋에서 여섯 증상 평균 QWK는 0.704다.
3. 단계별 확률을 40~100점으로 바꾼다. 높을수록 좋다.
4. 지난 기록과 비교한다. 정도 차이가 0.3(약 6점)을 넘지 않으면 "비슷해요"라고 말한다. 같은 자리를 다시 찍어도 값이 조금씩 흔들리기 때문이다. 0.3은 임시로 정한 값이다.

계산식과 반올림, 기준값은 [화면 수치 계산](docs/screen-metrics.md)에 있다. 앱과 서버가 같은 [테스트 케이스](shared/test-cases)를 통과해야 한다.

앱은 React Native와 Expo로 만들었다. 다만 폰이 USB 현미경을 일반 카메라로 잡지 못해서, 그 부분은 공개 라이브러리 UVCAndroid를 써서 Kotlin [모듈](app/modules/usb-camera)로 따로 만들었다. 로그인, 기록, 사진은 Supabase에 둔다.

## 만들면서 바꾼 것

**분석을 서버에서 폰으로 옮겼다.** 처음에는 모델 서버가 사진을 분석하는 구조였다. 그러면 시연하는 날 서버나 와이파이 하나만 안 돼도 멈추고, 서버를 계속 켜 둘 곳도 없었다. ([ADR 0008](docs/adr/0008-on-device-analysis.md))

**자동 촬영을 뺐다.** 초점이 맞으면 저절로 찍히게 했더니, 실제 현미경으로는 자리를 잡기도 전에 찍혔다. 지금은 실시간 화면을 보면서 셔터를 직접 누른다.

**샴푸를 바꿀 때 찍던 기준 사진을 없앴다.** 시작하는 날 같은 자리를 두 번 찍게 했는데, 다섯 자리를 찍게 되면서 한 번에 열 장이 됐다. 지금은 바꾸기 전 일주일 안의 기록을 기준으로 쓴다. ([ADR 0011](docs/adr/0011-one-capture-experiment-as-period.md))

**개발할 때는 되던 분석이 APK에서는 매번 실패했다.** TFLite 라이브러리가 모델을 인터넷 주소 형식으로만 읽는데, APK 안의 파일에는 그런 주소가 없었다. 모델을 캐시에 먼저 꺼내고 `file://` 주소로 넘겨 해결했다.

나머지 결정은 [결정 기록](docs/adr), 날짜별 변경은 [CHANGELOG](CHANGELOG.md)에 남겼다.

## 실행하기

Node.js 24가 필요하다. `.env` 없이도 팀 Supabase에 연결된다.

```bash
cd app
npm install
npx expo start
```

Expo Go로 QR을 찍으면 화면이 열린다. Expo Go에서는 현미경과 실제 모델이 돌지 않아서 분석 결과는 흉내 낸 값이다. 실제로 분석하려면 APK를 만들어 안드로이드 폰에 설치한다.

```bash
npx eas-cli@latest build -p android --profile preview
```

EAS 빌드는 Expo 프로젝트에 초대된 계정으로 로그인해야 한다. Supabase를 새로 만드는 방법은 [설정 방법](docs/setup.md), 폰이 연결되지 않을 때는 [개발 서버 안내](docs/local-dev.md)를 본다.

테스트는 앱과 서버를 따로 돌린다.

```bash
cd app && npm test
```

```bash
cd server
py -m venv .venv
.venv/Scripts/python -m pip install -r requirements.txt
.venv/Scripts/python -m pytest
```

## 폴더

| 폴더 | 내용 |
| --- | --- |
| [app](app) | 앱. 화면은 `src/app`, 계산 규칙은 `src/domain`, 폰 안 분석은 `src/analysis` |
| [supabase](supabase) | 표와 권한 SQL, 리포트 공유 함수 |
| [server](server) | 예비 모델 서버(FastAPI). 평소에는 쓰지 않는다 |
| [shared](shared) | 앱과 서버가 같이 쓰는 API 명세와 테스트 케이스 |
| [tools](tools) | 모델 변환, 제품 성분 수집, 그림 작업 스크립트 |
| [docs](docs) | 문서. 무엇부터 읽을지는 [문서 안내](docs/README.ko.md) |

기본 브랜치는 `ui`다. 각자 브랜치에서 작업하고 확인한 뒤 합친다.

## 팀

| 이름 | 맡은 일 |
| --- | --- |
| [조은수](https://github.com/eunsucho) | 기획, 디자인, 앱, 데이터 |
| [오근완](https://github.com/skhdsmr) | AI 모델 |
| [임경택](https://github.com/KTaek) | AI 모델 |

---

본 서비스에서 제공하는 정보는 일반적인 건강 정보이며, 의학적 진단이나 치료를 대체할 수 없습니다.
