# 두피로그 모델 학습

[English](README.md)

이 브랜치는 [두피로그](https://github.com/eunsucho/SWE3028_41_Team8/tree/ui)의 두피 분석 모델을 학습하고 내보내는 데 쓴 코드다. 두피로그는 USB 현미경으로 찍은 두피 사진을 분석하는 안드로이드 앱이고, 모델은 서버가 아니라 폰 안에서 돈다. 그래서 이 코드의 마지막 단계는 TFLite 파일이다.

2026년 캡스톤 디자인(SWE3028) 8팀이 만들었다. 데이터셋과 학습된 가중치는 이 저장소에 없다.

## 모델이 하는 일

사진 한 장을 넣으면 두 가지가 나온다.

- **두피인지 아닌지.** 로짓 하나다. 두피로 보일 때만 앱이 증상 분석으로 넘어간다.
- **증상 여섯 가지의 등급(0~3).** 미세각질, 피지과다, 모낭사이홍반, 모낭홍반농포, 비듬, 탈모.

둘 다 PVT-v2-b0(timm) 백본 하나를 공유하고, 헤드만 따로 둔다. 입력은 현미경 원본 해상도인 480 x 640이다. 앱에 들어간 모델은 TFLite로 6.9 MB이고, 우리 테스트 세트에서 여섯 증상의 평균 QWK는 0.704다.

## 파일

| 파일 | 하는 일 |
| --- | --- |
| [train.py](train.py) | 두피 판별 헤드와 중증도 헤드를 함께 학습한다. `runs/<이름>/`에 `best.pt`, 로그, 예측, `test_report.json`을 남긴다 |
| [losses.py](losses.py) | 손실 선택: `ce`, `nuls`(비균일 라벨 스무딩), `corn`(순서형). 비용행렬 항과 `flat` / `hier` 헤드 구조도 여기 있다 |
| [run.sh](run.sh) | 실험 목록을 백그라운드로 차례로 돌린다. 이미 끝난 실험은 건너뛴다 |
| [summarize.py](summarize.py) | 모든 `test_report.json`을 모아 비교표 `results.md`를 만든다 |
| [calibrate.py](calibrate.py) | 검증 세트로 증상별 보정을 맞추고, QWK가 가장 높은 등급 경계 3개를 찾는다. `calib.json`을 만든다 |
| [infer.py](infer.py) | 사진 한 장의 두피 판정, 보정 확률, 등급, 점수, 불확실성 밴드를 계산한다 |
| [export_tflite.py](export_tflite.py) | `best.pt`를 fp32, fp16, int8(dynamic, `--int8-static`이면 static) TFLite로 바꾼다 |
| [eval_tflite.py](eval_tflite.py) | TFLite 파일을 PyTorch 모델과 비교한다. 정확도, 일치도, CPU 속도를 본다 |
| [check_images.py](check_images.py) | 실제 장비로 찍은 사진을 점검한다. 반전, 밝기, 확대에 두피 판정이 흔들리는지, 반복 촬영이 일관적인지 본다 |
| [filters.py](filters.py) | 원본 사진에서 털, 반사광, 색 지도를 뽑는 수작업 필터 |
| [maps_gpu.py](maps_gpu.py) | `filters.py`의 지도를 GPU 배치로 계산한다. 모델의 추가 입력 채널로 쓸 수 있다 |
| [synth_ops.py](synth_ops.py) | `--mix hairmix`가 쓰는 털 보존 합성 |

## 학습 방법

라벨은 AI Hub 두피 데이터셋의 여섯 증상 등급이고, 두피가 아닌 이미지(질감, 피부, 머리카락만 있는 사진)를 negative로 함께 쓴다. negative에는 증상 라벨이 없어서 두피 판별 헤드에만 쓰인다.

- **손실.** 가장 좋았던 설정은 `nuls`(sigma 0.8)에 비용행렬 항(lambda 2)을 더한 것이다. 정답 옆 등급으로 틀리면 먼 등급으로 틀릴 때보다 덜 벌한다.
- **털 보존 합성(`hairmix`).** 한 사진의 털 마스크를, 더 드문 등급을 가진 다른 사진의 두피 위에 붙인다. 라벨은 뒤쪽 사진의 것을 쓰고, 털 밀도가 섞이는 탈모만 제외한다.
- **강건한 두피 판별.** 확대, 반전, 밝기, 색 이동, 블러를 강하게 건 두 번째 view를 두피 판별 헤드에만 쓴다. 가중치는 낮추고 label smoothing을 건다. 확대하면 등급의 의미가 달라지므로 증상 손실은 원본 view에만 건다.
- **모델 선택.** 여섯 증상의 평균 QWK로 조기 종료한다.

실험은 `run.sh`에 정의되어 있다. `base_ce`, `cost_nuls_l2_s0.8`, `hairmix_p0.5`, `hairmix_p0.5_scalpaug` 등이 있고, 마지막이 앱에 쓴 설정이다.

## 등급에서 점수까지

1. 네 등급의 확률을 vector scaling으로 보정한다. 보정 값은 검증 세트로 맞춘다.
2. 기댓값 등급 `E = sum k * p_k`(0~3)를 구한다.
3. 등급은 `E`가 경계 3개 중 몇 개를 넘었는지로 정한다. 경계는 `calib.json`에서 오기 때문에 점수와 등급이 어긋나지 않는다.
4. 점수는 100(좋음)에서 0까지다. 기본값인 `unified` 모드에서는 모든 증상의 경계가 75, 50, 25점에 오므로, "75점 미만"은 어느 증상이든 1등급 이상이라는 뜻이다. `--score-mode linear`는 `100 * (1 - E/3)`을 쓴다.
5. 밴드는 `E` 앞뒤로 보정 확률 분포의 표준편차만큼이다. 밴드가 넓으면 모델이 확신하지 못한다는 뜻이다.

## 실행

PyTorch와 GPU가 필요하다. 코드는 `timm`, `albumentations`, `opencv-python`, `scikit-image`, `scipy`, `pandas`, `numpy`를 쓴다. 변환에는 `litert-torch`와 `ai-edge-quantizer`가, `eval_tflite.py`에는 `ai-edge-litert`가 더 필요하다. requirements 파일은 아직 없다.

스크립트는 한 단계 위 폴더의 `dataset_mtl/{train,val,test}/`와 `dataset_mtl/labels.csv`를 읽는다. 이 데이터를 만드는 `build_dataset_mtl.py`는 이 브랜치에 없다.

```bash
./run.sh                                   # 기본 실험 목록, 백그라운드 실행
EXPS="hairmix_p0.5_scalpaug" ./run.sh      # 실험 하나만
tail -f logs/train.log
python summarize.py                        # results.md 생성
```

학습이 끝난 뒤:

```bash
python calibrate.py runs/hairmix_p0.5_scalpaug
python infer.py runs/hairmix_p0.5_scalpaug photo.jpg
python export_tflite.py runs/hairmix_p0.5_scalpaug --n-calib 256
python eval_tflite.py runs/hairmix_p0.5_scalpaug
```

TFLite 모델의 입력은 float32 `[1, 480, 640, 3]` RGB, 0~255이고, shades-of-gray 색 보정과 리사이즈까지 한 이미지다. ImageNet 정규화는 모델 안에 들어 있다. 출력은 중증도 로짓 `[1, 6, 4]`와 두피 로짓 `[1]`이다. `calib.json`은 앱이 직접 적용한다. int8 static 모델은 입출력도 int8이라서, 앱이 interpreter의 scale과 zero point로 바꿔 줘야 한다.

코드의 주석과 docstring은 한국어다.

## 팀

8팀: [조은수](https://github.com/eunsucho), [오근완](https://github.com/skhdsmr), [임경택](https://github.com/KTaek)

---

본 서비스에서 제공하는 정보는 일반적인 건강 정보이며, 의학적 진단이나 치료를 대체할 수 없습니다.
