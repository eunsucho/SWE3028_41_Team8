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
