// 미용실 모드: S1에서 "오늘 두피 찍기"를 누른 손님을 촬영이 끝날 때까지 기억해 둔다 (ADR 0014).
// 앱을 껐다 켜면 잊어도 된다 (S2에서 번호를 다시 적으면 됨) → 저장소 없이 모듈 상태로.
export type PendingClient = { id: string | null; phone: string; name: string | null };

let pending: PendingClient | null = null;

export function setPendingClient(c: PendingClient | null): void {
  pending = c;
}

export function pendingClient(): PendingClient | null {
  return pending;
}

/** S2에서 보내기를 마치면 비운다 */
export function clearPendingClient(): void {
  pending = null;
}
