import Svg, { Circle, Path } from 'react-native-svg';

export type IconName =
  | 'home' | 'history' | 'experiment' | 'my' | 'camera' | 'chevron-right' | 'chevron-left'
  | 'close' | 'check' | 'info' | 'bell' | 'plus' | 'drop' | 'flip' | 'chevron-down' | 'chevron-up' | 'image' | 'search' | 'record';

// Figma 컴포넌트 페이지의 아이콘과 같은 1.75px 선 아이콘 (24×24)
export function Icon({ name, size = 24, color = '#121212' }: { name: IconName; size?: number; color?: string }) {
  const p = { stroke: color, strokeWidth: 1.75, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'home' && <Path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z" {...p} />}
      {name === 'history' && <Path d="M5 20h14M8 16V11M12 16V7M16 16v-3" {...p} />}
      {name === 'experiment' && <Path d="M9.5 3.5h5M10.5 3.5v5.2L5.4 18a2 2 0 0 0 1.7 3h9.8a2 2 0 0 0 1.7-3l-5.1-9.3V3.5M7.5 14.5h9" {...p} />}
      {name === 'my' && (<><Circle cx={12} cy={8.5} r={3.75} {...p} /><Path d="M4.5 20.5c1-3.6 4-5.5 7.5-5.5s6.5 1.9 7.5 5.5" {...p} /></>)}
      {name === 'camera' && (<><Path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2.3l1.4-2h5.6l1.4 2h2.3A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z" {...p} /><Circle cx={12} cy={12.5} r={3.25} {...p} /></>)}
      {name === 'chevron-right' && <Path d="m9.5 6 6 6-6 6" {...p} />}
      {name === 'chevron-left' && <Path d="m14.5 6-6 6 6 6" {...p} />}
      {name === 'close' && <Path d="M6 6l12 12M18 6 6 18" {...p} />}
      {name === 'check' && <Path d="m5 12.5 4.5 4.5L19 7.5" {...p} />}
      {name === 'info' && (<><Circle cx={12} cy={12} r={8.5} {...p} /><Path d="M12 11v5.5M12 7.8v.2" {...p} /></>)}
      {name === 'bell' && <Path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 2H5zM10 20.5h4" {...p} />}
      {name === 'plus' && <Path d="M12 5v14M5 12h14" {...p} />}
      {name === 'drop' && <Path d="M12 3s-7 8-7 12.5C5 19.4 8.1 22 12 22s7-2.6 7-6.5C19 11 12 3 12 3z" {...p} />}
      {name === 'flip' && <Path d="M19 12a7 7 0 1 1-2.05-4.95M19 4.5V8h-3.5" {...p} />}
      {name === 'chevron-down' && <Path d="m6 9.5 6 6 6-6" {...p} />}
      {name === 'chevron-up' && <Path d="m6 14.5 6-6 6 6" {...p} />}
      {name === 'record' && <Path d="M6.5 3.5h11a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1zM9 8.5h6M9 12h6M9 15.5h4" {...p} />}
      {name === 'search' && (<><Circle cx={11} cy={11} r={6.25} {...p} /><Path d="m15.6 15.6 4.4 4.4" {...p} /></>)}
      {name === 'image' && (<><Path d="M5.5 4.5h13a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-13a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1z" {...p} /><Circle cx={9} cy={9.5} r={1.5} {...p} /><Path d="m4.5 16 4.5-4.5 4 4 2.5-2.5 4 4" {...p} /></>)}
    </Svg>
  );
}
