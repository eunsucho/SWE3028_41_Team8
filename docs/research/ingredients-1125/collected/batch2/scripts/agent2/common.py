# agent2 공통: 지난 수집 스크립트(collected/scripts/fetch.py)를 그대로 쓰되 캐시는 agent2 스크래치에 둔다.
# robots.txt(*, Claude-User, ClaudeBot, anthropic-ai) 확인, 도메인당 3.5초 간격, 우회 없음.
import os, sys
# py -I 는 PYTHONIOENCODING을 무시하므로 직접 UTF-8로 맞춘다.
sys.stdout.reconfigure(encoding="utf-8")
sys.stderr.reconfigure(encoding="utf-8")
os.environ.setdefault("SCRATCH", r"C:\Users\eunsu\AppData\Local\Temp\claude\317ed082855200cd\469bbbed-a62e-4845-b5b5-4cf2073d4cb2\scratchpad\agent2")
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.normpath(os.path.join(HERE, "..", "..", "..", "scripts")))
import fetch  # noqa: E402
