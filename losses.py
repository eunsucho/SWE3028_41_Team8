"""손실 선택: base 손실(ce | nuls | corn) + 선택적 비용행렬 정칙화(sq).

  ce    클래스 가중 CE (+ label smoothing).                       헤드 K-로짓 softmax, argmax 예측
  nuls  Non-Uniform Label Smoothing (Galdran 2020): 정답 one-hot 을 등급 축 가우시안(--nuls-sigma)으로
        퍼뜨린 분포에 대한 CE. 이웃 등급에 확률을 더 줘서 먼 등급 오답을 더 벌한다(label smoothing 은 쓰지 않음).
                                                                  헤드 K-로짓 softmax, argmax 예측
  corn  CORN(Conditional Ordinal Regression): i 번째 이진 문제는 '등급>=i' 표본으로 '등급>i ?' 를 학습.
                                                                  헤드 K-1 로짓, 누적곱>0.5 개수 = 예측 등급
  + cost(--cost-lambda > 0)  Galdran et al. (paper_1508) eq.2:  L = L_base + lambda * <p, M[y,:]>,  M_ij=(i-j)^2
        p 는 등급 확률(ce/nuls: softmax, corn: 누적곱으로 만든 등급 확률). 0 이면 끈다(= 순수 base 손실).

클래스 가중 w[y] 는 모든 항에 곱한다(corn 은 각 이진 문제에 표본별로 곱함).

헤드 구조(--head):
  flat  유형마다 위 base 손실 헤드 하나로 0~3 을 바로 분류.
  hier  유형마다 헤드 2개: gate(로짓 1개, none(0) vs 나머지(1~3) BCE) + severity(위 base 손실로 1~3 의 3등급 분류).
        severity 손실은 정답이 1~3 인 표본에만 걸고, 학습 손실 = gate_weight * gate + severity.
        예측: P(나머지) <= 0.5 면 0, 아니면 1 + severity 예측.  등급 확률: [1-g, g * p_sev].
        cost 항은 이 4등급 확률로 모든 표본에 건다(0 과 3 을 헷갈리는 것도 벌한다).
"""
import torch
import torch.nn.functional as F

LOSSES = ('ce', 'nuls', 'corn')
HEADS = ('flat', 'hier')
_M = {}


def out_dim(loss, nc, head='flat'):
    """유형당 헤드 출력 차원: flat = corn 이면 K-1 아니면 K, hier = gate 1 + severity(K-1 등급) 차원."""
    if head == 'hier':
        return 1 + out_dim(loss, nc - 1)
    return nc - 1 if loss == 'corn' else nc


def class_probs(logits):
    """(B, K-1) CORN 로짓 -> (B, K) 등급 확률 (누적곱 c_k=P(y>=k), p_k=c_k-c_{k+1})."""
    c = torch.cumprod(torch.sigmoid(logits), dim=1)
    cum = torch.cat([torch.ones_like(c[:, :1]), c, torch.zeros_like(c[:, :1])], dim=1)
    return cum[:, :-1] - cum[:, 1:]


def _probs(logits, loss):
    return class_probs(logits) if loss == 'corn' else F.softmax(logits, dim=1)


def _predict(logits, loss):
    if loss == 'corn':
        return (torch.cumprod(torch.sigmoid(logits), dim=1) > 0.5).sum(dim=1)
    return logits.argmax(1)


def probs(logits, loss, head='flat'):
    """한 유형 로짓 (B, out) -> 등급 확률 (B, K)"""
    logits = logits.float()
    if head == 'hier':
        g = torch.sigmoid(logits[:, :1])
        return torch.cat([1 - g, g * _probs(logits[:, 1:], loss)], dim=1)
    return _probs(logits, loss)


def predict(logits, loss, head='flat'):
    """한 유형 로짓 (B, out) -> 예측 등급 (B,)"""
    logits = logits.float()
    if head == 'hier':
        return (logits[:, 0] > 0).long() * (1 + _predict(logits[:, 1:], loss))
    return _predict(logits, loss)


def cost_matrix(nc):
    if nc not in _M:
        idx = torch.arange(nc, dtype=torch.float32)
        _M[nc] = (idx[:, None] - idx[None, :]) ** 2          # sq: M_ij = (i-j)^2
    return _M[nc]


