import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { type LayoutChangeEvent, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import { GradientCard } from '@/components/ui/GradientCard';
import { PulseDot } from '@/components/ui/PulseDot';
import { Skeleton } from '@/components/ui/Skeleton';
import { StatusPill } from '@/components/ui/StatusPill';
import { Fonts, Palette, Radius, Spacing } from '@/constants/theme';
import { useIsDark, useTheme } from '@/hooks/use-theme';
import { triggerHaptic } from '@/utils/haptics';
import type { SensorBadgeStatus } from '@/utils/sensorStatus';

interface ThermometerCardProps {
  value: number | null;
  status: SensorBadgeStatus | null;
  subtitle?: string | null;
  loading: boolean;
  error: Error | null;
  onRetry: () => void;
}

const MIN_TEMP = 16;
const MAX_TEMP = 36;
const THRESHOLD_TEMP = 26;

export function ThermometerCard({
  value,
  status,
  subtitle,
  loading,
  error,
  onRetry,
}: ThermometerCardProps) {
  const theme = useTheme();
  const isDark = useIsDark();
  const [trackWidth, setTrackWidth] = useState(0);

  const safeTemp = value !== null ? Math.max(MIN_TEMP, Math.min(MAX_TEMP, value)) : 24;
  const isElevated = (value ?? 0) > THRESHOLD_TEMP;

  // Porcentaje dentro del rango (0 a 1)
  const tempRatio = (safeTemp - MIN_TEMP) / (MAX_TEMP - MIN_TEMP);

  const indicatorPos = useSharedValue(0.5);
  const cardScale = useSharedValue(1);

  useEffect(() => {
    indicatorPos.value = withSpring(tempRatio, {
      damping: 18,
      stiffness: 110,
    });
  }, [indicatorPos, tempRatio]);

  const indicatorAnimStyle = useAnimatedStyle(() => {
    const px = indicatorPos.value * Math.max(0, trackWidth - 24);
    return {
      transform: [{ translateX: px }],
    };
  });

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

  const handleTrackLayout = (e: LayoutChangeEvent) => {
    setTrackWidth(e.nativeEvent.layout.width);
  };

  const cardGradient = isDark
    ? (['#1B2028', '#151920'] as const)
    : (['#FFFFFF', '#FFFFFF'] as const);

  const activeColor = isElevated ? Palette.red500 : Palette.green500;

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
                    backgroundColor: isElevated
                      ? isDark
                        ? 'rgba(239, 68, 68, 0.16)'
                        : 'rgba(239, 68, 68, 0.12)'
                      : isDark
                        ? 'rgba(16, 185, 129, 0.16)'
                        : 'rgba(16, 185, 129, 0.12)',
                  },
                ]}>
                <Ionicons
                  name={isElevated ? 'thermometer' : 'thermometer-outline'}
                  size={20}
                  color={isElevated ? Palette.red500 : isDark ? Palette.green400 : Palette.green600}
                />
              </View>
              <View>
                <ThemedText style={[styles.title, { color: theme.textSecondary }]}>
                  Temperatura Ambiental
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

          {/* Skeleton de carga */}
          {loading && (
            <View style={styles.skeletonBlock}>
              <Skeleton width="45%" height={48} radius={Radius.md} />
              <Skeleton width="100%" height={16} radius={Radius.full} />
              <Skeleton width="80%" height={12} radius={Radius.sm} />
            </View>
          )}

          {/* Error */}
          {!loading && error && (
            <View style={styles.stateContainer}>
              <ThemedText
                style={[styles.errorText, { color: isDark ? Palette.red400 : Palette.red800 }]}>
                No se pudo cargar la temperatura: {error.message}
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

          {/* Vacío */}
          {!loading && !error && value === null && (
            <View style={styles.stateContainer}>
              <ThemedText style={[styles.emptyTitle, { color: theme.text }]}>
                Sin lecturas de temperatura
              </ThemedText>
              <ThemedText style={[styles.emptySubtitle, { color: theme.textSecondary }]}>
                Esperando datos del microcontrolador en readings.
              </ThemedText>
            </View>
          )}

          {/* Contenido con Termómetro Gradiente Dinámico */}
          {!loading && !error && value !== null && (
            <View style={styles.content}>
              {/* Valor grande */}
              <View style={styles.valueRow}>
                <View style={styles.numberRow}>
                  <AnimatedNumber
                    value={value}
                    decimals={1}
                    style={[
                      styles.valueNumber,
                      { color: isElevated ? (isDark ? Palette.red400 : Palette.red800) : theme.text },
                    ]}
                  />
                  <ThemedText style={[styles.valueUnit, { color: theme.textSecondary }]}>
                    °C
                  </ThemedText>
                </View>

                <View
                  style={[
                    styles.adviceBadge,
                    {
                      backgroundColor: isElevated
                        ? isDark
                          ? 'rgba(239, 68, 68, 0.15)'
                          : 'rgba(239, 68, 68, 0.10)'
                        : isDark
                          ? 'rgba(16, 185, 129, 0.14)'
                          : 'rgba(16, 185, 129, 0.08)',
                      borderColor: isElevated
                        ? isDark
                          ? 'rgba(239, 68, 68, 0.3)'
                          : 'rgba(239, 68, 68, 0.2)'
                        : isDark
                          ? 'rgba(16, 185, 129, 0.3)'
                          : 'rgba(16, 185, 129, 0.2)',
                    },
                  ]}>
                  <ThemedText
                    style={[
                      styles.adviceText,
                      {
                        color: isElevated
                          ? isDark
                            ? Palette.red400
                            : Palette.red800
                          : isDark
                            ? Palette.green400
                            : Palette.green700,
                      },
                    ]}>
                    {isElevated ? 'Estrés Térmico Activo' : 'Rango Fisiológico Estable'}
                  </ThemedText>
                </View>
              </View>

              {/* Barra de Gradiente Térmico */}
              <View style={styles.trackWrapper} onLayout={handleTrackLayout}>
                {/* Fondo Gradiente: Verde -> Ámbar -> Rojo */}
                <LinearGradient
                  colors={[
                    '#10B981', // 16°C
                    '#34D399', // 20°C
                    '#FBBF24', // 24°C
                    '#F59E0B', // 26°C (umbral)
                    '#EF4444', // 30°C
                    '#B91C1C', // 36°C
                  ]}
                  start={{ x: 0, y: 0.5 }}
                  end={{ x: 1, y: 0.5 }}
                  style={styles.gradientTrack}
                />

                {/* Línea del umbral crítico en 26°C (50% de la barra) */}
                <View style={styles.thresholdMarkerLine} pointerEvents="none" />

                {/* Indicador pulsante deslizante */}
                {trackWidth > 0 && (
                  <Animated.View style={[styles.indicatorWrapper, indicatorAnimStyle]}>
                    <View
                      style={[
                        styles.indicatorThumb,
                        {
                          borderColor: activeColor,
                          backgroundColor: isDark ? Palette.ink900 : '#FFFFFF',
                          shadowColor: activeColor,
                        },
                      ]}>
                      <PulseDot color={activeColor} size={8} />
                    </View>
                  </Animated.View>
                )}
              </View>

              {/* Escala y Etiquetas de Referencia */}
              <View style={styles.scaleRow}>
                <ThemedText style={[styles.scaleLabel, { color: theme.textTertiary }]}>
                  {MIN_TEMP}°C
                </ThemedText>
                <ThemedText style={[styles.scaleLabel, { color: theme.textTertiary }]}>
                  22°C
                </ThemedText>
                <View style={styles.thresholdLabelBlock}>
                  <ThemedText
                    style={[
                      styles.scaleLabelBold,
                      { color: isDark ? Palette.red400 : Palette.red800 },
                    ]}>
                    26°C Límite
                  </ThemedText>
                </View>
                <ThemedText style={[styles.scaleLabel, { color: theme.textTertiary }]}>
                  {MAX_TEMP}°C
                </ThemedText>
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
  content: {
    gap: Spacing.three,
    marginTop: Spacing.one,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  numberRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  valueNumber: {
    fontFamily: Fonts.bold,
    fontSize: 40,
    lineHeight: 46,
    letterSpacing: -0.5,
  },
  valueUnit: {
    fontFamily: Fonts.semiBold,
    fontSize: 22,
    lineHeight: 28,
  },
  adviceBadge: {
    paddingHorizontal: Spacing.two,
    paddingVertical: 5,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  adviceText: {
    fontFamily: Fonts.medium,
    fontSize: 11.5,
  },
  trackWrapper: {
    height: 26,
    justifyContent: 'center',
    position: 'relative',
    marginVertical: Spacing.one,
  },
  gradientTrack: {
    height: 12,
    borderRadius: 6,
    width: '100%',
  },
  thresholdMarkerLine: {
    position: 'absolute',
    left: '50%',
    top: 4,
    bottom: 4,
    width: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    borderRadius: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.3,
    shadowRadius: 2,
    elevation: 2,
  },
  indicatorWrapper: {
    position: 'absolute',
    left: 0,
    top: 1,
    zIndex: 10,
  },
  indicatorThumb: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 5,
    elevation: 4,
  },
  scaleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  scaleLabel: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 11.5,
  },
  thresholdLabelBlock: {
    alignItems: 'center',
  },
  scaleLabelBold: {
    fontFamily: Fonts.semiBold,
    fontSize: 11,
  },
  skeletonBlock: {
    gap: Spacing.three,
    paddingVertical: Spacing.two,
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
