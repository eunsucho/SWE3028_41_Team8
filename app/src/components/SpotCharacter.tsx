import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Image, View } from 'react-native';

import { palette } from '@/theme/tokens';

// 몸통과 머리카락 한 가닥 (tools/art/split_character.py로 normal.png에서 나눔). 가닥은 흰색이라 tintColor로 색을 입힌다
const BODY = require('../../assets/char/body.png');
const TUFT = require('../../assets/char/tuft.png');

/**
 * 여러 자리 촬영: 자리를 찍을 때마다 머리카락이 한 가닥씩 채워지는 캐릭터.
 * 가닥은 그림 가운데(머리 위)를 중심으로 부채꼴로 돌려 놓는다. 마지막으로 채워진 가닥은 쑥 자라나며 나타난다.
 */
export function SpotCharacter({ filled, total = 5, size = 260, fill = palette.violetSoft, empty = palette.lavenderStrong }: {
  filled: number; total?: number; size?: number; fill?: string; empty?: string;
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
    <View style={{ width: size, height: size }} accessible accessibilityLabel={`${total}곳 중 ${filled}곳 찍음`}>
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
                  position: 'absolute', width: size, height: size, tintColor: fill,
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

