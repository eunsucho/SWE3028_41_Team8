// Figma "Scalp App — UI" 14 IA · 네비바 페이지(v3)에서 옮긴 값.
// 흰 바탕 + 검정 버튼, 포인트는 라벤더·보라, 증상 색은 노랑·분홍·보라·하늘.
export const palette = {
  ink: '#17151C',
  lavender: '#F4F1FE',
  lavenderStrong: '#DCD4FC',
  violet: '#7A62E8',
  violetSoft: '#9B87F5',
  violetPale: '#C9BEFF',
  pink: '#FF8FB1',
  pinkSubtle: '#FFF0F5',
  rose: '#C2346A',
  yellow: '#FFCE00',
  yellowSubtle: '#FFF8DB',
  yellowText: '#9A7A00',
  sky: '#6EC1F2',
  skyText: '#2B7FB0',
} as const;

export const color = {
  bg: {
    canvas: '#FFFFFF',
    subtle: '#F6F5F8',
    muted: '#EEEDF1',
    inverse: palette.ink,
    accent: palette.violet,
    accentSubtle: palette.lavender,
  },
  text: {
    primary: palette.ink,
    secondary: '#6B6873',
    tertiary: '#A6A2AE',
    inverse: '#FFFFFF',
    accent: palette.violet,
    danger: palette.rose,
  },
  border: { default: '#E4E2E8', strong: palette.ink, accent: palette.violetSoft, divider: 'rgba(122,98,232,0.18)' },
  severity: ['#D6D3DC', palette.yellow, '#F29A4A', palette.rose] as const,
  status: { improved: palette.violet, worsened: palette.rose, worsenedSubtle: palette.pinkSubtle },
} as const;

export const space = { xxs: 4, xs: 8, sm: 12, md: 16, lg: 20, xl: 24, xxl: 32, xxxl: 48 } as const;
export const radius = { sm: 8, md: 16, lg: 24, xl: 32, full: 999 } as const;

/** 포인트 글꼴 (12/3): 둥근 글씨는 닉네임 같은 몇 글자에만, 영문 로고는 dupilog에만. 앱 시작 때 _layout에서 불러온다 */
export const fonts = { round: 'BagelFatOne_400Regular', logo: 'Outfit_600SemiBold' } as const;

// 본문 폰트는 아직 시스템 글꼴. Noto Sans KR 번들은 발표 전 디자인 다듬기 단계에서 추가
export const type = {
  display: { fontSize: 44, lineHeight: 52, fontWeight: '700' },
  title1: { fontSize: 26, lineHeight: 34, fontWeight: '700' },
  title2: { fontSize: 20, lineHeight: 28, fontWeight: '700' },
  headline: { fontSize: 17, lineHeight: 24, fontWeight: '700' },
  bodyStrong: { fontSize: 15, lineHeight: 22, fontWeight: '600' },
  body: { fontSize: 15, lineHeight: 22, fontWeight: '400' },
  label: { fontSize: 14, lineHeight: 20, fontWeight: '500' },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
  micro: { fontSize: 11, lineHeight: 14, fontWeight: '500' },
} as const;

export type TypeVariant = keyof typeof type;
