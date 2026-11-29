import type { ImageSourcePropType } from 'react-native';

import type { SpotKey } from './spots';

// 자리별 머리 그림 (Figma 19쪽 "자리 그림" 382:61~382:85 원본 1024px → 512px, 흰 바탕).
// 촬영 흐름(C0 고르기 · C1 다음 자리 · C2 다 찍음)과 촬영 가이드에서 쓴다.
export const SPOT_ART: Record<SpotKey, ImageSourcePropType> = {
  crown: require('../../assets/guide/heads/crown.png'),
  front: require('../../assets/guide/heads/front.png'),
  left: require('../../assets/guide/heads/left.png'),
  right: require('../../assets/guide/heads/right.png'),
  back: require('../../assets/guide/heads/back.png'),
};
