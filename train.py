"""두피 판별(두피 vs 비두피) + 유형별 중증도(0~3) 멀티태스크 학습.

공유 backbone(pvt_v2_b0) 위에 head 2개:
  * severity head : 유형 6개 x 등급(0~3). cls_multitask 와 같은 손실(--loss ce|nuls|corn, --cost-lambda, --head flat|hier)
  * scalp head    : 로짓 1개(두피=1). BCE(클래스 가중 역빈도^power, --scalp-weight 로 항 가중)
  학습 손실 = scalp_weight * BCE(scalp) + severity 손실(유형 평균)

데이터: dataset_mtl/{train,val,test}/ + dataset_mtl/labels.csv (build_dataset_mtl.py 로 생성)
  * is_scalp=1: 기존 두피 이미지(value_1~6 = 0~3 등급). is_scalp=0: 일반/질감/피부/머리카락 negative(value_1~6 = -1).
  * negative 는 severity 라벨이 -1 이라 severity 손실·평가에서 자동으로 제외된다(마스킹). scalp BCE 에만 쓰인다.
  * severity 평가는 두피 이미지에서만 한다(taek2/cls_multitask 와 같은 기준이라 직접 비교 가능).

--mix hairmix : taek2_experiments 의 '털 보존 합성'(ScalpVision 착안). source=배치 이미지, target=두피 중 희소 등급 우선 샘플,
  결과 = M_src*src + (1-M_src)*tgt, 라벨 = target(탈모는 -1). source 가 negative 면 합성하지 않는다(털 마스크가 의미 없음).
  hairmix_p0.5 설정 = --loss nuls --nuls-sigma 0.8 --cost-lambda 2 --mix hairmix --hair-p 0.5 (run.sh 참고).

--scalp-aug strong : 두피 판별 head 전용 강한 증강 view. 배치마다 같은 이미지(두피+negative 모두)에 GPU 에서
  확대 크롭(면적 --scalp-aug-scale, 기본 0.25~1.0) + 반전 + 밝기/대비/채도 ±--scalp-aug-color(기본 0.3) + 채널 색 이동 + 가끔 블러를
  건 두 번째 view 를 만들어 scalp BCE 만 (원본 view + 강한 view) 평균으로 건다. severity 손실은 원본 view 에만 건다
  (확대하면 탈모 밀도 등 등급 의미가 바뀌므로). 배율·밝기·반전에 흔들리지 않는 두피 판별이 목적.
  --scalp-ls : scalp BCE label smoothing(정답 1 -> 1-ls/2, 0 -> ls/2). --scalp-weight 와 함께 head 가 너무 빨리 포화되는 것을 막는다.
  학습 끝에 val/test 에 고정 시드 강한 view 를 걸어 'scalp_aug' 지표(강건성)도 따로 보고한다.

모델 선택 = 조기종료 점수 = (유형 평균 QWK + w * 두피 AUROC) / (1 + w), w = --scalp-select-weight (기본 0 = 유형 평균 QWK).

사용 예)  python train.py                                   # 기본 mtl (ce)
         python train.py --loss nuls --nuls-sigma 0.8 --cost-lambda 2          # cost 손실
         python train.py --loss nuls --nuls-sigma 0.8 --cost-lambda 2 --mix hairmix --hair-p 0.5
         python train.py --epochs 2 --max-samples 2000       # 스모크 테스트
산출물: runs/<이름>/{best.pt, last.pt, log.csv, pred_val.csv, pred_test.csv, test_report.json}
"""
import argparse, json, math, os, random, sys, time
import albumentations as A
import cv2
import numpy as np
import pandas as pd
import timm
import torch
import torch.nn as nn
import torch.nn.functional as F
from albumentations.pytorch import ToTensorV2
from scipy.stats import rankdata
from torch.utils.data import DataLoader, Dataset
from torchvision.ops import roi_align

cv2.setNumThreads(0)
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import losses as L
from synth_ops import hair_composite
from maps_gpu import gblur

TYPES = ['미세각질', '피지과다', '모낭사이홍반', '모낭홍반농포', '비듬', '탈모']    # value_1..value_6
VALUE_COLS = [f'value_{i}' for i in range(1, 7)]
NT, NC = len(TYPES), 4
HAIR_IDX = TYPES.index('탈모')
MEAN, STD = (0.485, 0.456, 0.406), (0.229, 0.224, 0.225)


