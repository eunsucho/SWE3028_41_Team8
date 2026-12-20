"""TFLite 모델(fp32/fp16/int8_dyn) 성능 평가 -> run_dir/tflite_report.{json,md}

  * 기준: 같은 best.pt 의 PyTorch fp32 (GPU, TF32 끔). TTA 없음(train.py test_report 와 같은 단일 뷰)
  * 지표: 유형별 QWK·정확도·MAE (두피 이미지만), 두피 판별 acc/AUROC (로짓 0 기준 + calib.json 기준 0.3)
          PyTorch 대비 일치도(등급 argmax 일치율, 두피 판정 일치율, 보정 점수 |Δ| 평균/최대)
  * 속도: CPU(이 서버 x86) XNNPACK, 1·4 스레드, 단일 이미지 latency. 실제 폰과는 다르므로 상대 비교용.
  * 전처리(shades_of_gray + Resize)는 한 번만 해서 uint8 memmap 캐시로 둔다.

사용) python eval_tflite.py runs/hairmix_p0.5_scalpaug                 # test 전체
     python eval_tflite.py runs/hairmix_p0.5_scalpaug --max-n 2000     # 일부(층화 무작위)
     python eval_tflite.py runs/hairmix_p0.5_scalpaug --extra cand_a=/path/a.tflite   # 후보 모델 추가 비교
"""
import argparse, json, multiprocessing as mp, os, sys, time
import cv2
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
VARIANTS = ['fp32', 'fp16', 'int8_dyn']

_G = {}


def _pre_init(path, shape, hw):
    import train as T
    _G['mm'] = np.lib.format.open_memmap(path, mode='r+'); _G['tf'] = T.eval_tf(hw)


def _pre_work(args):
    i, p = args
    im = cv2.cvtColor(cv2.imread(p), cv2.COLOR_BGR2RGB)
    _G['mm'][i] = _G['tf'](image=im)['image'].permute(1, 2, 0).numpy()
    return i


def _tfl_init(model_path, cache):
    from ai_edge_litert.interpreter import Interpreter
    it = Interpreter(model_path=model_path, num_threads=1); it.allocate_tensors()
    od = sorted(it.get_output_details(), key=lambda d: d['name'])          # output_0 = severity, output_1 = scalp
    _G.update(it=it, i0=it.get_input_details()[0], od=od, mm=np.load(cache, mmap_mode='r'))


def _tfl_work(idx):
    it, i0, od = _G['it'], _G['i0'], _G['od']; O, Z = [], []
    for i in idx:
        x = _G['mm'][i][None].astype(np.float32)
        if i0['dtype'] != np.float32:
            s, zp = i0['quantization']; x = np.clip(np.round(x / s + zp), -128, 127).astype(i0['dtype'])
        it.set_tensor(i0['index'], x); it.invoke(); outs = []
        for d in od:
            y = it.get_tensor(d['index'])
            if d['dtype'] != np.float32: y = (y.astype(np.float32) - d['quantization'][1]) * d['quantization'][0]
            outs.append(y)
        O.append(outs[0][0]); Z.append(outs[1].ravel()[0])
    return idx, np.stack(O), np.array(Z)


def run_tflite(model_path, cache, n, procs):
    chunks = np.array_split(np.arange(n), procs * 8)
    O, Z = np.zeros((n, 6, 4), np.float32), np.zeros(n, np.float32); t = time.time()
    with mp.get_context('spawn').Pool(procs, _tfl_init, (model_path, cache)) as pool:
        for idx, o, z in pool.imap_unordered(_tfl_work, chunks): O[idx], Z[idx] = o, z
    return O, Z, time.time() - t


def run_torch(run_dir, cache, n, bs=32):
    import torch
    from export_tflite import load_deploy
    torch.backends.cuda.matmul.allow_tf32 = False; torch.backends.cudnn.allow_tf32 = False
    m, _ = load_deploy(run_dir); m = m.cuda().eval(); mm = np.load(cache, mmap_mode='r'); O, Z = [], []
    with torch.no_grad():
        for s in range(0, n, bs):
            o, z = m(torch.from_numpy(np.ascontiguousarray(mm[s:s + bs])).float().cuda())
            O.append(o.cpu().numpy()); Z.append(z.cpu().numpy())
    return np.concatenate(O), np.concatenate(Z)


