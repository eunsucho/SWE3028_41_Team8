import { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Image, View } from 'react-native';

import { palette, space } from '@/theme/tokens';

// 몸통과 머리카락 한 가닥 (tools/art/split_character.py로 normal.png에서 나눔). 가닥은 흰색이라 tintColor로 색을 입힌다
const BODY = require('../../assets/char/body.png');
const TUFT = require('../../assets/char/tuft.png');

/** 몸통 그림 색. 토큰 ink(#17151C)와 살짝 달라 이어 붙인 부분이 보이지 않게 그림 값을 쓴다 */
export const BODY_COLOR = '#121016';
/** 원래 캐릭터(normal.png) 머리카락 세 가닥 색 */
export const ORIGINAL_TUFTS = ['#6C4DE4', '#FDCC00', palette.pink];

/**
 * 머리카락이 한 가닥씩 채워지는 캐릭터 (여러 자리 촬영, 분석 중, 로그인).
 * 가닥은 그림 가운데(머리 위)를 중심으로 부채꼴로 돌려 놓는다. 마지막으로 채워진 가닥은 쑥 자라나며 나타난다.
 */
export function SpotCharacter({ filled, total = 5, size = 260, fill = palette.violetSoft, empty = palette.lavenderStrong, colors, label }: {
  filled: number; total?: number; size?: number; fill?: string; empty?: string;
  /** 가닥마다 색 (없으면 모두 fill) */
  colors?: string[];
  label?: string;
}) {
  const [grow] = useState(() => new Animated.Value(0));

  useEffect(() => {
    let alive = true;
    grow.setValue(0);
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (!alive) return;
      if (reduce) grow.setValue(1);
      else Animated.spring(grow, { toValue: 1, friction: 5, tension: 70, delay: 250, useNativeDriver: true }).start();
    });
    return () => {
      alive = false;
    };
  }, [filled, grow]);

  const spread = total > 3 ? 120 : 68;
  return (
    <View style={{ width: size, height: size }} accessible={Boolean(label)} accessibilityLabel={label}>
      {Array.from({ length: total }, (_, i) => {
        const angle = total === 1 ? 0 : -spread / 2 + (spread * i) / (total - 1);
        const isNew = i === filled - 1;
        const tuft = { position: 'absolute' as const, width: size, height: size, transform: [{ rotate: `${angle}deg` }] };
        return (
          <View key={i} style={tuft} pointerEvents="none">
            <Image source={TUFT} style={{ width: size, height: size, tintColor: empty }} />
            {i < filled && (
              <Animated.Image source={TUFT}
                style={{
                  position: 'absolute', width: size, height: size, tintColor: colors?.[i] ?? fill,
                  opacity: isNew ? grow : 1,
                  // 가닥 뿌리(그림 가운데 근처)에서 자라나도록: 위로 밀었다가 제자리로
                  transform: isNew ? [{ translateY: grow.interpolate({ inputRange: [0, 1], outputRange: [size * 0.12, 0] }) },
                    { scaleY: grow.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] : [],
                }} />
            )}
          </View>
        );
      })}
      <Image source={BODY} style={{ position: 'absolute', width: size, height: size }} />
    </View>
  );
}

/**
 * 큰 캐릭터가 화면 아래에서 올라온 구도 (로그인, 분석 중). 몸통은 화면 끝까지 이어지고, children은 몸통 위 아래쪽에 얹힌다.
 * 머리카락 끝이 영역 맨 위 근처에 오게 두되, 눈(그림 높이 72%)이 children에 가리지 않게 한다.
 * 영역 높이는 화면에서 정한다 (로그인·분석 중: 위 글씨 영역과 0.9 : 1.1). 영역이 크면 몸통이 길어지니 너무 크게 잡지 않는다.
 */
export function CharacterStage({ children, flex = 1.1, scale = 1.15, maxSize = 470, ...char }: Parameters<typeof SpotCharacter>[0] & {
  children?: ReactNode; flex?: number;
  /** 캐릭터 폭 = 영역 폭 × scale (maxSize까지) */
  scale?: number; maxSize?: number;
}) {
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [overlayH, setOverlayH] = useState(0);
  const size = Math.min(box.w * scale, maxSize);
  const top = Math.min(box.h * 0.03 - size * 0.2, box.h - overlayH - space.sm - size * 0.72);
  return (
    <View style={{ flex, overflow: 'hidden' }} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {size > 0 && (
        <>
          <View style={{ position: 'absolute', top, left: (box.w - size) / 2 }}>
            <SpotCharacter {...char} size={size} />
          </View>
          {/* 그림 맨 아래 몸통 폭 = 22~377/400 */}
          <View style={{ position: 'absolute', top: top + size - 1, bottom: 0, left: (box.w - size) / 2 + size * 0.055, width: size * 0.89, backgroundColor: BODY_COLOR }} />
        </>
      )}
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }} onLayout={(e) => setOverlayH(e.nativeEvent.layout.height)}>{children}</View>
    </View>
  );
}
