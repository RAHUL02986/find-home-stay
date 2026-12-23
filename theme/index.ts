import { Platform, TextStyle, ViewStyle } from 'react-native';

/**
 * StayFinder design tokens.
 * Palette is fixed by the brand spec: coral #E85D4A, charcoal #263238, white, #F7F7F7.
 */
export const colors = {
  coral: '#E85D4A',
  coralDark: '#C8452F',
  coralSoft: '#FDEAE6',
  coralTint: '#FFF6F4',
  charcoal: '#263238',
  charcoalSoft: '#37474F',
  slate: '#546E7A',
  muted: '#7F9099',
  faint: '#B0BEC5',
  white: '#FFFFFF',
  surface: '#F7F7F7',
  surfaceAlt: '#EFF1F2',
  border: '#E4E8EA',
  divider: '#EDF0F1',
  success: '#2E7D5B',
  successSoft: '#E6F4ED',
  warning: '#A96A12',
  warningSoft: '#FDF2DE',
  error: '#C62828',
  errorSoft: '#FDEAEA',
  info: '#2D6CDF',
  infoSoft: '#E8F0FE',
  gold: '#F2A93B',
  overlay: 'rgba(38, 50, 56, 0.58)',
  overlayLight: 'rgba(38, 50, 56, 0.28)',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
};

export const radius = {
  sm: 8,
  md: 12,
  lg: 18,
  xl: 26,
  pill: 999,
};

export const fonts = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
};

export const text = {
  display: { fontFamily: fonts.extrabold, fontSize: 30, lineHeight: 37, color: colors.charcoal } as TextStyle,
  h1: { fontFamily: fonts.bold, fontSize: 26, lineHeight: 32, color: colors.charcoal } as TextStyle,
  h2: { fontFamily: fonts.bold, fontSize: 21, lineHeight: 27, color: colors.charcoal } as TextStyle,
  h3: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 23, color: colors.charcoal } as TextStyle,
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22, color: colors.charcoal } as TextStyle,
  bodyMedium: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 22, color: colors.charcoal } as TextStyle,
  small: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: colors.slate } as TextStyle,
  smallMedium: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 19, color: colors.slate } as TextStyle,
  tiny: { fontFamily: fonts.medium, fontSize: 11, lineHeight: 15, color: colors.muted } as TextStyle,
  label: {
    fontFamily: fonts.semibold,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    color: colors.muted,
  } as TextStyle,
};

function shadow(level: 'sm' | 'md' | 'lg'): ViewStyle {
  const cfg = { sm: [2, 0.06, 6], md: [8, 0.09, 18], lg: [16, 0.14, 32] }[level];
  if (Platform.OS === 'android') {
    return { elevation: level === 'sm' ? 2 : level === 'md' ? 5 : 10 };
  }
  return {
    shadowColor: colors.charcoal,
    shadowOffset: { width: 0, height: cfg[0] / 2 },
    shadowOpacity: cfg[1],
    shadowRadius: cfg[2] / 2,
  };
}

export const shadows = {
  sm: shadow('sm'),
  md: shadow('md'),
  lg: shadow('lg'),
};

export const hitSlop = { top: 8, bottom: 8, left: 8, right: 8 };