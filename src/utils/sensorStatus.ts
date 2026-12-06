import Ionicons from '@expo/vector-icons/Ionicons';
import type { Timestamp } from 'firebase/firestore';
import type { ComponentProps } from 'react';

import { Palette } from '@/constants/theme';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

const TEN_MINUTES_MS = 10 * 60 * 1000;

export interface SensorBadgeStatus {
  iconName: IoniconName;
  label: string;
  fg: string;
  bg: string;
}

/**
 * Determina si el dispositivo está en línea verificando que `lastSeen` tenga menos de 10 minutos.
 */
export function isDeviceOnline(
  lastSeen: Timestamp | null | undefined,
  nowMs: number
): boolean {
  if (!lastSeen || typeof lastSeen.toMillis !== 'function') {
    return false;
  }
  return nowMs - lastSeen.toMillis() < TEN_MINUTES_MS;
}

/**
 * Calcula los minutos transcurridos desde un Timestamp de Firestore hasta `nowMs`.
 */
export function getMinutesAgo(
  timestamp: Timestamp | null | undefined,
  nowMs: number
): number | null {
  if (!timestamp || typeof timestamp.toMillis !== 'function') {
    return null;
  }
  return Math.max(0, Math.floor((nowMs - timestamp.toMillis()) / 60000));
}

/**
 * Formatea un Timestamp en formato `HH:mm`.
 */
export function formatTimeHHmm(timestamp: Timestamp | null | undefined): string {
  if (!timestamp || typeof timestamp.toDate !== 'function') {
    return '--:--';
  }
  const date = timestamp.toDate();
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

/**
 * Clasifica la humedad del suelo según los umbrales agronómicos del cultivo de plátano.
 */
export function getHumidityStatus(humedad: number, isDark = false): SensorBadgeStatus {
  if (humedad < 35) {
    return {
      iconName: 'warning-outline',
      label: 'Seco',
      fg: isDark ? Palette.amber400 : Palette.amber800,
      bg: isDark ? 'rgba(245, 158, 11, 0.16)' : Palette.amber100,
    };
  }
  if (humedad <= 65) {
    return {
      iconName: 'leaf-outline',
      label: 'Óptimo',
      fg: isDark ? Palette.green400 : Palette.green800,
      bg: isDark ? 'rgba(16, 185, 129, 0.16)' : 'rgba(5, 150, 105, 0.12)',
    };
  }
  return {
    iconName: 'water-outline',
    label: 'Saturado',
    fg: isDark ? Palette.sky400 : Palette.sky800,
    bg: isDark ? 'rgba(14, 165, 233, 0.16)' : Palette.sky100,
  };
}

/**
 * Clasifica la temperatura según el umbral de estabilidad térmica.
 */
export function getTemperatureStatus(temperatura: number, isDark = false): SensorBadgeStatus {
  if (temperatura <= 26) {
    return {
      iconName: 'leaf-outline',
      label: 'Estable',
      fg: isDark ? Palette.green400 : Palette.green800,
      bg: isDark ? 'rgba(16, 185, 129, 0.16)' : 'rgba(5, 150, 105, 0.12)',
    };
  }
  return {
    iconName: 'warning-outline',
    label: 'Elevada',
    fg: isDark ? Palette.red400 : Palette.red800,
    bg: isDark ? 'rgba(239, 68, 68, 0.16)' : Palette.red100,
  };
}
