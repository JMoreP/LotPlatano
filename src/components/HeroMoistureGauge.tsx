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
import Svg, { Defs, Path, Stop, LinearGradient as SvgGradient } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import { Skeleton } from '@/components/ui/Skeleton';
import { StatusPill } from '@/components/ui/StatusPill';
import { Fonts, Palette, Radius, Spacing } from '@/constants/theme';
import { useIsDark, useTheme } from '@/hooks/use-theme';
import { triggerHaptic } from '@/utils/haptics';
import type { SensorBadgeStatus } from '@/utils/sensorStatus';

interface HeroMoistureGaugeProps {
  value: number | null;
  status: SensorBadgeStatus | null;
  subtitle?: string | null;
  loading: boolean;
  error: Error | null;
  onRetry: () => void;
  humedadMin?: number;
  humedadMax?: number;
  showDemoToolbar?: boolean;
  onToggleDemo?: () => void;
}

const SPHERE_SIZE = 198;
const WAVE_WIDTH = 400;
const WAVE_HEIGHT = 280;
const WAVE_CYCLE_PX = 200;

function getFluidTheme(
  humidity: number,
  isDark: boolean,
  minThresh: number = 35,
  maxThresh: number = 65
) {
  if (humidity < minThresh) {
    return {
      name: 'seco',
      frontTop: '#F59E0B',
      frontBottom: '#B45309',
      backTop: '#FBBF24',
      backBottom: '#D97706',
      glow: isDark ? 'rgba(245, 158, 11, 0.24)' : 'rgba(245, 158, 11, 0.18)',
      sphereBorder: isDark ? 'rgba(245, 158, 11, 0.45)' : 'rgba(245, 158, 11, 0.38)',
    } as const;
  }
  if (humidity > maxThresh) {
    return {
      name: 'saturado',
      frontTop: '#38BDF8',
      frontBottom: '#0369A1',
      backTop: '#7DD3FC',
      backBottom: '#0284C7',
      glow: isDark ? 'rgba(56, 189, 248, 0.24)' : 'rgba(14, 165, 233, 0.18)',
      sphereBorder: isDark ? 'rgba(56, 189, 248, 0.45)' : 'rgba(14, 165, 233, 0.38)',
    } as const;
  }
  return {
    name: 'optimo',
    frontTop: '#34D399',
    frontBottom: '#047857',
    backTop: '#6EE7B7',
    backBottom: '#059669',
    glow: isDark ? 'rgba(16, 185, 129, 0.24)' : 'rgba(16, 185, 129, 0.18)',
    sphereBorder: isDark ? 'rgba(52, 211, 153, 0.45)' : 'rgba(16, 185, 129, 0.38)',
  } as const;
}

