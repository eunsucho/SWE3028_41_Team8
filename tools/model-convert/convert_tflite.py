"""ordinal_hairmix.pt (PyTorch 체크포인트) → TFLite 변환 + 검증.

ONNX를 거치지 않고 litert-torch(옛 이름 ai-edge-torch)로 바로 변환한다. Linux/macOS 전용 (Windows는 WSL에서).

    python convert_tflite.py ../../ordinal_hairmix.pt --out ../../app/assets/models
    python convert_tflite.py ../../ordinal_hairmix.pt --out out --images 사진폴더   # 실제 사진으로도 비교

만들어지는 것
- <이름>.tflite : 입력 [1, 480, 640, 3] float32 RGB 0~255 (NHWC)
                  출력 [1, 6, 4] 항목별 [정상, 경미, 중등도, 중증] 확률 (softmax 포함)
- <이름>.json   : 모델 버전, 입력 크기, 출력 항목 순서 (앱이 이 순서로 짝지어야 한다)

모델 안에 넣은 것: NHWC→NCHW, ImageNet mean/std 정규화, 6×4 softmax.
앱은 렌즈 안 4:3 영역을 640×480으로 잘라 RGB 0~255 값만 넣으면 된다.
"""
from __future__ import annotations

import os

# timm의 합쳐진 attention(scaled_dot_product_attention)은 TFLite로 깔끔히 안 바뀔 수 있어 끈다.
# timm을 import하기 전에 설정해야 한다.
os.environ.setdefault("TIMM_FUSED_ATTN", "0")

import argparse
import json
from pathlib import Path

import numpy as np
import timm
import torch
from torch import nn

H, W = 480, 640
MEAN = (0.485, 0.456, 0.406)  # ImageNet
STD = (0.229, 0.224, 0.225)
# 체크포인트의 tasks 순서 = 모델 출력 순서. server/app/schemas.py ITEM_KEYS와 같다.
# (앱 app/src/domain/items.ts ITEM_ORDER는 화면 순서라 다르다. 그걸로 짝지으면 안 된다)
TASKS_KO = ["미세각질", "피지과다", "모낭사이홍반", "모낭홍반농포", "비듬", "탈모"]
ITEM_KEYS = [
    "micro_keratin",
    "excess_sebum",
    "inter_follicular_erythema",
    "follicular_pustule",
    "dandruff",
    "hair_loss",
]
LEVELS = 4


class ScalpNet(nn.Module):
    """학습 때 구조: timm 백본(분류 head 없음) + Linear(특징 → 6×4)"""

    def __init__(self, model_name: str):
        super().__init__()
        self.backbone = timm.create_model(model_name, pretrained=False, num_classes=0)
        self.head = nn.Linear(self.backbone.num_features, len(ITEM_KEYS) * LEVELS)

    def forward(self, x):
        return self.head(self.backbone(x))


class Deployable(nn.Module):
    """앱용 포장: RGB 0~255 NHWC → 정규화 → 모델 → 항목별 softmax"""

    def __init__(self, net: ScalpNet):
        super().__init__()
        self.net = net
        self.register_buffer("mean", torch.tensor(MEAN).view(1, 3, 1, 1) * 255)
        self.register_buffer("std", torch.tensor(STD).view(1, 3, 1, 1) * 255)

    def forward(self, x):
        x = x.permute(0, 3, 1, 2)
        x = (x - self.mean) / self.std
        logits = self.net(x).view(-1, len(ITEM_KEYS), LEVELS)
        return torch.softmax(logits, dim=-1)


def load_checkpoint(path: Path) -> tuple[ScalpNet, dict]:
    # weights_only=True: 텐서·기본 자료형만 읽는다 (임의 코드 실행 없음)
    ckpt = torch.load(path, map_location="cpu", weights_only=True)
    tasks = list(ckpt.get("tasks", []))
    if tasks and tasks != TASKS_KO:
        raise SystemExit(f"체크포인트 tasks 순서가 예상과 다르다: {tasks}")
    net = ScalpNet(ckpt["model_name"])
    net.load_state_dict(ckpt["model"], strict=True)  # 빠지거나 남는 가중치가 있으면 여기서 멈춘다
    net.eval()
    args = ckpt.get("args", {})
    if list(args.get("img_size", [H, W])) != [H, W]:
        raise SystemExit(f"학습 입력 크기가 {args.get('img_size')}다. H, W를 맞출 것")
    return net, ckpt


