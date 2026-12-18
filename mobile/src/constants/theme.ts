import { Platform } from 'react-native';

/** One dark theme: easy on the eyes at the oche, and the board's colours stand out. */
export const Colors = {
  background: '#0B0F14',
  surface: '#141A22',
  surfaceAlt: '#1C2430',
  border: '#28323F',
  text: '#F2F4F7',
  textMuted: '#8B97A7',
  textFaint: '#5C6878',
  primary: '#FFB224',
  primaryText: '#1A1200',
  hit: '#30A46C',
  hitSoft: '#123524',
  miss: '#E5484D',
  missSoft: '#3B1517',
  /** The board's colours for the bull: bullseye (50) red, outer bull (25) green. */
  bullseye: '#E5484D',
  outerBull: '#30A46C',
  info: '#3E9BFF',
  infoSoft: '#0F2A47',
} as const;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const Radius = {
  sm: 8,
  md: 12,
  lg: 18,
  pill: 999,
} as const;

export const Fonts = {
  mono: Platform.select({ ios: 'Menlo', default: 'monospace' }),
};

export const MaxContentWidth = 720;