export function HeroMoistureGauge({
  value,
  status,
  subtitle,
  loading,
  error,
  onRetry,
  humedadMin = 35,
  humedadMax = 65,
  showDemoToolbar = false,
  onToggleDemo,
}: HeroMoistureGaugeProps) {
  const theme = useTheme();
  const isDark = useIsDark();

  const safeValue = value !== null ? Math.max(0, Math.min(100, value)) : 0;
  const fluid = getFluidTheme(safeValue, isDark, humedadMin, humedadMax);

  const wave1X = useSharedValue(0);
  const wave2X = useSharedValue(-WAVE_CYCLE_PX);
  const fillLevel = useSharedValue(0);
  const sphereScale = useSharedValue(1);

  useEffect(() => {
    wave1X.set(
      withRepeat(
        withTiming(-WAVE_CYCLE_PX, {
          duration: 3200,
          easing: Easing.linear,
        }),
        -1,
        false
      )
    );
    wave2X.set(
      withRepeat(
        withTiming(0, {
          duration: 4600,
          easing: Easing.linear,
        }),
        -1,
        false
      )
    );
  }, [wave1X, wave2X]);

  useEffect(() => {
    fillLevel.set(
      withSpring(safeValue / 100, {
        damping: 16,
        stiffness: 90,
        mass: 1.1,
      })
    );
  }, [fillLevel, safeValue]);

  const wave1AnimStyle = useAnimatedStyle(() => {
    const topOffset = SPHERE_SIZE * (1 - fillLevel.value) - 16;
    return {
      transform: [{ translateX: wave1X.value }, { translateY: topOffset }],
    };
  });

  const wave2AnimStyle = useAnimatedStyle(() => {
    const topOffset = SPHERE_SIZE * (1 - fillLevel.value) - 12;
    return {
      transform: [{ translateX: wave2X.value }, { translateY: topOffset }],
    };
  });

  const sphereAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: sphereScale.value }],
  }));

  const handlePressIn = () => {
    sphereScale.set(withSpring(0.97, { damping: 16, stiffness: 240 }));
    triggerHaptic('light');
  };

  const handlePressOut = () => {
    sphereScale.set(withSpring(1, { damping: 16, stiffness: 240 }));
  };

  if (loading) {
    return (
      <View style={styles.heroWrapper}>
        <Skeleton width={SPHERE_SIZE} height={SPHERE_SIZE} radius={SPHERE_SIZE / 2} />
        <Skeleton width={160} height={24} radius={Radius.full} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.stateBox}>
        <ThemedText
          style={[styles.errorText, { color: isDark ? Palette.red400 : Palette.red800 }]}>
          No se pudo cargar la humedad: {error.message}
        </ThemedText>
        <Pressable
          onPress={onRetry}
          style={({ pressed }) => [pressed && styles.pressed]}>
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
    );
  }

  if (value === null) {
    return (
      <View style={styles.stateBox}>
        <ThemedText style={[styles.emptyTitle, { color: theme.text }]}>
          Sin lecturas de humedad
        </ThemedText>
        <ThemedText style={[styles.emptySubtitle, { color: theme.textSecondary }]}>
          Esperando telemetría del sensor ESP32...
        </ThemedText>
      </View>
    );
  }

  return (
    <View style={styles.heroWrapper}>
      {/* Halo suave detrás de la esfera */}
      <View style={styles.sphereZone}>
        <View
          pointerEvents="none"
          style={[styles.ambientGlow, { backgroundColor: fluid.glow }]}
        />

        <Animated.View style={sphereAnimStyle}>
          <Pressable
            onPressIn={handlePressIn}
            onPressOut={handlePressOut}
            accessibilityLabel={`Humedad del suelo ${safeValue.toFixed(1)} por ciento`}
            style={[
              styles.sphereContainer,
              {
                borderColor: fluid.sphereBorder,
                backgroundColor: isDark
                  ? 'rgba(15, 17, 21, 0.55)'
                  : 'rgba(255, 255, 255, 0.65)',
              },
            ]}>
            {/* Ola trasera */}
            <Animated.View style={[styles.waveAbsolute, wave2AnimStyle, { opacity: 0.42 }]}>
              <Svg
                width={WAVE_WIDTH}
                height={WAVE_HEIGHT}
                viewBox={`0 0 ${WAVE_WIDTH} ${WAVE_HEIGHT}`}>
                <Defs>
                  <SvgGradient id="heroWaveBack" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={fluid.backTop} stopOpacity="0.85" />
                    <Stop offset="1" stopColor={fluid.backBottom} stopOpacity="1" />
                  </SvgGradient>
                </Defs>
                <Path
                  d={`M 0 16 C 50 0, 50 32, 100 16 C 150 0, 150 32, 200 16 C 250 0, 250 32, 300 16 C 350 0, 350 32, 400 16 L 400 ${WAVE_HEIGHT} L 0 ${WAVE_HEIGHT} Z`}
                  fill="url(#heroWaveBack)"
                />
              </Svg>
            </Animated.View>

            {/* Ola delantera */}
            <Animated.View style={[styles.waveAbsolute, wave1AnimStyle, { opacity: 0.9 }]}>
              <Svg
                width={WAVE_WIDTH}
                height={WAVE_HEIGHT}
                viewBox={`0 0 ${WAVE_WIDTH} ${WAVE_HEIGHT}`}>
                <Defs>
                  <SvgGradient id="heroWaveFront" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={fluid.frontTop} stopOpacity="0.94" />
                    <Stop offset="1" stopColor={fluid.frontBottom} stopOpacity="1" />
                  </SvgGradient>
                </Defs>
                <Path
                  d={`M 0 16 C 50 32, 50 0, 100 16 C 150 32, 150 0, 200 16 C 250 32, 250 0, 300 16 C 350 32, 350 0, 400 16 L 400 ${WAVE_HEIGHT} L 0 ${WAVE_HEIGHT} Z`}
                  fill="url(#heroWaveFront)"
                />
              </Svg>
            </Animated.View>

            {/* Reflejo glassmorphism superior */}
            <LinearGradient
              colors={
                isDark
                  ? ['rgba(255, 255, 255, 0.20)', 'rgba(255, 255, 255, 0.0)']
                  : ['rgba(255, 255, 255, 0.72)', 'rgba(255, 255, 255, 0.0)']
              }
              start={{ x: 0.2, y: 0 }}
              end={{ x: 0.8, y: 0.8 }}
              style={styles.glassReflection}
              pointerEvents="none"
            />

            {/* Lectura central de alto contraste */}
            <View
              style={[
                styles.readingOverlay,
                {
                  backgroundColor: isDark
                    ? 'rgba(15, 17, 21, 0.78)'
                    : 'rgba(255, 255, 255, 0.90)',
                  borderColor: isDark
                    ? 'rgba(255, 255, 255, 0.14)'
                    : 'rgba(255, 255, 255, 0.95)',
                },
              ]}>
              <View style={styles.numberRow}>
                <AnimatedNumber
                  value={safeValue}
                  decimals={1}
                  style={[styles.numberText, { color: theme.text }]}
                />
                <ThemedText style={[styles.unitText, { color: theme.textSecondary }]}>
                  %
                </ThemedText>
              </View>
              <ThemedText style={[styles.captionText, { color: theme.textSecondary }]}>
                Humedad Suelo
              </ThemedText>
            </View>
          </Pressable>
        </Animated.View>
      </View>

      {/* Fila de estado + acceso discreto a Demo */}
      <View style={styles.statusMetaRow}>
        {status && (
          <StatusPill
            label={status.label}
            iconName={status.iconName}
            fg={status.fg}
            bg={status.bg}
          />
        )}

        {subtitle && (
          <ThemedText style={[styles.subtitleText, { color: theme.textSecondary }]}>
            {subtitle}
          </ThemedText>
        )}

        {onToggleDemo && (
          <Pressable
            accessibilityLabel="Alternar modo demo"
            onPress={onToggleDemo}
            style={({ pressed }) => [
              styles.demoIconBtn,
              {
                backgroundColor: showDemoToolbar
                  ? isDark
                    ? 'rgba(16, 185, 129, 0.20)'
                    : 'rgba(16, 185, 129, 0.14)'
                  : isDark
                    ? 'rgba(255, 255, 255, 0.06)'
                    : 'rgba(255, 255, 255, 0.72)',
                borderColor: showDemoToolbar ? Palette.green500 : theme.borderSubtle,
              },
              pressed && styles.pressed,
            ]}>
            <Ionicons
              name={showDemoToolbar ? 'sparkles' : 'sparkles-outline'}
              size={13}
              color={showDemoToolbar ? Palette.green500 : theme.textTertiary}
            />
          </Pressable>
        )}
      </View>

      {/* Tira minimalista de rango óptimo */}
      <View
        style={[
          styles.rangeBarPill,
          {
            backgroundColor: isDark
              ? 'rgba(255, 255, 255, 0.04)'
              : 'rgba(255, 255, 255, 0.65)',
            borderColor: theme.borderSubtle,
          },
        ]}>
        <ThemedText
          style={[
            styles.rangeItem,
            {
              color:
                fluid.name === 'seco'
                  ? isDark
                    ? Palette.amber400
                    : Palette.amber800
                  : theme.textTertiary,
              fontFamily: fluid.name === 'seco' ? Fonts.sansBold : Fonts.sans,
            },
          ]}>
          {`< ${humedadMin}% Seco`}
        </ThemedText>
        <View style={[styles.rangeDot, { backgroundColor: theme.border }]} />
        <ThemedText
          style={[
            styles.rangeItem,
            {
              color:
                fluid.name === 'optimo'
                  ? isDark
                    ? Palette.green400
                    : Palette.green700
                  : theme.textTertiary,
              fontFamily: fluid.name === 'optimo' ? Fonts.sansBold : Fonts.sans,
            },
          ]}>
          {`${humedadMin}–${humedadMax}% Óptimo`}
        </ThemedText>
        <View style={[styles.rangeDot, { backgroundColor: theme.border }]} />
        <ThemedText
          style={[
            styles.rangeItem,
            {
              color:
                fluid.name === 'saturado'
                  ? isDark
                    ? Palette.sky400
                    : Palette.sky800
                  : theme.textTertiary,
              fontFamily: fluid.name === 'saturado' ? Fonts.sansBold : Fonts.sans,
            },
          ]}>
          {`> ${humedadMax}% Sat.`}
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  heroWrapper: {
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.one,
  },
  sphereZone: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  ambientGlow: {
    position: 'absolute',
    width: SPHERE_SIZE + 34,
    height: SPHERE_SIZE + 34,
    borderRadius: (SPHERE_SIZE + 34) / 2,
  },
  sphereContainer: {
    width: SPHERE_SIZE,
    height: SPHERE_SIZE,
    borderRadius: SPHERE_SIZE / 2,
    borderWidth: 1.5,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  waveAbsolute: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  glassReflection: {
    position: 'absolute',
    top: 6,
    left: 14,
    right: 14,
    height: SPHERE_SIZE * 0.42,
    borderRadius: SPHERE_SIZE / 2,
  },
  readingOverlay: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: Radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    zIndex: 10,
  },
  numberRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  numberText: {
    fontFamily: Fonts.sansExtraBold,
    fontSize: 38,
    lineHeight: 44,
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
  },
  unitText: {
    fontFamily: Fonts.sansBold,
    fontSize: 18,
    marginLeft: 2,
  },
  captionText: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 11.5,
    letterSpacing: 0.2,
    marginTop: 1,
  },
  statusMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  subtitleText: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 12.5,
    fontVariant: ['tabular-nums'],
  },
  demoIconBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rangeBarPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radius.full,
    borderWidth: StyleSheet.hairlineWidth,
  },
  rangeItem: {
    fontSize: 11.5,
    fontVariant: ['tabular-nums'],
  },
  rangeDot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
  },
  stateBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.six,
    gap: Spacing.three,
  },
  errorText: {
    fontFamily: Fonts.sans,
    fontSize: 13.5,
    textAlign: 'center',
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two,
    borderRadius: Radius.full,
  },
  retryButtonText: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 13,
    color: '#FFFFFF',
  },
  emptyTitle: {
    fontFamily: Fonts.sansBold,
    fontSize: 16,
  },
  emptySubtitle: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.78,
  },
});