def get_args():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('--data-dir', default=os.path.join(HERE, '..', 'dataset_mtl'))
    p.add_argument('--out-dir', default=os.path.join(HERE, 'runs'))
    p.add_argument('--name', default='', help='runs/<이름> (비우면 <그룹>/<세부>[_hairmix_p<p>][_seed<N>], 예: cost_nuls/l2_s0.8_hairmix_p0.5)')
    p.add_argument('--model', default='pvt_v2_b0')
    p.add_argument('--img-size', type=int, nargs=2, default=[480, 640], metavar=('H', 'W'), help='모델 입력 높이 너비. 기본 480 640 = 원본 해상도 그대로')
    p.add_argument('--epochs', type=int, default=100)
    p.add_argument('--batch-size', type=int, default=32)
    p.add_argument('--lr', type=float, default=1e-4)
    p.add_argument('--weight-decay', type=float, default=1e-5)
    p.add_argument('--warmup-epochs', type=int, default=3)
    p.add_argument('--sched-epochs', type=int, default=50, help='cosine 이 끝나는 에폭(warmup 포함). 0=--epochs 와 같음')
    # ---- severity 손실 (cls_multitask 와 동일) ----
    p.add_argument('--loss', choices=L.LOSSES, default='ce', help='base 손실: ce | nuls | corn')
    p.add_argument('--head', choices=L.HEADS, default='flat', help='flat: 0~3 바로 분류 | hier: gate(none vs 나머지) + severity(1~3)')
    p.add_argument('--gate-weight', type=float, default=1.0, help='(hier) gate BCE 손실 가중')
    p.add_argument('--cost-lambda', type=float, default=0.0, help='비용행렬(sq) 정칙화 가중. 0=끔')
    p.add_argument('--nuls-sigma', type=float, default=1.0, help='(nuls) 등급 축 가우시안 sigma')
    p.add_argument('--label-smoothing', type=float, default=0.1, help='(ce 일 때만)')
    p.add_argument('--class-weight-power', type=float, default=0.5, help='역빈도^power(severity 유형별 + 두피 판별 공통), 0이면 가중치 없음')
    p.add_argument('--class-weight-clip', type=float, default=3.0)
    # ---- 두피 판별 / MTL ----
    p.add_argument('--scalp-weight', type=float, default=1.0, help='두피 판별 BCE 항 가중')
    p.add_argument('--neg-frac', type=float, default=0.0, help='>0 이면 배치 내 negative 비율을 이 값으로 맞춘다(가중 복원추출). 0 = 자연 비율(약 29%%)')
    p.add_argument('--scalp-ls', type=float, default=0.0, help='두피 판별 BCE label smoothing (0=끔)')
    p.add_argument('--scalp-aug', choices=['none', 'strong'], default='none', help='strong: 두피 판별 head 전용 강한 증강 view 추가')
    p.add_argument('--scalp-aug-scale', type=float, nargs=2, default=[0.25, 1.0], help='(strong) 확대 크롭 면적 비율 범위')
    p.add_argument('--scalp-aug-color', type=float, default=0.3, help='(strong) 밝기/대비/채도 변화 폭(±)')
    p.add_argument('--scalp-select-weight', type=float, default=0.0, help='모델 선택 점수에 두피 AUROC 를 섞는 가중 w (0 = 유형 평균 QWK 만)')
    # ---- hairmix ----
    p.add_argument('--mix', choices=['none', 'hairmix'], default='none')
    p.add_argument('--hair-p', type=float, default=0.5, help='(hairmix) 두피 source 표본별 합성 확률')
    p.add_argument('--bal-power', type=float, default=1.0, help='(hairmix) target 로더 가중 = max_k f_k(y)^-power. 1=class-based')
    p.add_argument('--drop-path', type=float, default=0.1)
    p.add_argument('--grad-clip', type=float, default=1.0)
    p.add_argument('--patience', type=int, default=10, help='선택 점수 무개선 에폭 수(0=끄기)')
    p.add_argument('--min-delta', type=float, default=0.003)
    p.add_argument('--workers', type=int, default=8)
    p.add_argument('--seed', type=int, default=42)
    p.add_argument('--no-pretrained', action='store_true')
    p.add_argument('--max-samples', type=int, default=0, help='디버그용: split별 최대 이미지 수')
    return p.parse_args()


def seed_all(s):
    random.seed(s); np.random.seed(s); torch.manual_seed(s); torch.cuda.manual_seed_all(s)


def shades_of_gray(img, power=6, **kwargs):
    # 기기별 조명 색 차이 보정 (학습/검증/negative 모두 적용)
    x = img.astype(np.float32)
    illum = np.power(np.mean(np.power(x, power), axis=(0, 1)), 1 / power)
    illum = illum / (np.linalg.norm(illum) + 1e-6) * np.sqrt(3)
    return np.clip(x / (illum + 1e-6), 0, 255).astype(np.uint8)


