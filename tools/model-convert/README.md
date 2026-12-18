# 모델 변환 (PyTorch → TFLite)

비전 팀 체크포인트(`.pt`)를 폰에서 도는 `.tflite`로 바꾸고, 결과가 같은지 확인한다. ONNX를 거치지 않는다(litert-torch, 옛 이름 ai-edge-torch).

모델 구조·정규화·출력 순서는 서버 분석기와 같은 파일 [server/vision/ordinal_hairmix_net.py](../../server/vision/ordinal_hairmix_net.py)에서 가져온다. 바꿀 땐 그 파일만 고친다.

## 모델 약속

| | 값 |
| --- | --- |
| 입력 | `[1, 480, 640, 3]` float32, RGB 0~255 (NHWC). 렌즈 원 안의 4:3 영역을 잘라 640×480으로 줄인 사진 |
| 정규화 | ImageNet mean/std, **모델 안에 포함** (앱은 하지 않는다) |
| 출력 | `[1, 6, 4]` 항목별 [정상, 경미, 중등도, 중증] 확률 (softmax 포함) |
| 항목 순서 | `micro_keratin, excess_sebum, inter_follicular_erythema, follicular_pustule, dandruff, hair_loss` (앱 화면 순서 `ITEM_ORDER`와 다름) |

## 환경 (Windows는 WSL Ubuntu에서)

litert-torch는 Linux/macOS 전용이다. Ubuntu에서 처음 한 번:

```bash
sudo apt install -y python3.12-venv
python3 -m venv ~/dupilog-convert/.venv
. ~/dupilog-convert/.venv/bin/activate
pip install -r /mnt/c/Users/<사용자>/SWE3028_41_Team8-ui/tools/model-convert/requirements.txt
```

## 실행

```bash
cd /mnt/c/Users/<사용자>/SWE3028_41_Team8-ui/tools/model-convert
python convert_tflite.py ../../ordinal_hairmix.pt --out ../../app/assets/models --images <사진폴더>
```

- `--images`는 선택. 주면 실제 사진으로도 PyTorch와 TFLite 결과를 비교한다.
- 통과 기준: 최대 확률 차이 0.001 이하, 단계(가장 높은 확률) 불일치 0, Flex 연산 없음.
- 결과: `ordinal_hairmix.tflite`와 `ordinal_hairmix.json`(버전·입력·항목 순서·검증값).

원본 `.pt`는 Git에 올리지 않는다.

## 비전팀 int8 모델 → 앱용 두 형식 (2026-11-24, 지금은 안 씀)

지금 앱은 `hairmix_p05_scalpaug_fp16.tflite` 하나만 쓴다([docs/model-integration.md](../../docs/model-integration.md)). 아래 두 파일은 12/18에 저장소에서 지웠고, 필요하면 Git 기록에서 꺼낸다.

비전팀이 dynamic int8로 양자화한 `ordinal_hairmix_int8dyn.tflite`는 폰(LiteRT 1.4.0)에서 실행이 실패했고, PC에서도 XNNPACK 없이 돌리면 결과가 틀렸다(hybrid `FULLY_CONNECTED`, 합성 입력 단계 불일치 26/60). `.pt` 없이 `.tflite`만 고쳐 hybrid 커널을 피한다. 가중치 값은 그대로다.

| 파일 | 방식 | 크기 |
| --- | --- | --- |
| `ordinal_hairmix_w8.tflite` | 가중치 int8 + DEQUANTIZE로 float 계산 (앱이 먼저 썼다) | 4.0MB |
| `ordinal_hairmix_fp32.tflite` | 가중치를 float32로 되돌림 (w8가 실패하면 썼다) | 14.0MB |

Windows에서 된다 (WSL 필요 없음). Python 3.12 + TensorFlow 2.20, 경로가 길면 pip가 실패하니 짧은 곳에 venv:

```bash
py install 3.12
py -V:3.12 -m venv C:/Users/<사용자>/tfenv
C:/Users/<사용자>/tfenv/Scripts/python.exe -m pip install "tensorflow==2.20.*"
C:/Users/<사용자>/tfenv/Scripts/python.exe rewrite_int8dyn.py <int8dyn.tflite> --out ../../app/assets/models
```

비전팀이 dynamic int8 모델을 다시 줄 때 참고: dynamic int8이면 이 스크립트를 한 번 거치고, 아니면 `convert_tflite.py` 결과(FP32)를 `ordinal_hairmix_fp32.tflite`로 넣는다. 새로 양자화할 때는 hybrid가 아닌 방식(가중치만 int8, 또는 전체 int8)을 쓰거나, 끝나면 이 스크립트의 비교에서 `builtin` 줄이 0/60인지 확인한다.