def bench(model_path, x, threads, reps=30):
    from ai_edge_litert.interpreter import Interpreter
    it = Interpreter(model_path=model_path, num_threads=threads); it.allocate_tensors(); i0 = it.get_input_details()[0]
    if i0['dtype'] != np.float32:
        s, zp = i0['quantization']; x = np.clip(np.round(x / s + zp), -128, 127).astype(i0['dtype'])
    it.set_tensor(i0['index'], x)
    for _ in range(3): it.invoke()
    ts = []
    for _ in range(reps):
        t = time.perf_counter(); it.invoke(); ts.append((time.perf_counter() - t) * 1000)
    return float(np.median(ts))


def metrics(O, Z, ref, d, calib):
    import train as T
    from infer import to_score, _sm
    y = d[[f'g{i}' for i in range(T.NT)]].values; s = d.is_scalp.values; m = s == 1
    pr = O.argmax(-1); rO, rZ = ref
    r = dict(types={})
    for k, t in enumerate(T.TYPES):
        r['types'][t] = T.task_metrics(y[m, k], pr[m, k])
    r['mean_qwk'] = float(np.mean([v['qwk'] for v in r['types'].values()]))
    r['mean_acc'] = float(np.mean([v['acc'] for v in r['types'].values()]))
    r['mean_mae'] = float(np.mean([v['mae'] for v in r['types'].values()]))
    sc = T.scalp_metrics(Z, s, d.source.values)
    th = np.log(calib['scalp_threshold'] / (1 - calib['scalp_threshold']))
    r['scalp'] = dict(acc=sc['acc'], auroc=sc['auroc'], scalp_recall=sc['scalp_recall'], neg_recall=sc['neg_recall'],
                      acc_calib_th=float(((Z >= th) == (s == 1)).mean()))
    # PyTorch fp32 대비 일치도 (두피 이미지에서 등급, 전체에서 두피 판정)
    r['agree_grade'] = float((pr[m] == rO[m].argmax(-1)).mean())
    r['agree_scalp'] = float(((Z >= th) == (rZ >= th)).mean())
    r['logit_absdiff_mean'] = float(np.abs(O - rO).mean()); r['logit_absdiff_max'] = float(np.abs(O - rO).max())
    ds = []
    for k, t in enumerate(T.TYPES):
        c = calib['per_type'][t]; a, b = np.asarray(c['a']), np.asarray(c['b'])
        E1 = _sm(O[m, k] * a + b) @ np.arange(4); E0 = _sm(rO[m, k] * a + b) @ np.arange(4)
        ds.append(np.abs(np.interp(E1, [0] + c['cuts'] + [3], [100, 75, 50, 25, 0]) - np.interp(E0, [0] + c['cuts'] + [3], [100, 75, 50, 25, 0])))
    ds = np.concatenate(ds); r['score_absdiff_mean'] = float(ds.mean()); r['score_absdiff_p99'] = float(np.percentile(ds, 99))
    return r


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('run_dir')
    ap.add_argument('--data-dir', default=os.path.join(HERE, '..', 'dataset_mtl'))
    ap.add_argument('--split', default='test'); ap.add_argument('--max-n', type=int, default=0)
    ap.add_argument('--procs', type=int, default=os.cpu_count())
    ap.add_argument('--cache', default=None, help='전처리 캐시 .npy (기본 run_dir/_cache_{split}.npy, 끝나면 삭제)')
    ap.add_argument('--keep-cache', action='store_true')
    ap.add_argument('--extra', nargs='*', default=[], help='name=path.tflite 추가 비교 모델')
    a = ap.parse_args()
    import train as T
    calib = json.load(open(os.path.join(a.run_dir, 'calib.json'), encoding='utf-8'))
    import torch; H, W = torch.load(os.path.join(a.run_dir, 'best.pt'), map_location='cpu', weights_only=False)['args']['img_size']
    d = T.load_table(a.data_dir); d = d[d.split == a.split].reset_index(drop=True)
    if a.max_n and a.max_n < len(d):
        d = d.groupby('is_scalp', group_keys=False).sample(frac=a.max_n / len(d), random_state=0).reset_index(drop=True)
    n = len(d); print(f'{a.split}: {n}장 (두피 {int(d.is_scalp.sum())}, 비두피 {int((d.is_scalp == 0).sum())})', flush=True)

    cache = a.cache or os.path.join(a.run_dir, f'_cache_{a.split}_{n}.npy')
    if not os.path.isfile(cache):
        t = time.time(); np.lib.format.open_memmap(cache + '.tmp.npy', mode='w+', dtype=np.uint8, shape=(n, H, W, 3)).flush()
        with mp.get_context('spawn').Pool(a.procs, _pre_init, (cache + '.tmp.npy', (n, H, W, 3), (H, W))) as pool:
            for _ in pool.imap_unordered(_pre_work, list(enumerate(d.path)), chunksize=32): pass
        os.replace(cache + '.tmp.npy', cache); print(f'전처리 캐시 {time.time() - t:.0f}s -> {cache}', flush=True)

    models = {k: os.path.join(a.run_dir, f'model_{k}.tflite') for k in VARIANTS}
    models.update(dict(e.split('=', 1) for e in a.extra))
    ref = run_torch(a.run_dir, cache, n); print('PyTorch fp32 기준 완료', flush=True)
    res = {'pytorch_fp32': dict(size_mb=os.path.getsize(os.path.join(a.run_dir, 'best.pt')) / 2 ** 20, **metrics(*ref, ref, d, calib))}
    for k, p in models.items():
        O, Z, dt = run_tflite(p, cache, n, a.procs)
        res[k] = dict(size_mb=os.path.getsize(p) / 2 ** 20, eval_sec=dt, **metrics(O, Z, ref, d, calib))
        print(f"[{k}] {dt:.0f}s  mean QWK {res[k]['mean_qwk']:.4f}  scalp acc {res[k]['scalp']['acc']:.4f}  grade agree {res[k]['agree_grade']:.4f}", flush=True)
    x = np.load(cache, mmap_mode='r')[0][None].astype(np.float32)
    for k, p in models.items():
        res[k]['latency_ms'] = {f't{th}': bench(p, x, th) for th in (1, 4)}
        print(f"[{k}] latency {res[k]['latency_ms']}", flush=True)
    if not a.keep_cache and a.cache is None: os.remove(cache)

    out = dict(run_dir=a.run_dir, split=a.split, n=n, n_scalp=int(d.is_scalp.sum()), input=f'float32 [1,{H},{W},3] 0~255 NHWC', results=res)
    json.dump(out, open(os.path.join(a.run_dir, 'tflite_report.json'), 'w'), ensure_ascii=False, indent=1)
    md = to_md(out); open(os.path.join(a.run_dir, 'tflite_report.md'), 'w').write(md); print('\n' + md)


