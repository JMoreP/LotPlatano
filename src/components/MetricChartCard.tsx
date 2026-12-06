import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import type { ComponentProps } from 'react';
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
  iconTintBg: string;
  data: ChartDataPoint[];
  loading: boolean;
  error: Error | null;
  onRetry: () => void;
  maxValue?: number;
}

/**
 * Tarjeta con gráfico de área/línea (`react-native-gifted-charts`), AnimatedNumber y Skeleton.
 */
export function MetricChartCard({
  title,
  unit,
  iconName,
  accentColor,
  iconTintBg,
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
  const latestPoint = data.length > 0 ? data[data.length - 1] : null;

  return (
    <GradientCard padding={Spacing.four}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={[styles.iconCircle, { backgroundColor: iconTintBg }]}>
            <Ionicons name={iconName} size={20} color={accentColor} />
          </View>
          <ThemedText style={[styles.title, { color: theme.text }]}>{title}</ThemedText>
        </View>

        {!loading && !error && latestPoint && (
          <View style={styles.currentValueRow}>
            <AnimatedNumber
              value={latestPoint.value}
              decimals={1}
              suffix={unit}
              style={{
                fontFamily: Fonts.sansExtraBold,
                fontSize: 22,
                lineHeight: 26,
                color: accentColor,
              }}
            />
          </View>
        )}
      </View>

      {loading && (
        <View style={styles.skeletonContainer}>
          <Skeleton width="40%" height={14} radius={Radius.sm} />
          <Skeleton width="100%" height={190} radius={Radius.lg} />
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
            style={({ pressed }) => [styles.retryShadow, pressed && styles.pressed]}>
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
            height={190}
            areaChart
            curved
            isAnimated
            color={accentColor}
            thickness={3}
            dataPointsColor={accentColor}
            dataPointsRadius={4}
            startFillColor={accentColor}
            endFillColor={accentColor}
            startOpacity={0.25}
            endOpacity={0.02}
            spacing={44}
            initialSpacing={16}
            endSpacing={16}
            maxValue={maxValue}
            noOfSections={4}
            yAxisLabelWidth={44}
            yAxisLabelSuffix={unit}
            yAxisTextStyle={{
              fontFamily: Fonts.sansSemiBold,
              color: theme.textSecondary,
              fontSize: 11,
            }}
            xAxisLabelTextStyle={{
              fontFamily: Fonts.sansSemiBold,
              color: theme.textSecondary,
              fontSize: 11,
            }}
            rulesColor={theme.border}
            xAxisColor="transparent"
            yAxisColor="transparent"
            showFractionalValues={false}
          />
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
    gap: Spacing.two,
    flexShrink: 1,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 16,
    lineHeight: 22,
  },
  currentValueRow: {
    alignItems: 'flex-end',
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
  retryShadow: {
    borderRadius: Radius.full,
    shadowColor: Palette.green600,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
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
});