def train_tf(hw):
    h, w = hw
    r = w / h
    return A.Compose([
        A.Lambda(image=shades_of_gray, p=1.0),
        A.RandomResizedCrop(size=(h, w), scale=(0.9, 1.0), ratio=(r * 0.95, r * 1.05), p=1.0),
        A.HorizontalFlip(p=0.5), A.VerticalFlip(p=0.5),
        A.RandomBrightnessContrast(brightness_limit=0.1, contrast_limit=0.1, p=0.5),
        A.RandomGamma(gamma_limit=(90, 110), p=0.3),
        A.OneOf([
            A.GaussianBlur(blur_limit=(3, 5)),
            A.GaussNoise(std_range=(0.02, 0.05)),
            A.ImageCompression(quality_range=(60, 95)),
        ], p=0.3),
        ToTensorV2()
    ])


def eval_tf(hw):
    h, w = hw
    return A.Compose([A.Lambda(image=shades_of_gray, p=1.0), A.Resize(h, w), ToTensorV2()])


_M = torch.tensor(MEAN).view(1, 3, 1, 1) * 255
_S = torch.tensor(STD).view(1, 3, 1, 1) * 255


def prep(x, dev):
    """uint8/float 0~255 배치 -> GPU 에서 정규화"""
    x = x.to(dev, non_blocking=True).float()
    return ((x - _M.to(dev)) / _S.to(dev)).contiguous(memory_format=torch.channels_last)


def load_table(data_dir):
    d = pd.read_csv(os.path.join(data_dir, 'labels.csv'), encoding='utf-8-sig')
    d['path'] = [os.path.join(data_dir, s, f) for s, f in zip(d.split, d.image_file_name)]
    for i, c in enumerate(VALUE_COLS): d[f'g{i}'] = d[c].astype(int)
    d['is_scalp'] = d['is_scalp'].astype(int)
    assert (d.loc[d.is_scalp == 0, [f'g{i}' for i in range(NT)]] == -1).all().all(), 'negative 의 value 는 -1 이어야 한다'
    return d


class DS(Dataset):
    def __init__(self, df, tf):
        self.p, self.tf = df.path.tolist(), tf
        self.y = df[[f'g{i}' for i in range(NT)]].values.astype(np.int64)
        self.s = df.is_scalp.values.astype(np.float32)

    def __len__(self): return len(self.p)

    def __getitem__(self, i):
        im = cv2.cvtColor(cv2.imread(self.p[i], cv2.IMREAD_COLOR), cv2.COLOR_BGR2RGB)
        return self.tf(image=im)['image'], torch.from_numpy(self.y[i]), torch.tensor(self.s[i])


class MTL(nn.Module):
    """backbone + severity head(NT x out) + scalp head(1)"""
    def __init__(self, name, pretrained, drop_path, out=NC):
        super().__init__()
        self.backbone = timm.create_model(name, pretrained=pretrained, num_classes=0, drop_path_rate=drop_path)
        self.out = out
        self.sev = nn.Linear(self.backbone.num_features, NT * out)
        self.scalp = nn.Linear(self.backbone.num_features, 1)

    def forward(self, x):
        f = self.backbone(x)
        return self.sev(f).view(-1, NT, self.out), self.scalp(f).squeeze(1)


def class_weights(cnt, power, clip_max):
    """역빈도^power, 존재하는 클래스 평균 1 로 정규화 후 [1/clip, clip]"""
    cnt = np.asarray(cnt, dtype=np.float64); present = cnt > 0
    w = np.ones_like(cnt)
    if present.any() and power > 0:
        inv = np.where(present, cnt.sum() / np.maximum(cnt, 1.0), 0.0) ** power
        w = np.where(present, inv / max(inv[present].mean(), 1e-9), 1.0)
        w = np.clip(w, 1.0 / clip_max, clip_max)
    return w.astype(np.float32)


def grade_freq(Y):
    return np.stack([np.bincount(Y[Y[:, k] >= 0, k], minlength=NC) / max(1, (Y[:, k] >= 0).sum()) for k in range(NT)])


def rarity(Y, power=1.0):
    """이미지별 max_k f_k(y_ik)^-power (가장 희소한 등급 기준)"""
    F_ = grade_freq(Y); f = np.where(Y >= 0, F_[np.arange(NT)[None], Y.clip(0)], 1.0)
    return (1.0 / np.maximum(f, 1e-9)).max(1) ** power


def sev_loss(o, y, a, weights=None, ls=0.0):
    """유형별 손실(losses.type_loss)을 유형 간 평균. y=-1(negative / hairmix 의 탈모)은 제외. 유효 표본이 없으면 0"""
    ls_ = []
    for k in range(NT):
        m = y[:, k] >= 0
        if m.any():
            ls_.append(L.type_loss(o[m, k], y[m, k], a.loss, NC, None if weights is None else weights[k],
                                   ls, a.cost_lambda, a.nuls_sigma, a.head, a.gate_weight))
    return torch.stack(ls_).mean() if ls_ else o.sum() * 0.0


