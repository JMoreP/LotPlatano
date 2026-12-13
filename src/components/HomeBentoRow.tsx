import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import { GradientCard } from '@/components/ui/GradientCard';
import { Skeleton } from '@/components/ui/Skeleton';
import { Fonts, Palette, Radius, Spacing } from '@/constants/theme';
import { useIsDark, useTheme } from '@/hooks/use-theme';
import { triggerHaptic } from '@/utils/haptics';
import type { EstadoFenologico } from '@/utils/phenology';
import type { SensorBadgeStatus } from '@/utils/sensorStatus';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface HomeBentoRowProps {
  temperature: number | null;
  temperatureStatus: SensorBadgeStatus | null;
  loading: boolean;
  phenology: EstadoFenologico;
  onPressCultivo: () => void;
}

const MIN_TEMP = 16;
const MAX_TEMP = 36;
const THRESHOLD_TEMP = 26;

const RING_SIZE = 46;
const RING_STROKE = 5.5;
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const THERMAL_BAR_HEIGHTS = [14, 22, 18, 28, 34, 24, 16] as const;

export function HomeBentoRow({
  temperature,
  temperatureStatus,
  loading,
  phenology,
  onPressCultivo,
}: HomeBentoRowProps) {
  const theme = useTheme();
  const isDark = useIsDark();

  const safeTemp =
    temperature !== null ? Math.max(MIN_TEMP, Math.min(MAX_TEMP, temperature)) : 24;
  const isElevated = (temperature ?? 0) > THRESHOLD_TEMP;
  const tempRatio = (safeTemp - MIN_TEMP) / (MAX_TEMP - MIN_TEMP);
  const activeBarIndex = Math.min(
    THERMAL_BAR_HEIGHTS.length - 1,
    Math.max(0, Math.round(tempRatio * (THERMAL_BAR_HEIGHTS.length - 1)))
  );

  // Anillo animado del ciclo fenológico (estilo Imagen 2 y 4)
  const ringProgress = useSharedValue(0);

  useEffect(() => {
    const pct = Math.max(0.04, Math.min(1, phenology.porcentajeCiclo / 100));
    ringProgress.set(
      withTiming(pct, { duration: 800, easing: Easing.out(Easing.cubic) })
    );
  }, [phenology.porcentajeCiclo, ringProgress]);

  const animatedRingProps = useAnimatedProps(() => ({
    strokeDashoffset: RING_CIRCUMFERENCE * (1 - ringProgress.value),
  }));

  const tempCardGradient = isDark
    ? (['#1C212C', '#161B24'] as const)
    : (['#FFF6EE', '#FFEFE2'] as const);

  const cultivoCardGradient = isDark
    ? (['#1C212C', '#161B24'] as const)
    : (['#EFFAF3', '#E6F6EC'] as const);

  const tempAccent = isElevated ? '#F97316' : '#F59E0B';
  const tempMutedBar = isDark ? 'rgba(245, 158, 11, 0.20)' : 'rgba(245, 158, 11, 0.22)';
  const ringTrack = isDark ? 'rgba(16, 185, 129, 0.18)' : 'rgba(16, 185, 129, 0.16)';

  return (
    <View style={styles.bentoGrid}>
      {/* Tarjeta Bento Izquierda: Temperatura (micro-barras estilo referencia) */}
      <View style={styles.bentoCol}>
        <GradientCard
          gradient={tempCardGradient}
          padding={Spacing.four}
          style={styles.bentoCard}>
          <View style={styles.cardHeader}>
            <Ionicons
              name={isElevated ? 'flame' : 'thermometer'}
              size={18}
              color={tempAccent}
            />
            <ThemedText style={[styles.cardLabel, { color: theme.text }]}>
              Temperatura
            </ThemedText>
          </View>

          {loading ? (
            <View style={styles.skeletonBlock}>
              <Skeleton width={76} height={28} radius={Radius.sm} />
              <Skeleton width={46} height={32} radius={Radius.sm} />
            </View>
          ) : temperature !== null ? (
            <View style={styles.cardBottomRow}>
              <View style={styles.metricCol}>
                <AnimatedNumber
                  value={temperature}
                  decimals={1}
                  style={[styles.bigValue, { color: theme.text }]}
                />
                <ThemedText style={[styles.unitBelow, { color: theme.textTertiary }]}>
                  {`°C · ${temperatureStatus?.label ?? 'Normal'}`}
                </ThemedText>
              </View>

              {/* Micro-barras verticales con barra activa destacada */}
              <View style={styles.miniBarsRow}>
                {THERMAL_BAR_HEIGHTS.map((barH, idx) => {
                  const isActive = idx === activeBarIndex;
                  return (
                    <View
                      key={idx}
                      style={[
                        styles.miniBar,
                        {
                          height: barH,
                          backgroundColor: isActive ? tempAccent : tempMutedBar,
                        },
                      ]}
                    />
                  );
                })}
              </View>
            </View>
          ) : (
            <ThemedText style={[styles.emptyCardText, { color: theme.textTertiary }]}>
              Sin lectura
            </ThemedText>
          )}
        </GradientCard>
      </View>

      {/* Tarjeta Bento Derecha: Cultivo (anillo circular SVG estilo referencia) */}
      <Pressable
        onPress={() => {
          triggerHaptic('light');
          onPressCultivo();
        }}
        style={({ pressed }) => [styles.bentoCol, pressed && styles.pressed]}>
        <GradientCard
          gradient={cultivoCardGradient}
          padding={Spacing.four}
          style={styles.bentoCard}>
          <View style={styles.cardHeader}>
            <Ionicons name="leaf" size={18} color={Palette.green500} />
            <ThemedText style={[styles.cardLabel, { color: theme.text }]}>
              Cultivo
            </ThemedText>
          </View>

          <View style={styles.cardBottomRow}>
            <View style={styles.metricCol}>
              <ThemedText style={[styles.bigValue, { color: theme.text }]}>
                {`Día ${phenology.diasTranscurridos}`}
              </ThemedText>
              <ThemedText
                numberOfLines={1}
                style={[styles.unitBelow, { color: theme.textTertiary }]}>
                {`de 300 · ${phenology.humedadMin}–${phenology.humedadMax}%`}
              </ThemedText>
            </View>

            {/* Anillo circular limpio estilo Calories / Water */}
            <View style={styles.ringBox}>
              <Svg width={RING_SIZE} height={RING_SIZE} viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}>
                <Circle
                  cx={RING_SIZE / 2}
                  cy={RING_SIZE / 2}
                  r={RING_RADIUS}
                  stroke={ringTrack}
                  strokeWidth={RING_STROKE}
                  fill="none"
                />
                <AnimatedCircle
                  cx={RING_SIZE / 2}
                  cy={RING_SIZE / 2}
                  r={RING_RADIUS}
                  stroke={Palette.green500}
                  strokeWidth={RING_STROKE}
                  strokeDasharray={`${RING_CIRCUMFERENCE} ${RING_CIRCUMFERENCE}`}
                  animatedProps={animatedRingProps}
                  strokeLinecap="round"
                  fill="none"
                  originX={RING_SIZE / 2}
                  originY={RING_SIZE / 2}
                  rotation={-90}
                />
              </Svg>
            </View>
          </View>
        </GradientCard>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bentoGrid: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  bentoCol: {
    flex: 1,
  },
  bentoCard: {
    flex: 1,
    justifyContent: 'space-between',
    minHeight: 124,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  cardLabel: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 14.5,
    letterSpacing: -0.2,
  },
  skeletonBlock: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: Spacing.three,
  },
  cardBottomRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: Spacing.three,
    gap: 6,
  },
  metricCol: {
    flex: 1,
    gap: 2,
  },
  bigValue: {
    fontFamily: Fonts.sansBold,
    fontSize: 23,
    lineHeight: 27,
    letterSpacing: -0.6,
    fontVariant: ['tabular-nums'],
  },
  unitBelow: {
    fontFamily: Fonts.sans,
    fontSize: 11.5,
    lineHeight: 15,
    fontVariant: ['tabular-nums'],
  },
  miniBarsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 3.5,
    height: 36,
    paddingBottom: 2,
  },
  miniBar: {
    width: 4.5,
    borderRadius: 3,
  },
  ringBox: {
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCardText: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    marginTop: Spacing.three,
  },
  pressed: {
    opacity: 0.84,
  },
});