def to_md(out):
    import train as T
    R = out['results']; ks = list(R)
    f = lambda v, p=4: '-' if v is None else f'{v:.{p}f}'
    L = [f"# TFLite 평가 ({out['split']} {out['n']}장, 두피 {out['n_scalp']})", '',
         '| 모델 | 크기(MB) | CPU 1스레드(ms) | CPU 4스레드(ms) | mean QWK | mean acc | mean MAE | 두피 acc | 두피 AUROC | 등급 일치율 | 두피판정 일치율 | 점수 |Δ| 평균 | 점수 |Δ| p99 |',
         '|---|---|---|---|---|---|---|---|---|---|---|---|---|']
    for k in ks:
        r = R[k]; lt = r.get('latency_ms', {})
        L.append(f"| {k} | {r['size_mb']:.2f} | {f(lt.get('t1'), 1)} | {f(lt.get('t4'), 1)} | {f(r['mean_qwk'])} | {f(r['mean_acc'])} | {f(r['mean_mae'])} | "
                 f"{f(r['scalp']['acc'])} | {f(r['scalp']['auroc'])} | {f(r['agree_grade'])} | {f(r['agree_scalp'])} | {f(r['score_absdiff_mean'], 2)} | {f(r['score_absdiff_p99'], 2)} |")
    L += ['', '## 유형별 QWK', '', '| 모델 | ' + ' | '.join(T.TYPES) + ' |', '|---' * (len(T.TYPES) + 1) + '|']
    for k in ks: L.append(f'| {k} | ' + ' | '.join(f(R[k]['types'][t]['qwk']) for t in T.TYPES) + ' |')
    return '\n'.join(L) + '\n'


if __name__ == '__main__':
    main()
