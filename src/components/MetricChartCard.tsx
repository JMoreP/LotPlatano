import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { type ComponentProps, useMemo } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { LineChart } from 'react-native-gifted-charts';

import { ThemedText } from '@/components/themed-text';
import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import { GradientCard } from '@/components/ui/GradientCard';
import { Skeleton } from '@/components/ui/Skeleton';
import { Fonts, Palette, Radius, Spacing } from '@/constants/theme';
import { useIsDark, useTheme } from '@/hooks/use-theme';
import type { ChartDataPoint } from '@/utils/readingsAggregation';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

interface MetricChartCardProps {
  title: string;
  unit: string;
  iconName: IoniconName;
  accentColor: string;
  iconTintBg?: string;
  data: ChartDataPoint[];
  loading: boolean;
  error: Error | null;
  onRetry: () => void;
  maxValue?: number;
}

const RULER_TICKS = Array.from({ length: 28 }, (_, i) => i);

/**
 * Tarjeta analítica estilo Apple/Samsung Health:
 * KPIs en cabecera (última lectura + promedio + pico), curva spline limpia y regla de micro-ticks.
 */
export function MetricChartCard({
  title,
  unit,
  iconName,
  accentColor,
  data,
  loading,
  error,
  onRetry,
  maxValue,
}: MetricChartCardProps) {
  const theme = useTheme();
  const isDark = useIsDark();
  const { width: windowWidth } = useWindowDimensions();
  const chartWidth = Math.max(200, windowWidth - 116);

  const stats = useMemo(() => {
    if (data.length === 0) return null;
    const latest = data[data.length - 1].value;
    let sum = 0;
    let peak = data[0].value;
    for (const pt of data) {
      sum += pt.value;
      if (pt.value > peak) peak = pt.value;
    }
    return {
      latest,
      avg: sum / data.length,
      peak,
    };
  }, [data]);

  return (
    <GradientCard padding={Spacing.four}>
      {/* Cabecera limpia: ícono directo + título + badge de pico */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Ionicons name={iconName} size={19} color={accentColor} />
          <ThemedText style={[styles.title, { color: theme.text }]}>{title}</ThemedText>
        </View>

        {!loading && !error && stats && (
          <View
            style={[
              styles.peakPill,
              {
                backgroundColor: isDark ? '#262C38' : '#111827',
              },
            ]}>
            <ThemedText style={styles.peakPillText}>
              {`máx ${stats.peak.toFixed(1)}${unit}`}
            </ThemedText>
          </View>
        )}
      </View>

      {/* Fila de KPIs estilo Imagen 2 (valor actual + promedio) */}
      {!loading && !error && stats && (
        <View style={styles.kpiRow}>
          <View style={styles.kpiCol}>
            <AnimatedNumber
              value={stats.latest}
              decimals={1}
              suffix={unit}
              style={[styles.kpiPrimary, { color: theme.text }]}
            />
            <ThemedText style={[styles.kpiCaption, { color: theme.textTertiary }]}>
              última lectura
            </ThemedText>
          </View>

          <View style={styles.kpiCol}>
            <ThemedText style={[styles.kpiSecondary, { color: theme.text }]}>
              {`${stats.avg.toFixed(1)}${unit}`}
            </ThemedText>
            <ThemedText style={[styles.kpiCaption, { color: theme.textTertiary }]}>
              promedio
            </ThemedText>
          </View>
        </View>
      )}

      {loading && (
        <View style={styles.skeletonContainer}>
          <Skeleton width="55%" height={28} radius={Radius.sm} />
          <Skeleton width="100%" height={180} radius={Radius.lg} />
        </View>
      )}

      {!loading && error && (
        <View style={styles.stateContainer}>
          <ThemedText
            style={[styles.errorText, { color: isDark ? Palette.red400 : Palette.red800 }]}>
            Error al consultar historial: {error.message}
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
              <ThemedText style={styles.retryText}>Reintentar</ThemedText>
            </LinearGradient>
          </Pressable>
        </View>
      )}

      {!loading && !error && data.length === 0 && (
        <View style={styles.stateContainer}>
          <ThemedText style={[styles.emptyTitle, { color: theme.text }]}>Sin datos</ThemedText>
          <ThemedText style={[styles.emptySubtitle, { color: theme.textSecondary }]}>
            No hay lecturas registradas para el rango seleccionado.
          </ThemedText>
        </View>
      )}

      {!loading && !error && data.length > 0 && (
        <View style={styles.chartWrapper}>
          <LineChart
            data={data}
            width={chartWidth}
            height={176}
            areaChart
            curved
            isAnimated
            color={accentColor}
            thickness={2.8}
            dataPointsColor={accentColor}
            dataPointsRadius={3.5}
            startFillColor={accentColor}
            endFillColor={accentColor}
            startOpacity={0.22}
            endOpacity={0.01}
            spacing={44}
            initialSpacing={16}
            endSpacing={16}
            maxValue={maxValue}
            noOfSections={4}
            yAxisLabelWidth={42}
            yAxisLabelSuffix={unit}
            yAxisTextStyle={{
              fontFamily: Fonts.sans,
              color: theme.textTertiary,
              fontSize: 10.5,
            }}
            xAxisLabelTextStyle={{
              fontFamily: Fonts.sansSemiBold,
              color: theme.textSecondary,
              fontSize: 10.5,
            }}
            rulesColor={isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.05)'}
            xAxisColor="transparent"
            yAxisColor="transparent"
            showFractionalValues={false}
          />

          {/* Regla de micro-ticks sutiles estilo referencia 3 */}
          <View style={styles.rulerRow}>
            {RULER_TICKS.map((idx) => (
              <View
                key={idx}
                style={[
                  styles.rulerTick,
                  {
                    height: idx % 7 === 0 ? 7 : 4,
                    backgroundColor: isDark
                      ? 'rgba(255,255,255,0.12)'
                      : 'rgba(15,23,42,0.10)',
                  },
                ]}
              />
            ))}
          </View>
        </View>
      )}
    </GradientCard>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  title: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 15.5,
    lineHeight: 20,
    letterSpacing: -0.2,
  },
  peakPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  peakPillText: {
    fontFamily: Fonts.sansBold,
    fontSize: 11,
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },
  kpiRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.five,
    marginTop: Spacing.three,
  },
  kpiCol: {
    gap: 1,
  },
  kpiPrimary: {
    fontFamily: Fonts.sansExtraBold,
    fontSize: 28,
    lineHeight: 33,
    letterSpacing: -0.8,
    fontVariant: ['tabular-nums'],
  },
  kpiSecondary: {
    fontFamily: Fonts.sansBold,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
  },
  kpiCaption: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    lineHeight: 16,
  },
  skeletonContainer: {
    marginTop: Spacing.three,
    gap: Spacing.two,
  },
  stateContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.four,
    gap: Spacing.two,
  },
  emptyTitle: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 16,
    lineHeight: 22,
  },
  emptySubtitle: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    lineHeight: 16,
    textAlign: 'center',
  },
  errorText: {
    fontFamily: Fonts.sans,
    fontSize: 14,
    lineHeight: 20,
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
  retryText: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 14,
    lineHeight: 18,
    color: '#FFFFFF',
  },
  pressed: {
    opacity: 0.85,
  },
  chartWrapper: {
    marginTop: Spacing.three,
    overflow: 'hidden',
  },
  rulerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    marginTop: 6,
  },
  rulerTick: {
    width: 1.2,
    borderRadius: 1,
  },
});