def scalp_loss(z, s, w=None, ls=0.0):
    t = s * (1 - ls) + 0.5 * ls if ls > 0 else s
    per = F.binary_cross_entropy_with_logits(z, t, reduction='none')
    return (per * w[s.long()]).mean() if w is not None else per.mean()


@torch.no_grad()
def strong_view(x, a, gen=None):
    """두피 판별 전용 강한 증강 (GPU). x: (B,3,H,W) uint8/float 0~255 -> float 0~255.
    확대 크롭(면적 a.scalp_aug_scale, 종횡비 ±10%) + 상하/좌우 반전 + 밝기/대비/채도 ±c + 채널 이득 ±c/3 + 20% 확률 블러"""
    x = x.float(); B, _, H, W = x.shape; dev = x.device
    U = lambda lo, hi: torch.rand(B, device=dev, generator=gen) * (hi - lo) + lo
    s = U(*a.scalp_aug_scale); r = (W / H) * torch.exp(U(math.log(0.9), math.log(1.1)))
    w = torch.sqrt(s * H * W * r).clamp(max=W); h = (w / r).clamp(max=H)
    x0, y0 = U(0, 1) * (W - w), U(0, 1) * (H - h)
    boxes = torch.stack([torch.arange(B, device=dev, dtype=torch.float32), x0, y0, x0 + w, y0 + h], 1)
    x = roi_align(x, boxes, (H, W), spatial_scale=1.0, sampling_ratio=2, aligned=True)
    fh, fv = U(0, 1) < 0.5, U(0, 1) < 0.5
    x = torch.where(fh[:, None, None, None], x.flip(3), x); x = torch.where(fv[:, None, None, None], x.flip(2), x)
    c = a.scalp_aug_color; v = lambda t: t[:, None, None, None]
    gray = lambda t: (0.299 * t[:, 0:1] + 0.587 * t[:, 1:2] + 0.114 * t[:, 2:3])
    x = x * v(U(1 - c, 1 + c))                                                        # 밝기
    m = gray(x).mean((2, 3), keepdim=True); x = (x - m) * v(U(1 - c, 1 + c)) + m      # 대비
    g = gray(x); x = g + (x - g) * v(U(1 - c, 1 + c))                                 # 채도
    x = x * (1 + (torch.rand(B, 3, 1, 1, device=dev, generator=gen) * 2 - 1) * c / 3)  # 채널 색 이동
    bl = U(0, 1) < 0.2
    if bl.any(): x[bl] = gblur(x[bl], 1.5)
    return x.clamp(0, 255)


def build_optimizer(model, a):
    dec = [p for p in model.parameters() if p.requires_grad and p.ndim > 1]
    nodec = [p for p in model.parameters() if p.requires_grad and p.ndim <= 1]
    return torch.optim.AdamW([{'params': dec, 'weight_decay': a.weight_decay},
                              {'params': nodec, 'weight_decay': 0.0}], lr=a.lr)


def lr_factor(ep, a):
    if ep < a.warmup_epochs: return (ep + 1) / a.warmup_epochs
    total = a.sched_epochs or a.epochs
    t = min(1.0, (ep - a.warmup_epochs) / max(1, total - a.warmup_epochs))
    return 0.5 * (1 + math.cos(math.pi * t))


def qwk(y, p, nc=NC):
    O = np.zeros((nc, nc)); np.add.at(O, (y, p), 1)
    if O.sum() == 0: return 0.0
    i, j = np.indices((nc, nc)); w = ((i - j) ** 2) / ((nc - 1) ** 2 + 1e-9)
    E = np.outer(O.sum(1), O.sum(0)) / O.sum(); den = (w * E).sum()
    return 0.0 if den < 1e-9 else float(1 - (w * O).sum() / den)


def macro_f1(y, p, nc=NC):
    f1s = []
    for k in range(nc):
        tp, fp, fn = int(((y == k) & (p == k)).sum()), int(((y != k) & (p == k)).sum()), int(((y == k) & (p != k)).sum())
        if tp + fn == 0: continue
        pr, rc = tp / (tp + fp) if tp + fp else 0., tp / (tp + fn)
        f1s.append(2 * pr * rc / (pr + rc) if pr + rc else 0.)
    return float(np.mean(f1s)) if f1s else 0.


def task_metrics(y, p):
    return dict(n=int(len(y)), qwk=qwk(y, p), acc=float((y == p).mean()), acc1=float((np.abs(y - p) <= 1).mean()),
                mae=float(np.abs(y - p).mean()), f1=macro_f1(y, p),
                recall=[float(((y == k) & (p == k)).sum() / (y == k).sum()) if (y == k).any() else None for k in range(NC)],
                support=[int((y == k).sum()) for k in range(NC)])


