import { Image, type ImageStyle, type StyleProp } from 'react-native';

import type { ChangeType } from '@/data';
import { CHARACTER_OF } from '@/domain/symptoms';
import type { ScalpType } from '@/domain/scalpType';

// Figma에서 내보낸 그림. 배경은 투명.
const CHAR = {
  oily: require('../../assets/char/oily.png'),
  dry: require('../../assets/char/dry.png'),
  sensitive: require('../../assets/char/sensitive.png'),
  dandruff: require('../../assets/char/dandruff.png'),
  normal: require('../../assets/char/normal.png'),
  seborrheic: require('../../assets/char/seborrheic.png'),
  dry_oily: require('../../assets/char/dry_oily.png'),
  dandruff_sensitive: require('../../assets/char/dandruff_sensitive.png'),
} as const;

export const ILLUS = {
  shampoo: require('../../assets/illus/shampoo.png'),
  dryer: require('../../assets/illus/dryer.png'),
  dropper: require('../../assets/illus/dropper.png'),
  pharmacy: require('../../assets/illus/pharmacy.png'),
  stethoscope: require('../../assets/illus/stethoscope.png'),
} as const;

/** 해보기 종류별 그림: 샴푸 → 샴푸 병, 습관 → 드라이어, 제품 추가·기타 → 세럼 병 */
export const ILLUS_OF: Record<ChangeType, keyof typeof ILLUS> = {
  shampoo: 'shampoo',
  habit: 'dryer',
  add_product: 'dropper',
  custom: 'dropper',
};

export function Character({ type, size = 160, style }: { type: ScalpType | null | undefined; size?: number; style?: StyleProp<ImageStyle> }) {
  const key = CHARACTER_OF[type ?? 'normal'] as keyof typeof CHAR;
  return <Image source={CHAR[key]} style={[{ width: size, height: size }, style]} resizeMode="contain" accessibilityIgnoresInvertColors />;
}

export function Illustration({ name, size = 240, style }: { name: keyof typeof ILLUS; size?: number; style?: StyleProp<ImageStyle> }) {
  return <Image source={ILLUS[name]} style={[{ width: size, height: size }, style]} resizeMode="contain" accessibilityIgnoresInvertColors />;
}
