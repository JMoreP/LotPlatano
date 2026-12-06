import type { TimeRange } from '@/hooks/useReadingsRange';
import type { Reading } from '@/types/firestore';

export interface ChartDataPoint {
  value: number;
  label: string;
}

export interface AggregatedReadings {
  humidityData: ChartDataPoint[];
  temperatureData: ChartDataPoint[];
}

interface BucketAccumulator {
  label: string;
  humiditySum: number;
  temperatureSum: number;
  count: number;
}

function roundToOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

function getBucketMeta(date: Date, range: TimeRange): { key: string; label: string } {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();

  if (range === 'hoy') {
    const hour = date.getHours();
    const hourStr = String(hour).padStart(2, '0');
    return {
      key: `${year}-${month}-${day}-${hour}`,
      label: `${hourStr}h`,
    };
  }

  const dayStr = String(day).padStart(2, '0');
  const monthStr = String(month).padStart(2, '0');
  return {
    key: `${year}-${month}-${day}`,
    label: `${dayStr}/${monthStr}`,
  };
}

/**
 * Agrupa las lecturas por hora (`hoy`) o por día (`semana` / `mes`) calculando promedios
 * para evitar saturar los gráficos de `react-native-gifted-charts`.
 */
export function aggregateReadingsForCharts(
  readings: Reading[],
  range: TimeRange
): AggregatedReadings {
  if (readings.length === 0) {
    return { humidityData: [], temperatureData: [] };
  }

  const buckets = new Map<string, BucketAccumulator>();

  for (const reading of readings) {
    if (!reading.timestamp || typeof reading.timestamp.toDate !== 'function') {
      continue;
    }

    const { key, label } = getBucketMeta(reading.timestamp.toDate(), range);
    const existing = buckets.get(key);

    if (existing) {
      existing.humiditySum += reading.humedad;
      existing.temperatureSum += reading.temperatura;
      existing.count += 1;
    } else {
      buckets.set(key, {
        label,
        humiditySum: reading.humedad,
        temperatureSum: reading.temperatura,
        count: 1,
      });
    }
  }

  const humidityData: ChartDataPoint[] = [];
  const temperatureData: ChartDataPoint[] = [];

  for (const bucket of buckets.values()) {
    humidityData.push({
      value: roundToOneDecimal(bucket.humiditySum / bucket.count),
      label: bucket.label,
    });
    temperatureData.push({
      value: roundToOneDecimal(bucket.temperatureSum / bucket.count),
      label: bucket.label,
    });
  }

  return { humidityData, temperatureData };
}
