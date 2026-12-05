import { useEffect, useState } from 'react';

import { Doppel, type Expression } from '@/components/Doppel';
import { HAIR_OF } from '@/components/doppel/shapes';
import { backend } from '@/data';
import type { ScalpType } from '@/domain/scalpType';
import { displayDegrees, isSevere } from '@/domain/symptoms';

/** 촬영 화면 아래의 내 두플갱어: 마지막 결과의 유형 머리. 아직 결과가 없으면 하얀 두플갱어 */
export function MyDoppel({ width, expr }: { width: number; expr: Expression }) {
  // undefined = 읽는 중
  const [me, setMe] = useState<{ type: ScalpType; greasy: boolean } | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    backend.listObservations(10).then((list) => {
      const o = list.find((x) => x.status === 'done' && x.result);
      return o?.result ? { type: o.result.scalp_type ?? 'normal', greasy: isSevere(displayDegrees(o.result).oil) } : null;
    }).catch(() => null).then((r) => { if (alive) setMe(r); });
    return () => { alive = false; };
  }, []);
  if (me === undefined) return null;
  const hair = me ? HAIR_OF[me.type] : null;
  return (
    <Doppel width={width} blank={!me} expr={expr} hair={me?.greasy ? 'droop' : (hair?.style ?? null)} colors={hair?.colors}
      snow={me?.type === 'dandruff'} blush={me?.type === 'sensitive' || me?.type === 'seborrheic'} shadow={0.3} />
  );
}
