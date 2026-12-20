"""중증도 점수 보정 파라미터 + 등급 경계 계산 -> <run>/calib.json

1) val 두피 이미지로 유형별 vector scaling(로짓 * a_k + b_k, 등급별 8개 파라미터)을 NLL 최소화로 맞춘다.
   (학습 때 클래스 가중 역빈도^0.5 때문에 높은 등급 쪽으로 치우친 확률을 실제 빈도에 맞춘다)
2) 보정 확률의 기댓값 E = sum_k k * p_k (0~3) 에 대해, val QWK 가 최대가 되는 등급 경계 3개를 찾는다.
   -> 표시 등급을 점수 구간으로 정해서 '점수는 올랐는데 등급은 그대로' 같은 불일치가 없게 한다.
3) test 에서 보정 전/후를 비교해 calib.json 에 같이 기록한다(검증용).

사용) python calibrate.py runs/hairmix_p0.5_scalpaug
"""
import json, os, sys
import numpy as np
import torch
from scipy.optimize import minimize
from torch.utils.data import DataLoader

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import train as T, losses as L

GRADES = np.arange(T.NC)


def sm(z):
    z = z - z.max(-1, keepdims=True); e = np.exp(z); return e / e.sum(-1, keepdims=True)


def nll(p, y): return float(-np.log(np.clip(p[np.arange(len(y)), y], 1e-12, 1)).mean())


def apply_vec(z, q): return sm(z * np.asarray(q[:4]) + np.asarray(q[4:]))


def to_grade(E, cuts): return np.searchsorted(np.asarray(cuts), E)


def fit_cuts(E, y, iters=3):
    """좌표 하강으로 QWK 최대 경계 3개 (0.05~2.95 격자)"""
    c = np.array([0.5, 1.5, 2.5]); grid = np.linspace(0.05, 2.95, 117)
    for _ in range(iters):
        for i in range(3):
            s = []
            for g in grid:
                cc = c.copy(); cc[i] = g; s.append(T.qwk(y, to_grade(E, np.sort(cc))))
            c[i] = grid[int(np.argmax(s))]
        c = np.sort(c)
    return c


def ece_E(E, y, nb=12):
    """점수 보정 오차: E 구간별 |평균 E - 평균 실제 등급| 가중 평균"""
    b = np.minimum((E / 3 * nb).astype(int), nb - 1)
    return float(sum(abs(E[b == i].mean() - y[b == i].mean()) * (b == i).sum() for i in range(nb) if (b == i).any()) / len(y))


def dump_logits(run):
    ck = torch.load(os.path.join(run, 'best.pt'), map_location='cuda', weights_only=False); a = ck['args']
    if a['loss'] not in ('ce', 'nuls') or a['head'] != 'flat':
        sys.exit('[에러] softmax K-로짓(flat, ce/nuls) 모델만 지원')
    m = T.MTL(a['model'], False, 0.0, L.out_dim(a['loss'], T.NC, a['head'])).cuda().to(memory_format=torch.channels_last)
    m.load_state_dict(ck['model'])
    df = T.load_table(a['data_dir'])
    out = {}
    for s in ['val', 'test']:
        d = df[(df.split == s) & (df.is_scalp == 1)].reset_index(drop=True)
        dl = DataLoader(T.DS(d, T.eval_tf(a['img_size'])), 64, num_workers=4, pin_memory=True)
        lo, _, ys, _ = T.predict(m, dl, 'cuda')
        out[s] = (lo.numpy(), ys.numpy())
        print(f'[logits] {s} {lo.shape}', flush=True)
    return out, ck, a


def main():
    run = sys.argv[1]
    D, ck, a = dump_logits(run)
    (zv_all, yv_all), (zt_all, yt_all) = D['val'], D['test']
    res = {'model': os.path.abspath(os.path.join(run, 'best.pt')), 'epoch': ck['epoch'], 'types': T.TYPES,
           'method': 'vector scaling (p = softmax(z * a + b)), E = sum k p_k, grade = searchsorted(cuts, E), score = 100 * (1 - E / 3)',
           'scalp_threshold': 0.3, 'per_type': {}}
    for k, t in enumerate(T.TYPES):
        zv, yv, zt, yt = zv_all[:, k], yv_all[:, k], zt_all[:, k], yt_all[:, k]
        q = minimize(lambda q: nll(apply_vec(zv, q), yv), np.r_[np.ones(4), np.zeros(4)], method='L-BFGS-B').x
        Ev = apply_vec(zv, q) @ GRADES
        cuts = fit_cuts(Ev, yv)
        pr, pc = sm(zt), apply_vec(zt, q); Er, Ec = pr @ GRADES, pc @ GRADES
        chk = dict(test_mean_grade=float(yt.mean()), meanE_raw=float(Er.mean()), meanE_cal=float(Ec.mean()),
                   eceE_raw=ece_E(Er, yt), eceE_cal=ece_E(Ec, yt), nll_raw=nll(pr, yt), nll_cal=nll(pc, yt),
                   E_by_grade=[float(Ec[yt == g].mean()) for g in range(T.NC)])
        res['per_type'][t] = dict(a=q[:4].tolist(), b=q[4:].tolist(), cuts=cuts.tolist(),
                                  cuts_score=[float(100 * (1 - c / 3)) for c in cuts], test_check=chk)
        print(f"{t:8s} cuts {np.round(cuts, 2).tolist()}  | test 평균등급 {chk['test_mean_grade']:.3f}  평균E {chk['meanE_raw']:.3f}->{chk['meanE_cal']:.3f}  "
              f"ECE_E {chk['eceE_raw']:.3f}->{chk['eceE_cal']:.3f}", flush=True)
    json.dump(T.r3(res) | {'per_type': {t: {kk: (vv if kk in ('a', 'b') else T.r3(vv)) for kk, vv in v.items()} for t, v in res['per_type'].items()}},
              open(os.path.join(run, 'calib.json'), 'w'), ensure_ascii=False, indent=1)
    print(f"-> {os.path.join(run, 'calib.json')}")


if __name__ == '__main__':
    main()