def scalp_metrics(z, s, src):
    """z: 두피 로짓, s: 0/1 정답, src: 소스 이름. 임계 0.5(로짓 0)"""
    pred, y = (z > 0).astype(int), s.astype(int)
    tp, fp = int(((y == 1) & (pred == 1)).sum()), int(((y == 0) & (pred == 1)).sum())
    fn, tn = int(((y == 1) & (pred == 0)).sum()), int(((y == 0) & (pred == 0)).sum())
    rec, spec = tp / max(tp + fn, 1), tn / max(tn + fp, 1)
    pre = tp / max(tp + fp, 1)
    auc = None
    if tp + fn > 0 and tn + fp > 0:
        r = rankdata(z); auc = float((r[y == 1].sum() - (y == 1).sum() * ((y == 1).sum() + 1) / 2) / ((y == 1).sum() * (y == 0).sum()))
    return dict(n=int(len(y)), acc=float((pred == y).mean()), auroc=auc, scalp_recall=rec, scalp_precision=pre,
                neg_recall=spec, f1=float(2 * pre * rec / max(pre + rec, 1e-9)), bal_acc=(rec + spec) / 2,
                per_source={u: dict(n=int((src == u).sum()), acc=float((pred[src == u] == y[src == u]).mean())) for u in sorted(set(src))})


def mean_qwk(m): return float(np.mean([m[t]['qwk'] for t in TYPES]))


def selection_score(sev, sc, w):
    return (mean_qwk(sev) + w * (sc['auroc'] or 0.0)) / (1 + w)


def format_metrics(sev, sc, w, prefix=''):
    lines = [f"{prefix}{t:8s} n={sev[t]['n']:5d}  QWK {sev[t]['qwk']:.3f}  acc {sev[t]['acc']:.3f}  "
             f"±1 {sev[t]['acc1']:.3f}  MAE {sev[t]['mae']:.3f}  F1 {sev[t]['f1']:.3f}" for t in TYPES]
    lines.append(f"{prefix}{'두피판별':8s} n={sc['n']:5d}  acc {sc['acc']:.3f}  AUROC {sc['auroc'] if sc['auroc'] is None else round(sc['auroc'], 4)}  "
                 f"두피 recall {sc['scalp_recall']:.3f}  비두피 recall {sc['neg_recall']:.3f}  F1 {sc['f1']:.3f}")
    lines.append(f"{prefix}{'선택점수':8s} {selection_score(sev, sc, w):.3f}  (mean QWK {mean_qwk(sev):.3f})")
    return '\n'.join(lines)


@torch.no_grad()
def predict(model, dl, dev, aug=None, gen=None):
    """aug 가 있으면(args) 고정 시드 강한 view 로 예측(두피 판별 강건성 평가용)"""
    model.eval(); lo, zs, ys, ss = [], [], [], []
    for x, y, s in dl:
        x = x.to(dev, non_blocking=True)
        if aug is not None: x = strong_view(x, aug, gen)
        with torch.autocast('cuda', dtype=torch.bfloat16):
            o, z = model(prep(x, dev))
        lo.append(o.float().cpu()); zs.append(z.float().cpu()); ys.append(y); ss.append(s)
    return torch.cat(lo), torch.cat(zs), torch.cat(ys), torch.cat(ss)


def decode(lo, loss, head):
    return torch.stack([L.predict(lo[:, k], loss, head) for k in range(NT)], 1)


def evaluate(model, dl, dev, src, a):
    lo, zs, ys, ss = predict(model, dl, dev)
    pr = decode(lo, a.loss, a.head).numpy(); y = ys.numpy()
    sev = {}
    for k, t in enumerate(TYPES):
        m = y[:, k] >= 0                                       # 두피 이미지만(negative 는 -1)
        sev[t] = task_metrics(y[m, k], pr[m, k])
    sc = scalp_metrics(zs.numpy(), ss.numpy(), src)
    return sev, sc, (lo, zs, ys, ss)


class _AugCfg:
    """강건성 평가용 고정 강한 view 설정(모든 실험 동일)"""
    scalp_aug_scale = (0.25, 1.0); scalp_aug_color = 0.3


def r3(o):
    if isinstance(o, float): return round(o, 3)
    if isinstance(o, dict): return {k: r3(v) for k, v in o.items()}
    if isinstance(o, (list, tuple)): return [r3(v) for v in o]
    return o


