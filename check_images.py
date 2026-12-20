"""실제 장비 사진 점검: 모델의 두피 판별이 반전/밝기/확대에 흔들리는지 + 유형별 기댓값 점수(보정 전)의 반복 촬영 일관성.
사용) python check_images.py runs/hairmix_p0.5_scalpaug/best.pt ../sample_user5
"""
import sys, glob, os, numpy as np, torch, cv2
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import train as T, losses as L

ckpt, folder = sys.argv[1], sys.argv[2]
ck = torch.load(ckpt, map_location='cuda', weights_only=False); a = ck['args']
m = T.MTL(a['model'], False, 0.0, L.out_dim(a['loss'], T.NC, a['head'])).cuda().to(memory_format=torch.channels_last)
m.load_state_dict(ck['model']); m.eval(); tf = T.eval_tf(a['img_size'])


def run(ims):
    x = torch.stack([tf(image=im)['image'] for im in ims])
    with torch.no_grad(), torch.autocast('cuda', dtype=torch.bfloat16):
        o, z = m(T.prep(x, 'cuda'))
    return torch.softmax(o.float(), -1).cpu().numpy(), torch.sigmoid(z.float()).cpu().numpy()


def variants(im):
    H, W = im.shape[:2]
    v = {'원본': im, '좌우반전': im[:, ::-1].copy(), '상하반전': im[::-1].copy(), '블러': cv2.GaussianBlur(im, (0, 0), 1.5),
         '밝기-15%': np.clip(im * 0.85, 0, 255).astype(np.uint8), '밝기+10%': np.clip(im * 1.1, 0, 255).astype(np.uint8)}
    for nm, (y0, x0) in {'2x좌상': (0, 0), '2x우상': (0, W // 2), '2x좌하': (H // 2, 0), '2x우하': (H // 2, W // 2)}.items():
        v[nm] = cv2.resize(im[y0:y0 + H // 2, x0:x0 + W // 2], (W, H), interpolation=cv2.INTER_CUBIC)
    return v


files = sorted(glob.glob(os.path.join(folder, '*.jpg')) + glob.glob(os.path.join(folder, '*.png')))
print(f'[model] {ckpt} (ep {ck["epoch"]})')
allp = []
for f in files:
    im = cv2.cvtColor(cv2.imread(f), cv2.COLOR_BGR2RGB); v = variants(im)
    _, ps = run(list(v.values())); allp.append(ps)
    print(f'{os.path.basename(f):10s} ' + '  '.join(f'{k} {p:.3f}' for k, p in zip(v, ps)))
allp = np.array(allp)
print(f'\n두피 확률: 원본 최소 {allp[:, 0].min():.3f} | 전체 변형 최소 {allp.min():.3f} | 0.5 미만 비율 {(allp < 0.5).mean():.2f} '
      f'(원본 {(allp[:, 0] < 0.5).mean():.2f}, 반전·밝기·블러 {(allp[:, 1:6] < 0.5).mean():.2f}, 2x확대 {(allp[:, 6:] < 0.5).mean():.2f})')
p, _ = run([cv2.cvtColor(cv2.imread(f), cv2.COLOR_BGR2RGB) for f in files])
E = p @ np.arange(4)
print('\n유형별 기댓값(보정 전, 0~3) / 반복 촬영 SD / argmax 등급')
for k, t in enumerate(T.TYPES):
    print(f'  {t:8s} ' + ' '.join(f'{e:.2f}' for e in E[:, k]) + f'   SD {E[:, k].std(ddof=1):.3f}   등급 {p[:, k].argmax(1).tolist()}')
