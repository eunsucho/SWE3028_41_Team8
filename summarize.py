"""runs/*/test_report.json -> results.md (실험 비교표)"""
import glob, json, os
HERE = os.path.dirname(os.path.abspath(__file__))
rows = []
for f in sorted(glob.glob(os.path.join(HERE, 'runs', '**', 'test_report.json'), recursive=True)):
    d = json.load(open(f)); n = os.path.relpath(os.path.dirname(f), os.path.join(HERE, 'runs'))
    sev, sc = d['test']['severity'], d['test']['scalp']
    rows.append((n, d['epoch'], d['val_score'], sum(v['qwk'] for v in sev.values()) / len(sev),
                 sum(v['f1'] for v in sev.values()) / len(sev), sc['acc'], sc['auroc'], sc['scalp_recall'], sc['neg_recall'], d['test'].get('scalp_aug')))
L = ['| 실험 | best ep | val 선택점수 | test mean QWK | test mean F1 | 두피판별 acc | AUROC | 두피 recall | 비두피 recall | 강한view 두피/비두피 recall |', '|---|---|---|---|---|---|---|---|---|---|']
for r in rows:
    aug = f"{r[9]['scalp_recall']:.3f} / {r[9]['neg_recall']:.3f}" if r[9] else '-'
    L.append(f'| {r[0]} | {r[1]} | {r[2]:.3f} | {r[3]:.3f} | {r[4]:.3f} | {r[5]:.4f} | {r[6]} | {r[7]:.3f} | {r[8]:.3f} | {aug} |')
open(os.path.join(HERE, 'results.md'), 'w').write('\n'.join(L) + '\n'); print('\n'.join(L))
