import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient as SvgGradient, Path, Stop } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import { GradientCard } from '@/components/ui/GradientCard';
import { Skeleton } from '@/components/ui/Skeleton';
import { StatusPill } from '@/components/ui/StatusPill';
import { Fonts, Palette, Radius, Spacing } from '@/constants/theme';
import { useIsDark, useTheme } from '@/hooks/use-theme';
import { triggerHaptic } from '@/utils/haptics';
import type { SensorBadgeStatus } from '@/utils/sensorStatus';

interface SoilMoistureWaveCardProps {
  value: number | null;
  status: SensorBadgeStatus | null;
  subtitle?: string | null;
  loading: boolean;
  error: Error | null;
  onRetry: () => void;
  humedadMin?: number;
  humedadMax?: number;
}

const SPHERE_SIZE = 176;
const WAVE_WIDTH = 360;
const WAVE_HEIGHT = 260;
const WAVE_CYCLE_PX = 180;

/**
 * Obtiene los tonos de fluido líquido según los umbrales agronómicos del plátano.
 */
function getFluidTheme(
  humidity: number,
  isDark: boolean,
  minThresh: number = 35,
  maxThresh: number = 65
) {
  if (humidity < minThresh) {
    return {
      name: 'seco',
      label: `< ${minThresh}% Seco`,
      frontTop: '#F59E0B',
      frontBottom: '#B45309',
      backTop: '#FBBF24',
      backBottom: '#D97706',
      glow: 'rgba(245, 158, 11, 0.22)',
      sphereBorder: isDark ? 'rgba(245, 158, 11, 0.40)' : 'rgba(245, 158, 11, 0.35)',
      badgeBg: isDark ? 'rgba(245, 158, 11, 0.16)' : Palette.amber100,
      badgeText: isDark ? Palette.amber400 : Palette.amber800,
    };
  }

  if (humidity <= maxThresh) {
    return {
      name: 'optimo',
      label: `${minThresh}–${maxThresh}% Óptimo`,
      frontTop: '#10B981',
      frontBottom: '#047857',
      backTop: '#34D399',
      backBottom: '#059669',
      glow: 'rgba(16, 185, 129, 0.22)',
      sphereBorder: isDark ? 'rgba(52, 211, 153, 0.40)' : 'rgba(16, 185, 129, 0.35)',
      badgeBg: isDark ? 'rgba(16, 185, 129, 0.16)' : 'rgba(16, 185, 129, 0.12)',
      badgeText: isDark ? Palette.green400 : Palette.green700,
    };
  }

  return {
    name: 'saturado',
    label: `> ${maxThresh}% Saturado`,
    frontTop: '#0EA5E9',
    frontBottom: '#0369A1',
    backTop: '#38BDF8',
    backBottom: '#0284C7',
    glow: 'rgba(14, 165, 233, 0.24)',
    sphereBorder: isDark ? 'rgba(56, 189, 248, 0.40)' : 'rgba(14, 165, 233, 0.35)',
    badgeBg: isDark ? 'rgba(14, 165, 233, 0.16)' : Palette.sky100,
    badgeText: isDark ? Palette.sky400 : Palette.sky800,
  };
}

