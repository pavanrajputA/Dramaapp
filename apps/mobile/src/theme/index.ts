// Design tokens from the MVP design canvas (dark theme).
export const colors = {
  bg: '#15111B',
  surface: '#231D2C',
  surface2: '#2F2839',
  line: '#3D3548',
  lineStrong: '#4A4256',
  cta: '#D6336C',
  coin: '#F6B940',
  coinInk: '#3A2400',
  coinInkDark: '#2A1A00',
  success: '#3DD68C',
  successBg: '#1F3D30',
  danger: '#FF7A99',
  text: '#FFFFFF',
  textSoft: '#E9E3EF',
  muted: '#CFC7DA',
  faint: '#A59DB2',
  scrim: 'rgba(0,0,0,0.45)',
  chip: 'rgba(255,255,255,0.16)',
} as const;

// Placeholder poster / video colours until real artwork arrives.
export const posterColors = ['#4A1C34', '#1F3A4A', '#3A1F4D', '#2D3A1F', '#4D2E1A', '#1A2E4D', '#3D2A1A', '#1F2D3D'];

export const fonts = {
  heading: 'Poppins_700Bold',
  headingSemi: 'Poppins_600SemiBold',
  body: 'Mukta_400Regular',
  bodyMedium: 'Mukta_500Medium',
  bodySemi: 'Mukta_600SemiBold',
  bodyBold: 'Mukta_700Bold',
} as const;

export const radius = { sm: 12, md: 16, lg: 18, xl: 28, pill: 999 } as const;

/** Minimum tap target (brief: 44 pt). */
export const TAP = 44;

/** Height of the custom bottom tab bar, without the safe-area inset. */
export const TAB_BAR_HEIGHT = 80;
