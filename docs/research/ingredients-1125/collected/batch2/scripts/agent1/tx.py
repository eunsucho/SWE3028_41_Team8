# 캐시된 HTML에서 키워드 주변 텍스트 출력. 사용: py -I tx.py CACHEKEY 키워드 [앞] [뒤]
import sys, os, re
sys.stdout.reconfigure(encoding="utf-8", errors="replace")
sys.path.insert(0, r"C:\Users\eunsu\Desktop\2026\dupilog\docs\research\ingredients-1125\collected\scripts")
os.environ.setdefault("SCRATCH", r"C:\Users\eunsu\AppData\Local\Temp\claude\317ed082855200cd\469bbbed-a62e-4845-b5b5-4cf2073d4cb2\scratchpad\agent1")
import fetch
k, kw = sys.argv[1], sys.argv[2]
a = int(sys.argv[3]) if len(sys.argv) > 3 else 100
b = int(sys.argv[4]) if len(sys.argv) > 4 else 2500
t = fetch.text_of(open(os.path.join(fetch.SCRATCH, "cache", k + ".html"), encoding="utf-8").read())
for m in list(re.finditer(kw, t))[:3]:
    print("-----@", m.start()); print(t[max(0, m.start() - a): m.start() + b])
