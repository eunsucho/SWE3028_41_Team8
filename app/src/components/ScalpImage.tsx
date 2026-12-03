import { useEffect, useState } from 'react';
import { Image, View, type LayoutChangeEvent } from 'react-native';

import { backend } from '@/data';
import type { AnalysisResult } from '@/domain/items';
import { color, radius } from '@/theme/tokens';

type Crop = NonNullable<AnalysisResult['crop']>;

/**
 * 원본 사진 위에 히트맵을 겹쳐 보여준다.
 * 히트맵은 서버가 crop 영역 크기로 만든다 (T5) → 원본 픽셀 좌표를 화면 좌표로 바꿔 그 자리에 놓는다.
 */
export function ScalpImage({ imagePath, heatmapPath, crop, showHeatmap = true }:
  { imagePath: string; heatmapPath?: string | null; crop?: Crop | null; showHeatmap?: boolean }) {
  const [src, setSrc] = useState<string | null>(null);
  const [heat, setHeat] = useState<string | null>(null);
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [boxW, setBoxW] = useState(0);

  useEffect(() => {
    let alive = true;
    backend.imageUrl(imagePath).then((u) => {
      if (!alive || !u) return;
      setSrc(u);
      Image.getSize(u, (w, h) => alive && setNatural({ w, h }), () => {});
    });
    if (heatmapPath) backend.imageUrl(heatmapPath).then((u) => alive && setHeat(u));
    return () => {
      alive = false;
    };
  }, [imagePath, heatmapPath]);

  const ratio = natural ? natural.h / natural.w : 1;
  const k = natural && boxW ? boxW / natural.w : 0;

  return (
    <View onLayout={(e: LayoutChangeEvent) => setBoxW(e.nativeEvent.layout.width)}
      style={{ width: '100%', aspectRatio: 1 / ratio, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: color.bg.muted }}>
      {src && <Image source={{ uri: src }} style={{ width: '100%', height: '100%' }} accessibilityLabel="촬영한 두피 사진" />}
      {showHeatmap && heat && crop && k > 0 && (
        <Image source={{ uri: heat }} accessibilityLabel="많이 보인 부위 표시"
          style={{ position: 'absolute', left: crop.x * k, top: crop.y * k, width: crop.width * k, height: crop.height * k, opacity: 0.6 }} />
      )}
    </View>
  );
}

/** 목록용 썸네일. wide면 현미경 사진을 자르지 않는 4:3 */
export function ScalpThumb({ imagePath, size = 56, wide }: { imagePath: string; size?: number; wide?: boolean }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    backend.imageUrl(imagePath).then((u) => alive && setSrc(u));
    return () => {
      alive = false;
    };
  }, [imagePath]);
  return (
    <View style={{ width: wide ? (size * 4) / 3 : size, height: size, borderRadius: size / 4, overflow: 'hidden', backgroundColor: color.bg.muted }}>
      {src && <Image source={{ uri: src }} style={{ width: '100%', height: '100%' }} accessibilityLabel="두피 사진" />}
    </View>
  );
}
