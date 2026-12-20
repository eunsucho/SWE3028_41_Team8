#!/bin/bash
# 두피 판별 + 중증도 MTL 학습 큐. 실행하면 백그라운드(setsid+nohup)로 전환되어 VSCode/SSH 를 닫아도 계속 돈다.
#   ./run.sh                              # 기본 큐(base_ce cost_nuls_l2_s0.8 hairmix_p0.5) 순차 실행. 이미 test_report.json 이 있으면 건너뜀
#   EXPS="hairmix_p0.5" ./run.sh          # 일부만
#   EXPS="cost_nuls_l2_s0.8" ./run.sh --epochs 2 --max-samples 2000     # 추가 인자는 train.py 로 그대로 전달(스모크 테스트)
#   tail -f logs/train.log ; kill -- -$(cat logs/run.pid)
# 실험 정의는 아래 ARGS. 새 조합은 한 줄 추가하면 된다(예: [cost_corn_l2]="--loss corn --cost-lambda 2").
COMMON="--model pvt_v2_b0 --img-size 480 640 --epochs 100 --sched-epochs 50 --batch-size 32 --lr 1e-4 --weight-decay 1e-5
        --warmup-epochs 3 --class-weight-power 0.5 --drop-path 0.1 --grad-clip 1.0 --patience 10 --min-delta 0.003
        --scalp-weight 1.0 --workers ${WORKERS:-6} --seed 42"      # ARGS 의 --seed 등이 뒤에 와서 덮어쓴다
declare -A ARGS=(
  # --- 기본 mtl (비용행렬 없음) ---
  [base_ce]="--loss ce"
  [base_nuls_s0.8]="--loss nuls --nuls-sigma 0.8"
  [base_corn]="--loss corn"
  # --- cost 손실 (base 손실 + 비용행렬 sq 정칙화) ---
  [cost_ce_l1]="--loss ce --cost-lambda 1"
  [cost_nuls_l2_s0.8]="--loss nuls --nuls-sigma 0.8 --cost-lambda 2"      # cls_multitask 최고 val 설정
  [cost_corn_l1]="--loss corn --cost-lambda 1"
  # --- taek2 hairmix_p0.5: cost_nuls_l2_s0.8 + 털 보존 합성 (두피 source 에만 적용) ---
  [hairmix_p0.5]="--loss nuls --nuls-sigma 0.8 --cost-lambda 2 --mix hairmix --hair-p 0.5"
  [hairmix_p0.3]="--loss nuls --nuls-sigma 0.8 --cost-lambda 2 --mix hairmix --hair-p 0.3"
  # --- 두피 판별 강건화: 두피 판별 전용 강한 view(확대 0.25~1.0, 색 ±30%) + scalp 가중 0.1 + label smoothing 0.1 ---
  [hairmix_p0.5_scalpaug]="--loss nuls --nuls-sigma 0.8 --cost-lambda 2 --mix hairmix --hair-p 0.5 --scalp-aug strong --scalp-weight 0.1 --scalp-ls 0.1"
  # --- 두피 판별 변형 ---
  [hairmix_p0.5_neg0.5]="--loss nuls --nuls-sigma 0.8 --cost-lambda 2 --mix hairmix --hair-p 0.5 --neg-frac 0.5"
)
EXPS="${EXPS:-base_ce cost_nuls_l2_s0.8 hairmix_p0.5}"

SELF="$(cd "$(dirname "$0")" && pwd)/$(basename "$0")"
cd "$(dirname "$SELF")"; mkdir -p logs runs
export NO_ALBUMENTATIONS_UPDATE=1
if [ -z "$RUN_BG" ]; then
  if [ -f logs/run.pid ] && kill -0 "$(cat logs/run.pid)" 2>/dev/null; then echo "이미 실행 중 (PID $(cat logs/run.pid))"; exit 1; fi
  RUN_BG=1 EXPS="$EXPS" setsid nohup "$SELF" "$@" > logs/train.log 2>&1 < /dev/null &
  echo $! > logs/run.pid; echo "백그라운드 시작 PID $!  (로그: $(pwd)/logs/train.log)"; exit 0
fi
echo "시작 $(date '+%F %T')  EXPS=$EXPS"
for e in $EXPS; do
  if [ -z "${ARGS[$e]+x}" ]; then echo "[에러] 정의되지 않은 실험: $e"; continue; fi
  if [ -f "runs/$e/test_report.json" ]; then echo "[skip] $e (완료됨)"; continue; fi
  echo "=== $e  $(date '+%F %T') ==="
  for try in 1 2 3; do                                   # 간헐적 세그폴트(pin_memory 등) 대비 재시도
    python train.py $COMMON --name "$e" ${ARGS[$e]} "$@" > "logs/$e.log" 2>&1 && break
    echo "[retry] $e 실패(시도 $try) $(date '+%F %T')"; cp "logs/$e.log" "logs/$e.fail$try.log"; rm -rf "runs/$e"
  done
  tail -12 "logs/$e.log"
done
python summarize.py || true
echo "끝 $(date '+%F %T')"
