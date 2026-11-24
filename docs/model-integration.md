# 모델 연결 가이드 (비전 AI 팀용)

> **2026-11-05 바뀜: 분석은 폰 안에서 한다** ([ADR 0008](adr/0008-on-device-analysis.md)). 비전 팀이 줄 것은 **모델 파일(ONNX 또는 TFLite) + 입력 전처리 정보**다. 앱 연결은 [8절](#8-폰에서-돌리기-기본)을 보면 된다. 아래 1~7절(서버)은 예비 경로이자, 파이썬으로 모델을 먼저 검증하는 곳으로 그대로 쓸 수 있다.

**요약: `ProbabilityModel`을 상속해서 `predict_probs` 함수 하나만 만들면 앱까지 연결된다.**
사진 다운로드, 품질 검사, 크롭, 결과 저장, 지난 기록과 비교, 앱 알림은 이미 돌아간다.

## 1. 모델이 받는 것과 내는 것

| | 내용 |
| --- | --- |
| 입력 | `PIL.Image` (RGB). 현미경 원형 시야 밖 검은 테두리를 잘라낸 **크롭 이미지**. 크기는 사진마다 다름 |
| 출력 (필수) | `{항목 키: [정상, 경미, 중등도, 중증] 확률}` — 6개 항목 모두, 각 4개, 합 1 |
| 출력 (선택) | `{항목 키: 0~1 2차원 배열}` 히트맵. 크기 자유(크롭 크기로 늘림). 가장 심한 항목 하나면 충분 |

항목 키 (영어 고정, 한글 이름은 앱이 관리):

| 키 | 항목 | 비고 |
| --- | --- | --- |
| `micro_keratin` | 미세각질 | |
| `excess_sebum` | 피지과다 | |
| `inter_follicular_erythema` | 모낭사이홍반 | |
| `follicular_pustule` | 모낭홍반·농포 | |
| `dandruff` | 비듬 | |
| `hair_loss` | 탈모 | 참고 지표. 좋아짐·나빠짐 비교에서 빠짐 (두피 타입 '탈모성'과 '양호' 계산에는 들어감) |

확률을 주면 앱(폰 분석)과 서버(예비)가 같은 식으로 계산하는 것: 기대값(Σ단계×확률), 판단 확신(1−평균 엔트로피), 두피 타입(AI Hub 가이드라인 8종, 규칙 `type-rules-v2-expected`), 8가지 타입별 정도, 지난 기록·실험 비교.
**식·반올림·기준값 전체는 [screen-metrics.md](screen-metrics.md)** 에 있다. 기대값이나 단계만 주면 안 되고 확률 4개를 줘야 한다(판단 확신 계산에 필요). grade(가장 높은 확률의 단계)는 기록용이고 화면 계산은 모두 기대값으로 한다.

## 2. 코드 예시

`server/vision/` 폴더에 파일을 만든다. [example.py](../server/vision/example.py)를 복사해서 시작하면 된다.

```python
# server/vision/scalpnet.py
import torch
from app.model_base import ProbabilityModel
from app.schemas import ITEM_KEYS

class ScalpNet(ProbabilityModel):
    model_version = "scalpnet-0.1"          # 결과마다 기록됨. 모델 바꾸면 올릴 것

    def __init__(self):                      # 서버 켤 때 한 번만 실행
        self.net = torch.jit.load("vision/weights/scalpnet.pt").eval()

    def predict_probs(self, crop):
        x = preprocess(crop)                 # 학습 때와 같은 전처리
        with torch.no_grad():
            logits = self.net(x)             # [6, 4]
        p = logits.softmax(-1)
        return {k: p[i].tolist() for i, k in enumerate(ITEM_KEYS)}

    def predict_heatmaps(self, crop, probs):  # 선택
        worst = max(probs, key=lambda k: probs[k][2] + probs[k][3])
        return {worst: grad_cam(self.net, crop, worst)}   # 0~1, 2차원
```

## 3. 서버 없이 사진 폴더로 먼저 돌려 보기

```bash
cd server
.venv/Scripts/python scripts/try_analyzer.py 사진폴더 --analyzer vision.scalpnet:ScalpNet --out 결과
```

콘솔에 사진별 6항목 등급과 두피 타입 표가 나오고, `결과/` 폴더에 JSON과 히트맵 겹친 미리보기가 저장된다.
확률 합이 1이 아니거나 항목이 빠지면 `ModelContractError`로 바로 알려준다.

## 4. 서버에 연결

`server/.env`에 한 줄:

```
ANALYZER=vision.scalpnet:ScalpNet
```

서버를 다시 켜면 `/healthz`의 `model_version`이 바뀐 것으로 확인할 수 있다.
필요한 라이브러리(torch 등)는 `server/requirements.txt`에 추가한다.

## 5. 지켜야 할 것

- **품질 기준**: 흐림·어두움·비네팅이 심한 사진은 모델에 들어가기 전에 `quality_low`로 걸러진다. 기준값은 [inference.py](../server/app/inference.py) 맨 위(`MIN_FOCUS` 등). 실제 현미경 사진으로 같이 조정해야 한다.
- **같은 사진 = 같은 결과**: 추론 시 dropout·랜덤 증강을 끈다(`eval()`). 반복 촬영 흔들림을 재야 "좋아짐/나빠짐" 기준(지금 0.3단계)을 정할 수 있다.
- **속도**: 앱은 60초 넘으면 실패로 본다. 사진 한 장 10초 안을 목표로.
- **결과 칸 바꾸기**: 항목 추가·이름 변경은 앱과 같이 바꿔야 한다. `server/app/schemas.py`를 고치면 `scripts/export_openapi.py` → 앱 `npm run gen:api` 순서로 반영.

## 6. 반복성 측정 (기준값 0.3 정하기)

실험 결과가 믿을 만한지는 **같은 자리를 다시 찍었을 때 결과가 얼마나 흔들리는지**에 달려 있다. 지금 0.3단계는 임시값이다.

1. 같은 사람·같은 자리를 연달아 5번 찍는다(렌즈를 뗐다 다시 대며). 이런 세트를 3~5명분 만든다.
2. 세트별 폴더에 넣고 실행:

```bash
.venv/Scripts/python scripts/repeatability.py 반복촬영폴더 --analyzer vision.scalpnet:ScalpNet
```

3. 출력된 **추천 기준값**(모든 세트·항목 흔들림의 95번째 백분위)을 세 곳에 같이 반영한다:
   `shared/test-cases/judge.json`의 threshold → 서버 `CHANGE_THRESHOLD`(`server/app/logic.py`) → 앱 `CHANGE_THRESHOLD`(`app/src/domain/judge.ts`). 앱의 다른 비교(리포트·실험)는 이 값을 가져다 쓴다. 세 값이 다르면 양쪽 테스트(`test_screen_metrics.py`, `screenMetrics.test.ts`)가 실패한다.
   주의: 앱 화면은 증상이 아니라 **타입별 정도**(지루성 = min(피지, 홍반) 등)를 비교하므로, 흔들림도 타입별 정도로 재는 게 맞다. 지금 스크립트는 증상 기대값 기준이다.

## 7. 배포

`server/Dockerfile`이 준비되어 있다. 가중치 파일은 `server/vision/weights/`에 두면 이미지에 같이 들어간다(용량이 크면 Git LFS나 다운로드 방식으로).

```bash
docker build -t dupilog-server server
docker run -p 8000:8000 --env-file server/.env dupilog-server
```

## 8. 폰에서 돌리기 (기본)

입력·출력 약속은 1절과 같다. 크롭·품질 검사·결과 계산·비교·저장은 앱(`app/src/analysis/`)이 이미 한다.

### 비전 팀이 넘겨줄 것
| | 예시 |
| --- | --- |
| 모델 파일 | `scalpnet.onnx` 또는 `scalpnet.tflite` (6개 항목 × 4단계 확률, softmax까지 포함 권장) |
| 입력 크기·순서 | 예: 224×224, RGB, NCHW(ONNX) / NHWC(TFLite). **학습 때 쓴 크기·비율 그대로** (앱은 렌즈 시야를 잘라서 넘김, [screen-metrics.md 2.9](screen-metrics.md#29-사진-상태판단-확신-문구)) |
| 정규화 | 예: ImageNet mean/std, 또는 0~1 |
| 출력 순서 | 출력 텐서의 어느 칸이 어느 항목인지 (`micro_keratin`…`hair_loss`) |
| 모델 버전 이름 | `scalpnet-0.1` (결과에 기록됨) |
| 검증용 사진 3장 + 파이썬 출력값 | 앱에서 같은 값이 나오는지 확인용. `py -m app.screen_metrics probs.json`으로 화면 값까지 미리 볼 수 있다 |

### 지금 연결된 모델: ordinal_hairmix (TFLite, 2026-11-20)

| | 내용 |
| --- | --- |
| 파일 (앱이 쓰는 것) | `app/assets/models/ordinal_hairmix_w8.tflite` (4MB, 가중치 int8 + DEQUANTIZE) → 실패하면 `ordinal_hairmix_fp32.tflite` (14MB). 메타는 `ordinal_hairmix.json`(버전 `…-e11-w8` / `…-e11-fp32`·입력·항목 순서·검증값). 둘 다 비전팀 int8dyn에서 만든 것이라 가중치 값이 같다 (2026-11-24, [tools/model-convert/README.md](../tools/model-convert/README.md)) |
| int8dyn을 안 쓰는 이유 | 폰(LiteRT 1.4.0)에서 실행 실패, PC에서도 XNNPACK 없이는 hybrid `FULLY_CONNECTED` 결과가 틀림 (합성 입력 단계 불일치 26/60). 형식이 바뀌어 넘어가면 `events`에 `model_fallback`이 남는다 |
| 모델 | timm `pvt_v2_b0` + Linear(256→24), 체크포인트 `ordinal_hairmix.pt` epoch 11 |
| 입력 | `[1, 480, 640, 3]` float32 RGB 0~255. ImageNet 정규화·softmax는 모델 안에 포함 |
| 자르기 | 렌즈 원 안에 들어가는 가장 큰 4:3 직사각형(대각선 = 지름×0.95) → 640×480. 렌즈 테두리가 없는 사진은 가운데 4:3 (`app/src/analysis/tfliteIO.ts`) |
| 출력 순서 | `micro_keratin, excess_sebum, inter_follicular_erythema, follicular_pustule, dandruff, hair_loss` (앱 화면 순서 `ITEM_ORDER`와 다르니 json 순서로 짝짓는다) |
| 변환 | PyTorch → TFLite 직접 (litert-torch, ONNX 안 거침). 방법: [tools/model-convert/README.md](../tools/model-convert/README.md) |
| 서버 (예비) | 같은 모델의 `.pt`를 그대로: `server/vision/ordinal_hairmix.py`, `ANALYZER=vision.ordinal_hairmix:OrdinalHairmix`. `pip install -r requirements-model.txt`, 가중치는 `server/vision/weights/ordinal_hairmix.pt`(Git 제외). 모델 구조·정규화는 변환 스크립트와 같은 파일(`ordinal_hairmix_net.py`), 자르기는 앱과 같은 케이스(`shared/test-cases/model_crop.json`) |
| 켜기 | `app/.env`에 `EXPO_PUBLIC_DEVICE_MODEL=tflite`. 비우면 가짜 모델(Expo Go 링크용). 개발용 빌드: `npx eas-cli@latest build --profile development --platform android` (이 프로필은 tflite가 켜져 있음) |

### 앱 쪽 연결 (앱 담당)
1. 런타임 설치: ONNX → `onnxruntime-react-native`, TFLite → `react-native-fast-tflite` (`npx expo install`).
2. `DeviceModel`을 구현한 클래스를 만든다:
   ```ts
   // app/src/analysis/onnxModel.ts (예시)
   export class OnnxScalpModel implements DeviceModel {
     readonly modelVersion = 'scalpnet-0.1';
     async predict({ uri, crop }: ModelInput) {
       // 1) uri 사진을 crop 영역으로 자르고 224×224로 줄임 (expo-image-manipulator)
       // 2) 픽셀 → Float32Array (정규화)
       // 3) session.run → 항목별 4개 확률
       return { micro_keratin: [..], /* …6개 */ };
     }
   }
   ```
3. 앱 시작 시 `setDeviceModel(new OnnxScalpModel())`.
4. 네이티브 모듈이라 Expo Go에서는 안 돈다 → 개발용 앱 빌드: `eas build --profile development --platform android`.

### 지켜야 할 것
- 출력은 1절과 같은 모양이어야 한다. 앱의 `validateProbs`가 항목 누락·합≠1을 거부한다(오류로 기록됨).
- 같은 사진이면 같은 결과(드롭아웃·무작위 증강 끄기).
- 히트맵은 아직 폰에서 만들지 않는다. 할지 말지는 팀이 정한다.
