import { Image } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import type { ChangeType } from '@/data';

/** 바꾼 것 그림: 샴푸 병 · 세럼 · 드라이어 · 메모. 온보딩의 보라 샴푸 병과 같은 그림체. height = 그림 높이 */
export function ChangeProp({ type, height }: { type: ChangeType; height: number }) {
  if (type === 'shampoo') {
    return <Image source={require('../../../assets/onboarding/bottle.png')} style={{ height, width: height * 0.506 }} resizeMode="contain" accessibilityIgnoresInvertColors />;
  }
  if (type === 'add_product') {
    return (
      <Svg width={height * 0.5} height={height} viewBox="0 0 100 200">
        <Defs><LinearGradient id="cpA" x1="0" y1="0" x2="1" y2="0"><Stop offset="0" stopColor="#8BD0F7" /><Stop offset="1" stopColor="#5BB2E8" /></LinearGradient></Defs>
        <Path d="M37 44 C35 14 41 2 50 2 C59 2 65 14 63 44Z" fill="#FFFFFF" />
        <Path d="M55 8 C60 14 61 28 60 44 H63 C65 18 61 8 55 8Z" fill="#E3DEF6" />
        <Rect x="30" y="42" width="40" height="30" rx="7" fill="#FFFFFF" /><Rect x="58" y="42" width="12" height="30" rx="6" fill="#E3DEF6" />
        <Rect x="7" y="70" width="86" height="128" rx="26" fill="url(#cpA)" />
        <Path d="M18 112 V100 C18 89 25 82 35 81" stroke="#FFFFFF" strokeOpacity={0.6} strokeWidth="7" strokeLinecap="round" fill="none" />
        <Rect x="19" y="116" width="62" height="56" rx="11" fill="#EAF6FE" />
        <Path d="M50 127 C58 138 61 143 61 149 A11 11 0 0 1 39 149 C39 143 42 138 50 127Z" fill="#6EC1F2" />
      </Svg>
    );
  }
  if (type === 'habit') {
    return (
      <Svg width={height} height={height} viewBox="0 0 200 200">
        <Defs><LinearGradient id="cpB" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#FFDA4A" /><Stop offset="1" stopColor="#FFC800" /></LinearGradient></Defs>
        <G stroke="#FFFFFF" strokeWidth="7" strokeLinecap="round" fill="none"><Path d="M2 50 H24" /><Path d="M10 72 H26" /><Path d="M2 94 H24" /></G>
        <Path d="M112 100 H148 L140 186 C139 194 134 198 127 198 H119 C111 198 107 193 108 186Z" fill="#F2B600" />
        <Rect x="114" y="124" width="15" height="30" rx="7" fill="#FFF3C4" />
        <Path d="M50 40 L112 24 C160 16 194 38 194 72 C194 106 160 128 112 120 L50 104Z" fill="url(#cpB)" />
        <Rect x="36" y="34" width="20" height="76" rx="9" fill="#FFFFFF" />
        <Path d="M78 48 L108 40" stroke="#FFFFFF" strokeOpacity={0.65} strokeWidth="7" strokeLinecap="round" />
        <Circle cx="148" cy="72" r="24" fill="#FFF3C4" /><Circle cx="148" cy="72" r="11" fill="#F2B600" />
      </Svg>
    );
  }
  return (
    <Svg width={height * 0.8} height={height} viewBox="0 0 160 200">
      <Rect x="6" y="14" width="148" height="184" rx="24" fill="#FF8FB1" />
      <Rect x="20" y="34" width="120" height="148" rx="14" fill="#FFFFFF" />
      <Rect x="52" y="2" width="56" height="32" rx="14" fill="#FFFFFF" /><Rect x="62" y="12" width="36" height="12" rx="6" fill="#FFD3E0" />
      <G stroke="#FFC2D4" strokeWidth="9" strokeLinecap="round"><Path d="M40 72 H120" /><Path d="M40 100 H120" /><Path d="M40 128 H88" /></G>
    </Svg>
  );
}