def _wmean(per_sample, y, weight):
    if weight is not None:
        per_sample = per_sample * weight[y]
    return per_sample.mean()


def corn_loss(logits, y, nc, weight=None):
    total, n = logits.new_zeros(()), 0
    for i in range(nc - 1):
        mask = y > (i - 1)
        cnt = int(mask.sum())
        if cnt == 0:
            continue
        w = weight[y[mask]] if weight is not None else None
        total = total + F.binary_cross_entropy_with_logits(
            logits[mask, i], (y[mask] > i).float(), weight=w, reduction='sum')
        n += cnt
    return total / max(n, 1)


def nuls_target(y, nc, sigma):
    """one-hot 을 등급 축 가우시안으로 퍼뜨린 분포 (B, K), 행 합 1"""
    d = torch.arange(nc, device=y.device)[None, :] - y[:, None]
    t = torch.exp(-(d.float() ** 2) / (2 * sigma ** 2))
    return t / t.sum(1, keepdim=True)


def base_loss(logits, y, loss, nc, weight=None, ls=0., sigma=1.):
    if loss == 'ce':
        return F.cross_entropy(logits, y, weight=weight, label_smoothing=ls)
    if loss == 'nuls':
        return _wmean(-(nuls_target(y, nc, sigma) * F.log_softmax(logits, dim=1)).sum(1), y, weight)
    return corn_loss(logits, y, nc, weight)


def type_loss(logits, y, loss, nc, weight=None, ls=0., lam=0., sigma=1., head='flat', gate_weight=1.):
    """한 유형의 손실. logits (B, out_dim) float, y (B,) 0..nc-1.
    weight: flat 이면 (K,) 텐서, hier 이면 {'flat': (K,), 'gate': (2,), 'sev': (K-1,)} (없으면 None)."""
    w = weight if not isinstance(weight, dict) else weight.get('flat')
    if head == 'hier':
        wg = weight.get('gate') if isinstance(weight, dict) else None
        ws = weight.get('sev') if isinstance(weight, dict) else None
        pos = (y > 0).long()
        total = gate_weight * _wmean(F.binary_cross_entropy_with_logits(logits[:, 0], pos.float(), reduction='none'), pos, wg)
        m = pos.bool()
        if m.any():
            total = total + base_loss(logits[m, 1:], y[m] - 1, loss, nc - 1, ws, ls, sigma)
    else:
        total = base_loss(logits, y, loss, nc, w, ls, sigma)
    if lam > 0:
        p = probs(logits, loss, head)
        total = total + lam * _wmean((p * cost_matrix(nc).to(p.device)[y]).sum(1), y, w)
    return total


def tag(loss, lam, sigma, head='flat'):
    """실험 경로 '<그룹>/<세부>': 그룹 = cost_<loss> (비용항 없으면 base_<loss>, hier 헤드는 앞에 hier_),
    세부 = l<lambda>[_s<sigma>] (nuls 만 _s<sigma>, 둘 다 없으면 default). 예: cost_ce/l1, cost_nuls/l5_s0.6"""
    g = f'cost_{loss}' if lam > 0 else f'base_{loss}'
    leaf = '_'.join(([f'l{lam:g}'] if lam > 0 else []) + ([f's{sigma:g}'] if loss == 'nuls' else [])) or 'default'
    return f"{'hier_' if head == 'hier' else ''}{g}/{leaf}"


def describe(loss, lam, sigma, ls, head='flat', gate_weight=1.):
    base = {'ce': f'CE(label smoothing {ls:g}), 헤드 K-로짓 softmax',
            'nuls': f'NULS(가우시안 sigma={sigma:g}), 헤드 K-로짓 softmax',
            'corn': 'CORN, 헤드 K-1 로짓'}[loss]
    if head == 'hier':
        base = f'hier: gate(none vs 1~3, BCE x{gate_weight:g}) + severity(1~3) {base}'
    return base + (f' + {lam:g} * <p, M[y]>  M=(i-j)^2' if lam > 0 else '  (비용행렬 없음)')