export function SoilMoistureWaveCard({
  value,
  status,
  subtitle,
  loading,
  error,
  onRetry,
  humedadMin = 35,
  humedadMax = 65,
}: SoilMoistureWaveCardProps) {
  const theme = useTheme();
  const isDark = useIsDark();

  const safeValue = value !== null ? Math.max(0, Math.min(100, value)) : 0;
  const fluid = getFluidTheme(safeValue, isDark, humedadMin, humedadMax);

  // Animaciones de ola en Reanimated
  const wave1TranslateX = useSharedValue(0);
  const wave2TranslateX = useSharedValue(-WAVE_CYCLE_PX);
  const waveTranslateY = useSharedValue(SPHERE_SIZE);
  const cardScale = useSharedValue(1);

  useEffect(() => {
    // Onda 1: bucle continuo a la izquierda
    wave1TranslateX.value = withRepeat(
      withTiming(-WAVE_CYCLE_PX, {
        duration: 2600,
        easing: Easing.linear,
      }),
      -1,
      false
    );

    // Onda 2: bucle continuo a velocidad diferente para efecto desfasado orgánico
    wave2TranslateX.value = withRepeat(
      withTiming(0, {
        duration: 3400,
        easing: Easing.linear,
      }),
      -1,
      false
    );
  }, [wave1TranslateX, wave2TranslateX]);

  // Actualizar altura de agua con física de resorte (spring)
  useEffect(() => {
    if (value === null) {
      waveTranslateY.value = withSpring(SPHERE_SIZE, { damping: 16, stiffness: 100 });
      return;
    }
    // Mapeo: 0% -> fondo (SPHERE_SIZE), 100% -> cima (-12)
    const targetY = SPHERE_SIZE - (safeValue / 100) * SPHERE_SIZE - 12;
    waveTranslateY.value = withSpring(targetY, {
      damping: 17,
      stiffness: 90,
    });
  }, [safeValue, value, waveTranslateY]);

  const wave1AnimStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: wave1TranslateX.value },
      { translateY: waveTranslateY.value },
    ],
  }));

  const wave2AnimStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: wave2TranslateX.value },
      { translateY: waveTranslateY.value + 4 },
    ],
  }));

  const cardAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: cardScale.value }],
  }));

  const handlePressIn = () => {
    cardScale.set(withSpring(0.985, { damping: 18, stiffness: 240 }));
    triggerHaptic('light');
  };

  const handlePressOut = () => {
    cardScale.set(withSpring(1, { damping: 18, stiffness: 240 }));
  };

  const cardGradient = isDark
    ? (['#1B2028', '#151920'] as const)
    : (['#FFFFFF', '#FFFFFF'] as const);

  return (
    <Animated.View style={cardAnimStyle}>
      <Pressable onPressIn={handlePressIn} onPressOut={handlePressOut}>
        <GradientCard gradient={cardGradient} padding={Spacing.four}>
          {/* Cabecera */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View
                style={[
                  styles.iconCircle,
                  {
                    backgroundColor: isDark
                      ? 'rgba(14, 165, 233, 0.16)'
                      : 'rgba(14, 165, 233, 0.10)',
                  },
                ]}>
                <Ionicons
                  name="water"
                  size={20}
                  color={isDark ? Palette.sky400 : Palette.sky500}
                />
              </View>
              <View>
                <ThemedText style={[styles.title, { color: theme.textSecondary }]}>
                  Humedad del Suelo
                </ThemedText>
                {subtitle && (
                  <ThemedText style={[styles.subtitle, { color: theme.textTertiary }]}>
                    {subtitle}
                  </ThemedText>
                )}
              </View>
            </View>

            {status && (
              <StatusPill
                label={status.label}
                iconName={status.iconName}
                fg={status.fg}
                bg={status.bg}
              />
            )}
          </View>

          {/* Estado de carga */}
          {loading && (
            <View style={styles.skeletonBlock}>
              <Skeleton width={SPHERE_SIZE} height={SPHERE_SIZE} radius={SPHERE_SIZE / 2} />
              <View style={styles.skeletonTextRow}>
                <Skeleton width="40%" height={16} radius={Radius.sm} />
                <Skeleton width="60%" height={12} radius={Radius.sm} />
              </View>
            </View>
          )}

          {/* Estado de error */}
          {!loading && error && (
            <View style={styles.stateContainer}>
              <ThemedText
                style={[styles.errorText, { color: isDark ? Palette.red400 : Palette.red800 }]}>
                No se pudo cargar la humedad: {error.message}
              </ThemedText>
              <Pressable
                onPress={onRetry}
                style={({ pressed }) => [styles.retryShadow, pressed && styles.pressed]}>
                <LinearGradient
                  colors={theme.primaryGradient as unknown as [string, string]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.retryButton}>
                  <Ionicons name="refresh-outline" size={14} color="#FFFFFF" />
                  <ThemedText style={styles.retryButtonText}>Reintentar</ThemedText>
                </LinearGradient>
              </Pressable>
            </View>
          )}

          {/* Estado vacío */}
          {!loading && !error && value === null && (
            <View style={styles.stateContainer}>
              <ThemedText style={[styles.emptyTitle, { color: theme.text }]}>
                Sin lecturas de humedad
              </ThemedText>
              <ThemedText style={[styles.emptySubtitle, { color: theme.textSecondary }]}>
                Esperando telemetría del sensor en la colección readings.
              </ThemedText>
            </View>
          )}

          {/* Medidor visual inmersivo: Esfera líquida con doble ola */}
          {!loading && !error && value !== null && (
            <View style={styles.gaugeContainer}>
              {/* Esfera Frosted Glass */}
              <View
                style={[
                  styles.sphereContainer,
                  {
                    borderColor: fluid.sphereBorder,
                    backgroundColor: isDark
                      ? 'rgba(10, 10, 11, 0.45)'
                      : 'rgba(255, 255, 255, 0.55)',
                    shadowColor: fluid.frontTop,
                  },
                ]}>
                {/* ONDA TRASERA (Wave 2) */}
                <Animated.View style={[styles.waveAbsolute, wave2AnimStyle, { opacity: 0.45 }]}>
                  <Svg width={WAVE_WIDTH} height={WAVE_HEIGHT} viewBox={`0 0 ${WAVE_WIDTH} ${WAVE_HEIGHT}`}>
                    <Defs>
                      <SvgGradient id="waveBackGrad" x1="0" y1="0" x2="0" y2="1">
                        <Stop offset="0" stopColor={fluid.backTop} stopOpacity="0.8" />
                        <Stop offset="1" stopColor={fluid.backBottom} stopOpacity="1" />
                      </SvgGradient>
                    </Defs>
                    {/* Curva sinusoidal desfasada */}
                    <Path
                      d={`M 0 16 C 45 0, 45 32, 90 16 C 135 0, 135 32, 180 16 C 225 0, 225 32, 270 16 C 315 0, 315 32, 360 16 L 360 ${WAVE_HEIGHT} L 0 ${WAVE_HEIGHT} Z`}
                      fill="url(#waveBackGrad)"
                    />
                  </Svg>
                </Animated.View>

                {/* ONDA DELANTERA (Wave 1) */}
                <Animated.View style={[styles.waveAbsolute, wave1AnimStyle, { opacity: 0.88 }]}>
                  <Svg width={WAVE_WIDTH} height={WAVE_HEIGHT} viewBox={`0 0 ${WAVE_WIDTH} ${WAVE_HEIGHT}`}>
                    <Defs>
                      <SvgGradient id="waveFrontGrad" x1="0" y1="0" x2="0" y2="1">
                        <Stop offset="0" stopColor={fluid.frontTop} stopOpacity="0.92" />
                        <Stop offset="1" stopColor={fluid.frontBottom} stopOpacity="1" />
                      </SvgGradient>
                    </Defs>
                    {/* Curva sinusoidal principal */}
                    <Path
                      d={`M 0 16 C 45 32, 45 0, 90 16 C 135 32, 135 0, 180 16 C 225 32, 225 0, 270 16 C 315 32, 315 0, 360 16 L 360 ${WAVE_HEIGHT} L 0 ${WAVE_HEIGHT} Z`}
                      fill="url(#waveFrontGrad)"
                    />
                  </Svg>
                </Animated.View>

                {/* Reflejo glassmorphism superior */}
                <LinearGradient
                  colors={
                    isDark
                      ? ['rgba(255, 255, 255, 0.18)', 'rgba(255, 255, 255, 0.0)']
                      : ['rgba(255, 255, 255, 0.65)', 'rgba(255, 255, 255, 0.0)']
                  }
                  start={{ x: 0.2, y: 0 }}
                  end={{ x: 0.8, y: 0.8 }}
                  style={styles.glassReflection}
                  pointerEvents="none"
                />

                {/* Centro de lectura flotante con cápsula de alto contraste */}
                <View
                  style={[
                    styles.readingOverlay,
                    {
                      backgroundColor: isDark
                        ? 'rgba(17, 17, 19, 0.82)'
                        : 'rgba(255, 255, 255, 0.94)',
                      borderColor: isDark
                        ? 'rgba(255, 255, 255, 0.12)'
                        : theme.border,
                      shadowColor: '#000',
                      shadowOffset: { width: 0, height: 2 },
                      shadowOpacity: isDark ? 0.4 : 0.12,
                      shadowRadius: 6,
                      elevation: 3,
                    },
                  ]}>
                  <View style={styles.numberRow}>
                    <AnimatedNumber
                      value={safeValue}
                      decimals={1}
                      style={[
                        styles.numberText,
                        {
                          color: isDark ? Palette.ink50 : theme.text,
                        },
                      ]}
                    />
                    <ThemedText
                      style={[
                        styles.unitText,
                        { color: theme.textSecondary },
                      ]}>
                      %
                    </ThemedText>
                  </View>
                  <ThemedText style={[styles.captionText, { color: theme.textSecondary }]}>
                    Nivel Hídrico
                  </ThemedText>
                </View>
              </View>

              {/* Barra de umbrales agronómicos tipo semáforo */}
              <View style={styles.thresholdsRow}>
                <View
                  style={[
                    styles.thresholdChip,
                    fluid.name === 'seco' && [
                      styles.thresholdChipActive,
                      {
                        backgroundColor: isDark
                          ? 'rgba(245, 158, 11, 0.18)'
                          : Palette.amber100,
                        borderColor: Palette.amber500,
                      },
                    ],
                  ]}>
                  <ThemedText
                    style={[
                      styles.thresholdText,
                      {
                        color:
                          fluid.name === 'seco'
                            ? isDark
                              ? Palette.amber400
                              : Palette.amber800
                            : theme.textTertiary,
                        fontFamily: fluid.name === 'seco' ? Fonts.semiBold : Fonts.regular,
                      },
                    ]}>
                    {'< 35% Seco'}
                  </ThemedText>
                </View>

                <View
                  style={[
                    styles.thresholdChip,
                    fluid.name === 'optimo' && [
                      styles.thresholdChipActive,
                      {
                        backgroundColor: isDark
                          ? 'rgba(16, 185, 129, 0.18)'
                          : 'rgba(16, 185, 129, 0.12)',
                        borderColor: Palette.green500,
                      },
                    ],
                  ]}>
                  <ThemedText
                    style={[
                      styles.thresholdText,
                      {
                        color:
                          fluid.name === 'optimo'
                            ? isDark
                              ? Palette.green400
                              : Palette.green700
                            : theme.textTertiary,
                        fontFamily: fluid.name === 'optimo' ? Fonts.semiBold : Fonts.regular,
                      },
                    ]}>
                    35–65% Óptimo
                  </ThemedText>
                </View>

                <View
                  style={[
                    styles.thresholdChip,
                    fluid.name === 'saturado' && [
                      styles.thresholdChipActive,
                      {
                        backgroundColor: isDark
                          ? 'rgba(14, 165, 233, 0.18)'
                          : Palette.sky100,
                        borderColor: Palette.sky500,
                      },
                    ],
                  ]}>
                  <ThemedText
                    style={[
                      styles.thresholdText,
                      {
                        color:
                          fluid.name === 'saturado'
                            ? isDark
                              ? Palette.sky400
                              : Palette.sky800
                            : theme.textTertiary,
                        fontFamily: fluid.name === 'saturado' ? Fonts.semiBold : Fonts.regular,
                      },
                    ]}>
                    {'> 65% Saturado'}
                  </ThemedText>
                </View>
              </View>
            </View>
          )}
        </GradientCard>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.three,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 14.5,
  },
  subtitle: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    marginTop: 1,
  },
  gaugeContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.two,
  },
  sphereContainer: {
    width: SPHERE_SIZE,
    height: SPHERE_SIZE,
    borderRadius: SPHERE_SIZE / 2,
    borderWidth: 2,
    overflow: 'hidden',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 18,
    elevation: 6,
  },
  waveAbsolute: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: WAVE_WIDTH,
    height: WAVE_HEIGHT,
  },
  glassReflection: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: SPHERE_SIZE * 0.55,
    borderRadius: SPHERE_SIZE / 2,
  },
  readingOverlay: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    zIndex: 10,
  },
  numberRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 3,
  },
  numberText: {
    fontFamily: Fonts.bold,
    fontSize: 34,
    lineHeight: 40,
    letterSpacing: -0.5,
  },
  unitText: {
    fontFamily: Fonts.semiBold,
    fontSize: 18,
    lineHeight: 24,
  },
  captionText: {
    fontFamily: Fonts.medium,
    fontSize: 11,
    letterSpacing: 0.2,
  },
  thresholdsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    marginTop: Spacing.four,
    gap: Spacing.one,
  },
  thresholdChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 4,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  thresholdChipActive: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  thresholdText: {
    fontSize: 10.5,
    textAlign: 'center',
  },
  skeletonBlock: {
    alignItems: 'center',
    paddingVertical: Spacing.four,
    gap: Spacing.three,
  },
  skeletonTextRow: {
    width: '100%',
    alignItems: 'center',
    gap: Spacing.one,
  },
  stateContainer: {
    paddingVertical: Spacing.four,
    alignItems: 'center',
    gap: Spacing.two,
  },
  errorText: {
    fontFamily: Fonts.medium,
    fontSize: 13,
    textAlign: 'center',
  },
  retryShadow: {
    borderRadius: Radius.full,
    marginTop: Spacing.one,
  },
  pressed: {
    opacity: 0.85,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.full,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontFamily: Fonts.semiBold,
    fontSize: 12,
  },
  emptyTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: 14,
  },
  emptySubtitle: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    textAlign: 'center',
  },
});
