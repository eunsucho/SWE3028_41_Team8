# 모델 연결 가이드 (비전 AI 팀용)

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
| `hair_loss` | 탈모 | 참고 지표. 비교·두피 타입에서 빠짐 |

확률을 주면 서버가 알아서 계산하는 것: 기대값(Σ단계×확률), 등급(가장 높은 확률), 확신도(1−평균 엔트로피), 두피 타입(AI Hub 가이드라인 8종 규칙 `type-rules-v1-aihub`, `server/app/scalp_type.py`).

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
   `shared/test-cases/judge.json`의 threshold → 서버 `CHANGE_THRESHOLD` → 앱 `DEFAULT_THRESHOLD`(`app/src/domain/experiment.ts`). 양쪽 테스트를 돌려 확인.

## 7. 배포

`server/Dockerfile`이 준비되어 있다. 가중치 파일은 `server/vision/weights/`에 두면 이미지에 같이 들어간다(용량이 크면 Git LFS나 다운로드 방식으로).

```bash
docker build -t dupilog-server server
docker run -p 8000:8000 --env-file server/.env dupilog-server
```