def load_images(folder: Path, limit: int = 8) -> list[np.ndarray]:
    from PIL import Image

    files = sorted(p for p in folder.iterdir() if p.suffix.lower() in {".jpg", ".jpeg", ".png"})[:limit]
    return [np.asarray(Image.open(p).convert("RGB").resize((W, H), Image.BILINEAR), dtype=np.float32) for p in files]


def tflite_ops(path: Path) -> list[str]:
    from ai_edge_litert.interpreter import Interpreter

    it = Interpreter(model_path=str(path))
    return sorted({op["op_name"] for op in it._get_ops_details()})


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("checkpoint", type=Path)
    ap.add_argument("--out", type=Path, default=Path("out"))
    ap.add_argument("--name", default="ordinal_hairmix")
    ap.add_argument("--images", type=Path, help="실제 사진 폴더 (있으면 PyTorch와 TFLite 결과를 사진으로도 비교)")
    ap.add_argument("--tol", type=float, default=1e-3)
    args = ap.parse_args()

    try:
        import litert_torch as ai_edge_torch  # 새 이름 (litert-torch)
    except ImportError:
        import ai_edge_torch  # 옛 이름 (ai-edge-torch)

    net, ckpt = load_checkpoint(args.checkpoint)
    model = Deployable(net).eval()
    print(f"모델 복원: {ckpt['model_name']}, 가중치 {len(ckpt['model'])}개, epoch {ckpt.get('epoch')}")

    torch.manual_seed(0)
    sample = (torch.rand(1, H, W, 3) * 255,)
    edge = ai_edge_torch.convert(model, sample)

    args.out.mkdir(parents=True, exist_ok=True)
    tfl = args.out / f"{args.name}.tflite"
    edge.export(str(tfl))
    print(f"저장: {tfl} ({tfl.stat().st_size / 1e6:.1f} MB)")

    # ── 검증 ──
    inputs = [sample[0].numpy()]
    if args.images:
        inputs += [img[None] for img in load_images(args.images)]
    worst, grade_mismatch = 0.0, 0
    for x in inputs:
        with torch.no_grad():
            ref = model(torch.from_numpy(x)).numpy()
        got = np.asarray(edge(torch.from_numpy(x)))
        worst = max(worst, float(np.abs(ref - got).max()))
        grade_mismatch += int((ref.argmax(-1) != got.argmax(-1)).sum())
        assert np.allclose(got.sum(-1), 1, atol=1e-4), "확률 합이 1이 아니다"
    print(f"PyTorch vs TFLite: 입력 {len(inputs)}개, 최대 차이 {worst:.2e}, 단계 불일치 {grade_mismatch}칸")

    ops = tflite_ops(tfl)
    flex = [o for o in ops if o.lower().startswith("flex")]
    print(f"TFLite 연산 {len(ops)}종: {', '.join(ops)}")

    meta = {
        "model_version": f"ordinal-hairmix-{ckpt['model_name'].replace('_', '')}-e{ckpt.get('epoch')}",
        "file": tfl.name,
        "input": {"shape": [1, H, W, 3], "dtype": "float32", "layout": "NHWC", "range": "RGB 0-255",
                  "normalization": "ImageNet mean/std (모델 안에 포함)"},
        "output": {"shape": [1, len(ITEM_KEYS), LEVELS], "meaning": "softmax 확률 [정상, 경미, 중등도, 중증]",
                   "item_order": ITEM_KEYS},
        "source": {"checkpoint": args.checkpoint.name, "model_name": ckpt["model_name"], "epoch": ckpt.get("epoch"),
                   "train_name": ckpt.get("args", {}).get("name")},
        "check": {"max_abs_diff": worst, "grade_mismatch": grade_mismatch, "inputs": len(inputs), "ops": ops},
    }
    (args.out / f"{args.name}.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")

    ok = worst <= args.tol and grade_mismatch == 0 and not flex
    if flex:
        print(f"실패: 앱 런타임이 못 돌리는 Flex 연산이 있다: {flex}")
    print("검증 통과" if ok else "검증 실패")
    raise SystemExit(0 if ok else 1)


if __name__ == "__main__":
    main()
