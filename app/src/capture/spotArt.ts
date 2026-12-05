import type { ImageSourcePropType } from 'react-native';

import type { SpotKey } from './spots';

// 자리별 머리 그림 (Figma 29번, 12/4). 600px 투명 바탕, 하얀 점 = 찍을 자리. 오른쪽은 왼쪽을 뒤집은 그림.
// 왼쪽 자리는 코가 화면 왼쪽을 보는 그림이다 (그래야 왼쪽 귀가 보인다).
export const SPOT_ART: Record<SpotKey, ImageSourcePropType> = {
  crown: require('../../assets/guide/heads/crown.png'),
  front: require('../../assets/guide/heads/front.png'),
  left: require('../../assets/guide/heads/left.png'),
  right: require('../../assets/guide/heads/right.png'),
  back: require('../../assets/guide/heads/back.png'),
};

/** 그림 안 점의 위치(0~1)와, 거기에 현미경을 댈 때 기울기(도, 시계 방향) */
export const SPOT_POINT: Record<SpotKey, { x: number; y: number; tilt: number }> = {
  crown: { x: 0.501, y: 0.532, tilt: 38 },
  front: { x: 0.504, y: 0.224, tilt: 52 },
  left: { x: 0.571, y: 0.263, tilt: 58 },
  right: { x: 0.429, y: 0.263, tilt: -58 },
  back: { x: 0.503, y: 0.675, tilt: 62 },
};
