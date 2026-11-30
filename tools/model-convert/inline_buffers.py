"""TFLite 모델의 가중치를 파일 끝(offset 방식)에서 각 텐서 옆(inline 방식)으로 옮겨 다시 쓴다.

왜: 새 변환기(litert-torch / ai-edge-quantizer)가 만든 .tflite는 가중치를 Buffer.offset/size 로 파일 끝에 두는 경우가 있다.
폰의 react-native-fast-tflite 런타임은 이를 못 읽어서 실행할 때 "Input tensor N lacks data" 로 실패한다 (2026-11-29, 갤럭시).
앱에 이미 들어 있던 모델(ordinal_hairmix_*.tflite)은 모두 inline 이라 문제가 없다.

값은 바꾸지 않는다 (같은 바이트를 옮길 뿐). 쓰고 나서 PC에서 원본과 출력이 같은지 비교한다.

사용: python inline_buffers.py 입력.tflite 출력.tflite
필요: pip install ai-edge-litert numpy
"""
from __future__ import annotations

import sys

import numpy as np
from ai_edge_litert import schema_py_generated as S
from ai_edge_litert.interpreter import Interpreter
from ai_edge_litert.tools import flatbuffer_utils as fu


def inline(src: str, dst: str) -> tuple[int, int]:
    raw = open(src, "rb").read()
    m = fu.read_model(src)
    moved = 0
    # read_model 이 offset 버퍼를 읽어 data 로 채워 주는 버전이 있다. 안 채워 주는 버전을 위해 직접도 채운다
    for b in m.buffers:
        if b.size and b.offset:
            b.data = np.frombuffer(raw[b.offset : b.offset + b.size], dtype=np.uint8).copy()
            b.offset = 0
            b.size = 0
            moved += 1
    fu.write_model(m, dst)  # data 로 다시 쓰므로 결과는 모두 inline
    return moved, len(m.buffers)


def compare(a: str, b: str) -> float:
    """같은 입력으로 두 모델의 모든 출력 최대 절대차"""
    rng = np.random.default_rng(0)
    outs = []
    for path in (a, b):
        it = Interpreter(model_path=path)
        it.allocate_tensors()
        d = it.get_input_details()[0]
        x = rng.integers(0, 256, size=d["shape"]).astype(np.float32)
        rng = np.random.default_rng(0)  # 두 번째 모델도 같은 입력
        it.set_tensor(d["index"], x)
        it.invoke()
        outs.append([it.get_tensor(o["index"]).copy() for o in it.get_output_details()])
    return max(float(np.abs(p - q).max()) for p, q in zip(*outs))


if __name__ == "__main__":
    src, dst = sys.argv[1], sys.argv[2]
    moved, total = inline(src, dst)
    print(f"{src} -> {dst}: 버퍼 {total}개를 inline 으로 다시 씀 (직접 옮긴 것 {moved}개)")
    print(f"원본과 출력 최대 차이: {compare(src, dst):.3e}")
