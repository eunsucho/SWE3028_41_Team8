// Figma "Scalp App — UI" 기본 디자인 시스템(Light 모드) 변수에서 옮긴 값
export const color = {
  bg: { canvas: '#FFFFFF', subtle: '#F6F6F5', muted: '#EEEEEC', inverse: '#121212', accent: '#2B4EE0', accentSubtle: '#EDF1FE' },
  text: { primary: '#121212', secondary: '#5B5B57', tertiary: '#A1A19C', inverse: '#FFFFFF', accent: '#2B4EE0', danger: '#E11D48' },
  border: { default: '#E2E2DF', strong: '#121212', accent: '#2B4EE0' },
  severity: ['#C9C9C5', '#F2C14E', '#EE8A3A', '#E11D48'] as const,
  status: { improved: '#2B4EE0', worsened: '#E11D48', worsenedSubtle: '#FFE4E8' },
} as const;

export const space = { xxs: 4, xs: 8, sm: 12, md: 16, lg: 20, xl: 24, xxl: 32, xxxl: 48 } as const;
export const radius = { sm: 6, md: 12, lg: 20, full: 999 } as const;

// 폰트는 아직 시스템 글꼴. Noto Sans KR 번들은 발표 전 디자인 다듬기 단계에서 추가
export const type = {
  display: { fontSize: 40, lineHeight: 48, fontWeight: '700' },
  title1: { fontSize: 26, lineHeight: 34, fontWeight: '700' },
  title2: { fontSize: 20, lineHeight: 28, fontWeight: '700' },
  headline: { fontSize: 17, lineHeight: 24, fontWeight: '700' },
  bodyStrong: { fontSize: 15, lineHeight: 22, fontWeight: '500' },
  body: { fontSize: 15, lineHeight: 22, fontWeight: '400' },
  label: { fontSize: 14, lineHeight: 20, fontWeight: '500' },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
  micro: { fontSize: 11, lineHeight: 14, fontWeight: '500' },
} as const;

export type TypeVariant = keyof typeof type;
