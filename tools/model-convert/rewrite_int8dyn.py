"""비전팀 dynamic-range int8 TFLite → 앱용 두 형식 (w8, fp32) + 비교.

dynamic int8(int8dyn)은 FULLY_CONNECTED 등을 hybrid 커널(입력은 float, 가중치는 int8)로 돌린다.
폰(LiteRT 1.4.0, fast-tflite 3.0.1)에서 실행이 실패했고, PC에서도 XNNPACK 없이 돌리면 결과가 틀렸다 (2026-11-24).
원본 .pt 없이 .tflite만 고쳐 hybrid 커널을 피한다. 가중치 값은 그대로라 정확도는 int8dyn과 같다.

- <이름>_w8.tflite   : 가중치는 int8로 두고, 앞에 DEQUANTIZE를 넣어 float32로 풀어 계산 (크기 거의 그대로)
- <이름>_fp32.tflite : int8 가중치를 float32로 되돌려 저장 (크기 약 3.5배)

Windows에서 된다 (TensorFlow 2.20, Python 3.12. 3.13 이상은 TF 휠이 없을 수 있음).
설치 경로가 길면 pip가 실패하니 짧은 곳에 venv를 만든다:

    py install 3.12
    py -V:3.12 -m venv C:/Users/<사용자>/tfenv
    C:/Users/<사용자>/tfenv/Scripts/python.exe -m pip install "tensorflow==2.20.*"
    C:/Users/<사용자>/tfenv/Scripts/python.exe rewrite_int8dyn.py ordinal_hairmix_int8dyn.tflite --out ../../app/assets/models
"""
from __future__ import annotations

import argparse
import copy
import os
from pathlib import Path

os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "2")

import numpy as np  # noqa: E402
import tensorflow as tf  # noqa: E402
from tensorflow.lite.python import schema_py_generated as S  # noqa: E402
from tensorflow.lite.tools import flatbuffer_utils as fu  # noqa: E402


def const_int8(m, sg):
    """상수 int8 가중치 텐서 번호"""
    out = []
    for i, t in enumerate(sg.tensors):
        data = m.buffers[t.buffer].data
        if t.type == S.TensorType.INT8 and data is not None and len(data) > 0:
            out.append(i)
    return out


def dequantized(m, t) -> np.ndarray:
    q = np.frombuffer(bytes(m.buffers[t.buffer].data), dtype=np.int8).astype(np.float32).reshape(t.shape)
    qp = t.quantization
    scale = np.asarray(qp.scale, np.float32)
    zp = np.asarray(qp.zeroPoint if qp.zeroPoint is not None else [0], np.float32)
    if scale.size > 1:  # 채널별 양자화
        shape = [1] * q.ndim
        shape[qp.quantizedDimension] = -1
        scale = scale.reshape(shape)
        zp = zp.reshape(shape) if zp.size > 1 else zp
    return ((q - zp) * scale).astype(np.float32)


def to_fp32(src: Path, dst: Path) -> int:
    m = fu.read_model(str(src))
    n = 0
    for sg in m.subgraphs:
        for i in const_int8(m, sg):
            t = sg.tensors[i]
            m.buffers[t.buffer].data = np.frombuffer(dequantized(m, t).tobytes(), dtype=np.uint8)
            t.type = S.TensorType.FLOAT32
            t.quantization = None
            n += 1
    fu.write_model(m, str(dst))
    return n


def to_w8(src: Path, dst: Path) -> int:
    m = fu.read_model(str(src))
    code = S.OperatorCodeT()
    code.builtinCode = code.deprecatedBuiltinCode = S.BuiltinOperator.DEQUANTIZE
    code.version = 4  # 채널별 int8 DEQUANTIZE
    m.operatorCodes.append(code)
    deq = len(m.operatorCodes) - 1
    n = 0
    for sg in m.subgraphs:
        remap, ops = {}, []
        for i in const_int8(m, sg):
            t = sg.tensors[i]
            m.buffers.append(S.BufferT())
            f = S.TensorT()
            f.shape = copy.copy(t.shape)
            f.type = S.TensorType.FLOAT32
            f.buffer = len(m.buffers) - 1
            f.name = (t.name.decode() if isinstance(t.name, bytes) else str(t.name)) + "_dequant"
            sg.tensors.append(f)
            op = S.OperatorT()
            op.opcodeIndex = deq
            op.inputs, op.outputs = [i], [len(sg.tensors) - 1]
            op.builtinOptionsType = S.BuiltinOptions.DequantizeOptions
            op.builtinOptions = S.DequantizeOptionsT()
            ops.append(op)
            remap[i] = len(sg.tensors) - 1
        for op in sg.operators:
            op.inputs = [remap.get(i, i) for i in op.inputs]
        sg.operators = ops + sg.operators
        n += len(ops)
    fu.write_model(m, str(dst))
    return n


def compare(ref: Path, paths: list[Path]) -> None:
    """합성 입력 10개(잡음 6 + 매끈한 4)로 ref(기본 커널)와 비교. 기본 커널 / XNNPACK 둘 다"""
    builtin = tf.lite.experimental.OpResolverType.BUILTIN_WITHOUT_DEFAULT_DELEGATES

    def interp(p: Path, xnnpack: bool):
        it = tf.lite.Interpreter(model_path=str(p), **({} if xnnpack else {"experimental_op_resolver_type": builtin}))
        it.allocate_tensors()
        return it

    def run(it, x):
        i, o = it.get_input_details()[0], it.get_output_details()[0]
        it.set_tensor(i["index"], x)
        it.invoke()
        return it.get_tensor(o["index"])[0]

    xs = [(np.random.RandomState(s).rand(1, 480, 640, 3) * 255).astype(np.float32) for s in range(6)]
    for s in range(4):
        base = np.random.RandomState(100 + s).rand(1, 15, 20, 3) * 255
        xs.append(np.asarray(tf.image.resize(base, (480, 640))).astype(np.float32))
    want = [run(interp(ref, False), x) for x in xs]
    for p in paths:
        for xnnpack in (False, True):
            it = interp(p, xnnpack)
            got = [run(it, x) for x in xs]
            diff = max(float(np.abs(g - w).max()) for g, w in zip(got, want))
            mismatch = sum(int((g.argmax(-1) != w.argmax(-1)).sum()) for g, w in zip(got, want))
            print(f"  {p.name:32s} {'xnnpack' if xnnpack else 'builtin':8s} 확률 차이 최대 {diff:.4f}, 단계 불일치 {mismatch}/{len(xs) * 6}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("int8dyn", type=Path)
    ap.add_argument("--out", type=Path, default=Path("out"))
    ap.add_argument("--name", default="ordinal_hairmix")
    args = ap.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    fp32, w8 = args.out / f"{args.name}_fp32.tflite", args.out / f"{args.name}_w8.tflite"
    print(f"fp32: 가중치 {to_fp32(args.int8dyn, fp32)}개 float32로 → {fp32} ({fp32.stat().st_size / 1e6:.1f} MB)")
    print(f"w8:   DEQUANTIZE {to_w8(args.int8dyn, w8)}개 넣음 → {w8} ({w8.stat().st_size / 1e6:.1f} MB)")
    print("fp32(기본 커널) 기준 비교:")
    compare(fp32, [fp32, w8, args.int8dyn])


if __name__ == "__main__":
    main()
