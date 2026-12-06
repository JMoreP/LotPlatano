import { Platform } from 'react-native';

/**
 * Design tokens del sistema "Agri-Tech Premium 2026".
 * Dark mode first, paleta verde-agro con acentos cálidos.
 */

export const Palette = {
  // Marca
  green900: '#052E16',
  green800: '#064E3B',
  green700: '#065F46',
  green600: '#059669',
  green500: '#10B981',
  green400: '#34D399',
  green300: '#6EE7B7',

  // Estados semáforo
  amber500: '#F59E0B',
  amber400: '#FBBF24',
  amber100: '#FEF3C7',
  amber800: '#92400E',

  red500: '#EF4444',
  red400: '#F87171',
  red100: '#FEE2E2',
  red800: '#991B1B',

  sky500: '#0EA5E9',
  sky400: '#38BDF8',
  sky100: '#E0F2FE',
  sky800: '#075985',

  // Neutrales (dark)
  ink950: '#0A0A0B',
  ink900: '#111113',
  ink800: '#18181B',
  ink700: '#27272A',
  ink600: '#3F3F46',
  ink500: '#52525B',
  ink400: '#71717A',
  ink300: '#A1A1AA',
  ink200: '#D4D4D8',
  ink100: '#F4F4F5',
  ink50: '#FAFAFA',

  // Neutrales (light)
  snow50: '#F8FAF9',
  snow100: '#F0F4F2',
  snow200: '#E4EAE7',
  snow300: '#D1D9D4',
  snow400: '#9CA8A1',
  snow500: '#6B7A72',
  snow600: '#4A554F',
  snow700: '#323A36',
  snow900: '#0F1412',
} as const;

export const Colors = {
  light: {
    text: '#0F172A',
    textSecondary: '#334155',
    textTertiary: '#475569',
    background: '#F5F6F8',
    backgroundElevated: '#FFFFFF',
    backgroundElement: '#ECEEF2',
    backgroundSelected: Palette.snow200,
    border: '#E2E5EB',
    borderSubtle: 'rgba(15, 23, 42, 0.08)',
    tint: Palette.green600,
    tintSoft: Palette.green300,
    tabIconDefault: '#475569',
    tabBarBackground: 'rgba(255, 255, 255, 0.92)',
    // Gradiente decorativo del fondo
    screenGradient: ['#F7F8FA', '#EEF0F4'] as const,
    // Gradiente primario para botones/headers
    primaryGradient: [Palette.green600, Palette.green500] as const,
    // Sombras ultra sutiles (sin mancha de elevation de Android detrás de LinearGradient)
    shadowColor: 'rgba(15, 23, 42, 0.04)',
    cardShadow: {
      shadowColor: 'rgba(15, 23, 42, 0.05)',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 1,
      shadowRadius: 8,
      elevation: 0,
    },
  },
  dark: {
    text: '#F8FAFC',
    textSecondary: '#A1AAB8',
    textTertiary: '#768091',
    background: '#0F1115',
    backgroundElevated: '#181C23',
    backgroundElement: '#222732',
    backgroundSelected: Palette.ink700,
    border: '#2A303D',
    borderSubtle: 'rgba(255, 255, 255, 0.08)',
    tint: Palette.green400,
    tintSoft: Palette.green700,
    tabIconDefault: '#768091',
    tabBarBackground: 'rgba(20, 24, 32, 0.78)',
    screenGradient: ['#12151B', '#0D0F14'] as const,
    primaryGradient: [Palette.green600, Palette.green400] as const,
    shadowColor: 'rgba(0, 0, 0, 0.25)',
    cardShadow: {
      shadowColor: 'rgba(0, 0, 0, 0.25)',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 1,
      shadowRadius: 10,
      elevation: 0,
    },
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = {
  sans: 'Manrope_500Medium',
  sansSemiBold: 'Manrope_600SemiBold',
  sansBold: 'Manrope_700Bold',
  sansExtraBold: 'Manrope_800ExtraBold',
  regular: 'Manrope_500Medium',
  medium: 'Manrope_500Medium',
  semiBold: 'Manrope_600SemiBold',
  bold: 'Manrope_700Bold',
  extraBold: 'Manrope_800ExtraBold',
} as const;

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  '2xl': 24,
  '3xl': 28,
  full: 999,
} as const;

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 12,
  four: 16,
  five: 24,
  six: 32,
  seven: 48,
} as const;

export const BottomTabInset = Platform.select({ ios: 92, android: 78 }) ?? 78;
export const MaxContentWidth = 720;