def main():
    a = get_args(); seed_all(a.seed); dev = 'cuda'
    name = a.name or (L.tag(a.loss, a.cost_lambda, a.nuls_sigma, a.head) + (f'_hairmix_p{a.hair_p:g}' if a.mix == 'hairmix' else '')
                      + ('' if a.seed == 42 else f'_seed{a.seed}'))
    out = os.path.join(a.out_dir, name); os.makedirs(out, exist_ok=True)
    print(f'[run] {name} -> {out}', flush=True)
    df = load_table(a.data_dir)
    sp = {s: df[df.split == s].reset_index(drop=True) for s in ['train', 'val', 'test']}
    if a.max_samples:
        sp = {s: d.sample(min(len(d), a.max_samples), random_state=0).reset_index(drop=True) for s, d in sp.items()}
    print('[data] ' + ', '.join(f"{s} {len(d)} (두피 {int(d.is_scalp.sum())} / 비두피 {int((1 - d.is_scalp).sum())})" for s, d in sp.items()), flush=True)

    kw = dict(num_workers=a.workers, pin_memory=True, prefetch_factor=2)
    tr = sp['train']; two = a.mix != 'none'
    kw_tr = dict(kw, num_workers=max(2, a.workers // 2) if two else a.workers)
    ds_tr = DS(tr, train_tf(a.img_size))
    if a.neg_frac > 0:                                        # 배치 내 negative 비율 고정
        is_s = tr.is_scalp.values.astype(bool); n_s, n_n = is_s.sum(), (~is_s).sum()
        w_eff = np.where(is_s, 1.0, a.neg_frac / (1 - a.neg_frac) * n_s / max(n_n, 1))
        smp = torch.utils.data.WeightedRandomSampler(torch.as_tensor(w_eff, dtype=torch.double), len(tr), replacement=True,
                                                     generator=torch.Generator().manual_seed(a.seed))
        dl_tr = DataLoader(ds_tr, a.batch_size, sampler=smp, drop_last=True, persistent_workers=True, **kw_tr)
        print(f'[sampler] negative 비율 {a.neg_frac:g} 로 가중 복원추출 (자연 비율 {(~is_s).mean():.3f})', flush=True)
    else:
        dl_tr = DataLoader(ds_tr, a.batch_size, shuffle=True, drop_last=True, persistent_workers=True, **kw_tr)
    if two:                                                   # hairmix 의 target: 두피 이미지만, 희소 등급 우선
        scalp_tr = tr[tr.is_scalp == 1].reset_index(drop=True)
        w_bal = rarity(scalp_tr[[f'g{i}' for i in range(NT)]].values, a.bal_power)
        smp_b = torch.utils.data.WeightedRandomSampler(torch.as_tensor(w_bal, dtype=torch.double), 10 ** 8, replacement=True,
                                                       generator=torch.Generator().manual_seed(a.seed + 1))
        dl_bal = DataLoader(DS(scalp_tr, train_tf(a.img_size)), a.batch_size, sampler=smp_b, drop_last=True, persistent_workers=True,
                            **dict(kw, num_workers=max(2, a.workers - kw_tr['num_workers'])))
        it_bal = iter(dl_bal)
        print(f'[mix] hairmix p={a.hair_p:g}: target = 두피 {len(scalp_tr)}장(희소 등급 우선), 탈모 라벨 제외, 두피 source 만 합성', flush=True)
    dl_va = DataLoader(DS(sp['val'], eval_tf(a.img_size)), a.batch_size, **kw)
    dl_te = DataLoader(DS(sp['test'], eval_tf(a.img_size)), a.batch_size, **kw)

    model = MTL(a.model, not a.no_pretrained, a.drop_path, L.out_dim(a.loss, NC, a.head)).to(dev).to(memory_format=torch.channels_last)
    print(f'[model] {a.model}  params={sum(p.numel() for p in model.parameters()) / 1e6:.2f}M  (severity head + scalp head)', flush=True)
    print(f'[loss] severity: {L.describe(a.loss, a.cost_lambda, a.nuls_sigma, a.label_smoothing, a.head, a.gate_weight)}', flush=True)
    print(f'[loss] scalp: BCE x{a.scalp_weight:g}  label smoothing {a.scalp_ls:g}'
          + (f'  + 강한 view(면적 {a.scalp_aug_scale}, 색 ±{a.scalp_aug_color:g})' if a.scalp_aug == 'strong' else ''), flush=True)

    gtr = tr[[f'g{i}' for i in range(NT)]].values
    counts = {t: np.bincount(gtr[gtr[:, k] >= 0, k], minlength=NC).tolist() for k, t in enumerate(TYPES)}
    for t in TYPES: print(f'  train {t:8s} {counts[t]}', flush=True)
    weights, w_scalp = None, None
    if a.class_weight_power > 0:
        w_all = [class_weights(counts[t], a.class_weight_power, a.class_weight_clip) for t in TYPES]
        weights = [torch.tensor(w, device=dev) for w in w_all]
        if a.head == 'hier':
            wg = [class_weights([c[0], sum(c[1:])], a.class_weight_power, a.class_weight_clip) for c in counts.values()]
            ws = [class_weights(c[1:], a.class_weight_power, a.class_weight_clip) for c in counts.values()]
            weights = [{'flat': w, 'gate': torch.tensor(g, device=dev), 'sev': torch.tensor(v, device=dev)} for w, g, v in zip(weights, wg, ws)]
        print(f'[loss] class weight 역빈도^{a.class_weight_power:g} clip {a.class_weight_clip:g}: '
              + ', '.join(f'{t}={[round(float(v), 2) for v in w]}' for t, w in zip(TYPES, w_all)), flush=True)
        cs = [int((tr.is_scalp == 0).sum()), int((tr.is_scalp == 1).sum())]
        w_scalp = torch.tensor(class_weights(cs, a.class_weight_power, a.class_weight_clip), device=dev)
        print(f'[loss] scalp class weight [비두피, 두피] = {[round(float(v), 2) for v in w_scalp]}  (n={cs})', flush=True)
    opt = build_optimizer(model, a)
    base_lr = [g['lr'] for g in opt.param_groups]
    src_va, src_te = sp['val'].source.values, sp['test'].source.values

    def save(path, vm, vs, ep):
        torch.save({'model': model.state_dict(), 'args': vars(a), 'model_name': a.model, 'tasks': TYPES,
                    'val_metrics': vm, 'val_scalp': vs, 'epoch': ep}, path)

    best, best_ep, bad, log = -1e9, 0, 0, []
    ls_ = a.label_smoothing if a.loss == 'ce' else 0.0
    for ep in range(1, a.epochs + 1):
        f = lr_factor(ep - 1, a)
        for g, b in zip(opt.param_groups, base_lr): g['lr'] = b * f
        model.train(); t0, tl, tls, n = time.time(), 0., 0., 0
        for x, y, s in dl_tr:
            y, s, xi = y.to(dev, non_blocking=True), s.to(dev, non_blocking=True), x.to(dev, non_blocking=True)
            if not two:
                x = prep(xi, dev)
            else:
                xb, yb, _ = next(it_bal); xb, yb = xb.to(dev, non_blocking=True), yb.to(dev, non_blocking=True).clone()
                comp, _ = hair_composite(xi, xb)
                sel = (torch.rand(len(y), device=dev) < a.hair_p) & (s > 0.5)      # 두피 source 만 합성
                x = prep(torch.where(sel[:, None, None, None], comp, xi.float()), dev)
                yb[:, HAIR_IDX] = -1                                               # 털이 섞여 탈모 라벨은 정의 안 됨
                y = torch.where(sel[:, None], yb, y)                               # 두피 여부는 그대로(합성도 두피=1)
            if a.scalp_aug == 'strong':                                           # 두피 판별 전용 강한 view(원본 이미지 기준)
                xs = prep(strong_view(xi, a), dev); B = len(y)
                with torch.autocast('cuda', dtype=torch.bfloat16):
                    o, z = model(torch.cat([x, xs]))
                o, z, zs = o[:B], z[:B], z[B:]
                l_sc = 0.5 * (scalp_loss(z.float(), s, w_scalp, a.scalp_ls) + scalp_loss(zs.float(), s, w_scalp, a.scalp_ls))
            else:
                with torch.autocast('cuda', dtype=torch.bfloat16):
                    o, z = model(x)
                l_sc = scalp_loss(z.float(), s, w_scalp, a.scalp_ls)
            l_sev = sev_loss(o.float(), y, a, weights, ls_)
            loss = a.scalp_weight * l_sc + l_sev
            opt.zero_grad(set_to_none=True); loss.backward()
            nn.utils.clip_grad_norm_(model.parameters(), a.grad_clip)
            opt.step(); tl += loss.item() * len(y); tls += l_sc.item() * len(y); n += len(y)
        vm, vs, (vlo, vz, vys, vss) = evaluate(model, dl_va, dev, src_va, a)
        val_loss = float(sev_loss(vlo, vys, a)) + a.scalp_weight * float(scalp_loss(vz, vss))
        score, tr_loss = selection_score(vm, vs, a.scalp_select_weight), tl / n
        print(f"[ep {ep:3d}/{a.epochs}] train {tr_loss:.3f} (scalp {tls / n:.3f})  val loss {val_loss:.3f}  val sel {score:.3f}  mean QWK {mean_qwk(vm):.3f}  "
              f"scalp acc {vs['acc']:.4f}  lr {opt.param_groups[0]['lr']:.3e}  {time.time() - t0:.0f}s", flush=True)
        print(format_metrics(vm, vs, a.scalp_select_weight, prefix='    '), flush=True)
        rec = dict(epoch=ep, train_loss=tr_loss, train_scalp_loss=tls / n, val_loss=val_loss, val_sel=score, val_qwk=mean_qwk(vm),
                   val_acc=float(np.mean([vm[t]['acc'] for t in TYPES])), val_f1=float(np.mean([vm[t]['f1'] for t in TYPES])),
                   scalp_acc=vs['acc'], scalp_auroc=vs['auroc'], scalp_recall=vs['scalp_recall'], neg_recall=vs['neg_recall'],
                   lr=opt.param_groups[0]['lr'], sec=time.time() - t0)
        rec.update({f'qwk_{t}': vm[t]['qwk'] for t in TYPES})
        log.append({k: (round(v, 4) if k != 'lr' and isinstance(v, float) else v) for k, v in rec.items()})
        pd.DataFrame(log).to_csv(os.path.join(out, 'log.csv'), index=False, float_format='%.4f')
        save(os.path.join(out, 'last.pt'), vm, vs, ep)
        if score > best + a.min_delta:
            best, best_ep, bad = score, ep, 0
            save(os.path.join(out, 'best.pt'), vm, vs, ep)
            print(f'    -> best 갱신 (ep {ep}, {best:.3f})', flush=True)
        else:
            bad += 1
            if a.patience > 0 and bad >= a.patience:
                print(f'[early stop] 선택 점수가 {a.patience} 에폭 동안 {a.min_delta:g} 이상 개선 없음 (best ep {best_ep}, {best:.3f})', flush=True)
                break

    if not os.path.isfile(os.path.join(out, 'best.pt')):
        sys.exit('[에러] best.pt 가 없다 — 한 에폭도 완주하지 못했다.')
    ck = torch.load(os.path.join(out, 'best.pt'), map_location=dev, weights_only=False)
    model.load_state_dict(ck['model'])
    res = {}
    for split, dl, d in [('val', dl_va, sp['val']), ('test', dl_te, sp['test'])]:
        sev, sc, (lo, zs, ys, ss) = evaluate(model, dl, dev, d.source.values, a); res[split] = dict(severity=sev, scalp=sc)
        pr = torch.stack([L.probs(lo[:, k], a.loss, a.head) for k in range(NT)], 1).numpy()
        pd_ = decode(lo, a.loss, a.head).numpy()
        o = pd.DataFrame({'image_file_name': d.image_file_name, 'source': d.source, 'is_scalp': ss.numpy().astype(int),
                          'scalp_logit': zs.numpy(), 'scalp_prob': torch.sigmoid(zs).numpy(), 'scalp_pred': (zs > 0).int().numpy()})
        for k, t in enumerate(TYPES):
            o[f'{t}_grade'] = ys[:, k].numpy(); o[f'{t}_pred'] = pd_[:, k]
            for c in range(NC): o[f'{t}_p{c}'] = pr[:, k, c]
        o.to_csv(os.path.join(out, f'pred_{split}.csv'), index=False, float_format='%.4f')
        _, zs_a, _, ss_a = predict(model, dl, dev, aug=_AugCfg(), gen=torch.Generator(device=dev).manual_seed(1234))
        res[split]['scalp_aug'] = scalp_metrics(zs_a.numpy(), ss_a.numpy(), d.source.values)
        if split == 'test':
            print(f"\n=== TEST (best ep{ck['epoch']})  선택점수 {selection_score(sev, sc, a.scalp_select_weight):.3f} ===", flush=True)
            print(format_metrics(sev, sc, a.scalp_select_weight, prefix='  '), flush=True)
            sa = res['test']['scalp_aug']
            print(f"  [강한 view 강건성] 두피판별 acc {sa['acc']:.3f}  AUROC {sa['auroc']}  두피 recall {sa['scalp_recall']:.3f}  비두피 recall {sa['neg_recall']:.3f}", flush=True)
            print('  소스별 두피 판별 정확도: ' + ', '.join(f"{k} {v['acc']:.3f}(n={v['n']})" for k, v in sc['per_source'].items()), flush=True)
    json.dump(r3({'epoch': ck['epoch'], 'val': res['val'], 'test': res['test'], 'val_score': best,
                  'test_score': selection_score(res['test']['severity'], res['test']['scalp'], a.scalp_select_weight),
                  'train_counts': counts, 'args': vars(a)}),
              open(os.path.join(out, 'test_report.json'), 'w'), ensure_ascii=False, indent=2)
    print(f'\n완료 -> {out}', flush=True)


if __name__ == '__main__':
    main()
