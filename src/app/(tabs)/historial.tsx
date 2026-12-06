import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MetricChartCard } from '@/components/MetricChartCard';
import { RangeSelector } from '@/components/RangeSelector';
import { ThemedText } from '@/components/themed-text';
import { BottomTabInset, Fonts, Palette, Spacing } from '@/constants/theme';
import { useIsDark, useTheme } from '@/hooks/use-theme';
import { type TimeRange, useReadingsRange } from '@/hooks/useReadingsRange';
import { aggregateReadingsForCharts } from '@/utils/readingsAggregation';

export default function HistorialScreen() {
  const theme = useTheme();
  const isDark = useIsDark();
  const insets = useSafeAreaInsets();
  const [selectedRange, setSelectedRange] = useState<TimeRange>('hoy');
  const { data: readings, loading, error, retry } = useReadingsRange(selectedRange);

  const { humidityData, temperatureData } = useMemo(
    () => aggregateReadingsForCharts(readings, selectedRange),
    [readings, selectedRange]
  );

  const humidityAccent = isDark ? Palette.sky400 : Palette.sky500;
  const temperatureAccent = isDark ? Palette.amber400 : Palette.amber500;

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + Spacing.three },
        ]}>
        {/* Cabecera Editorial */}
        <View style={styles.editorialHeader}>
          <ThemedText style={[styles.editorialTitle, { color: theme.text }]}>
            Analítica del Lote
          </ThemedText>
          <ThemedText style={[styles.editorialSubtitle, { color: theme.textSecondary }]}>
            Tendencias de humedad y temperatura
          </ThemedText>
        </View>

        <RangeSelector selectedRange={selectedRange} onSelectRange={setSelectedRange} />

        <ThemedText style={[styles.rangeHint, { color: theme.textSecondary }]}>
          {selectedRange === 'hoy'
            ? 'Agrupado por hora (últimas 24 horas)'
            : selectedRange === 'semana'
              ? 'Agrupado por día (últimos 7 días)'
              : 'Agrupado por día (últimos 30 días)'}
        </ThemedText>

        <MetricChartCard
          title="Humedad del Suelo"
          unit="%"
          iconName="water-outline"
          accentColor={humidityAccent}
          iconTintBg="rgba(14, 165, 233, 0.12)"
          data={humidityData}
          loading={loading}
          error={error}
          onRetry={retry}
          maxValue={100}
        />

        <MetricChartCard
          title="Temperatura"
          unit="°C"
          iconName="thermometer-outline"
          accentColor={temperatureAccent}
          iconTintBg="rgba(245, 158, 11, 0.12)"
          data={temperatureData}
          loading={loading}
          error={error}
          onRetry={retry}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  content: {
    padding: Spacing.four,
    paddingBottom: BottomTabInset + Spacing.five,
    gap: Spacing.four,
  },
  rangeHint: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    lineHeight: 18,
  },
  editorialHeader: {
    gap: 4,
    marginBottom: Spacing.one,
  },
  editorialTitle: {
    fontFamily: Fonts.sansExtraBold,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.6,
  },
  editorialSubtitle: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    lineHeight: 18,
  },
});
