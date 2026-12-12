import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DeviceStatusHeader } from '@/components/DeviceStatusHeader';
import { ShareReportModal } from '@/components/ShareReportModal';
import { SoilMoistureWaveCard } from '@/components/SoilMoistureWaveCard';
import { ThemedText } from '@/components/themed-text';
import { ThermometerCard } from '@/components/ThermometerCard';
import { BottomTabInset, Fonts, Palette, Radius, Spacing } from '@/constants/theme';
import { useSettings } from '@/context/SettingsContext';
import { useIsDark, useTheme } from '@/hooks/use-theme';
import { useAlerts } from '@/hooks/useAlerts';
import { useDeviceStatus } from '@/hooks/useDeviceStatus';
import { useLatestReading } from '@/hooks/useLatestReading';
import { triggerHaptic } from '@/utils/haptics';
import { calcularEstadoFenologico, type EstadoFenologico } from '@/utils/phenology';
import {
  getHumidityStatus,
  getMinutesAgo,
  getTemperatureStatus,
} from '@/utils/sensorStatus';

type DemoPreset = 'live' | 'dry' | 'optimal' | 'saturated';

interface DemoValues {
  humedad: number;
  temperatura: number;
  label: string;
}

const DEMO_PRESETS: Record<Exclude<DemoPreset, 'live'>, DemoValues> = {
  dry: {
    humedad: 20.0,
    temperatura: 28.5,
    label: '20% Seco',
  },
  optimal: {
    humedad: 52.0,
    temperatura: 24.2,
    label: '52% Óptimo',
  },
  saturated: {
    humedad: 80.0,
    temperatura: 27.8,
    label: '80% Saturado',
  },
};

export default function InicioScreen() {
  const router = useRouter();
  const theme = useTheme();
  const isDark = useIsDark();
  const insets = useSafeAreaInsets();

  const { data: activeAlerts } = useAlerts(false);

  const {
    data: device,
    loading: deviceLoading,
    error: deviceError,
    retry: retryDevice,
  } = useDeviceStatus();

  const {
    data: reading,
    loading: readingLoading,
    error: readingError,
    retry: retryReading,
  } = useLatestReading();

  const { plantingDate } = useSettings();
  const phenologyState = useMemo<EstadoFenologico>(() => {
    return calcularEstadoFenologico(plantingDate);
  }, [plantingDate]);
  const [shareModalVisible, setShareModalVisible] = useState(false);

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [showDemoToolbar, setShowDemoToolbar] = useState(false);
  const [activePreset, setActivePreset] = useState<DemoPreset>('live');

  useEffect(() => {
    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  const handleToggleDemoBar = () => {
    triggerHaptic('light');
    setShowDemoToolbar((prev) => !prev);
  };

  const handleSelectPreset = (preset: DemoPreset) => {
    triggerHaptic('medium');
    setActivePreset(preset);
  };

  // Determinar valores a renderizar: datos simulados o datos reales de Firestore
  const isDemoActive = activePreset !== 'live';
  const effectiveHumidity = isDemoActive
    ? DEMO_PRESETS[activePreset].humedad
    : reading?.humedad ?? null;

  const effectiveTemperature = isDemoActive
    ? DEMO_PRESETS[activePreset].temperatura
    : reading?.temperatura ?? null;

  const minutesAgo = reading ? getMinutesAgo(reading.timestamp, nowMs) : null;
  const timeSubtitle = isDemoActive
    ? 'Modo Simulación Demo'
    : minutesAgo !== null
      ? `Hace ${minutesAgo} min`
      : null;

  const humidityStatus =
    effectiveHumidity !== null ? getHumidityStatus(effectiveHumidity, isDark) : null;
  const temperatureStatus =
    effectiveTemperature !== null
      ? getTemperatureStatus(effectiveTemperature, isDark)
      : null;

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + Spacing.three },
        ]}>
        {/* Cabecera con estado de conexión del ESP32 */}
        <DeviceStatusHeader
          title="Monitoreo Plátano"
          device={device}
          loading={deviceLoading}
          error={deviceError}
          nowMs={nowMs}
          onRetry={retryDevice}
          lastReadingTimestamp={reading?.timestamp ?? null}
          onPressShare={() => setShareModalVisible(true)}
          unreadAlertsCount={activeAlerts.length}
          onPressAlerts={() => router.push('/alertas')}
        />

        {/* Barra de control para Modo Demo / Vista Previa Animada */}
        <View style={styles.sectionHeader}>
          <ThemedText style={[styles.sectionTitle, { color: theme.textSecondary }]}>
            Telemetría en Vivo
          </ThemedText>

          <Pressable
            onPress={handleToggleDemoBar}
            style={({ pressed }) => [
              styles.demoToggleBtn,
              {
                backgroundColor: showDemoToolbar
                  ? isDark
                    ? 'rgba(52, 211, 153, 0.18)'
                    : 'rgba(5, 150, 105, 0.12)'
                  : isDark
                    ? 'rgba(255, 255, 255, 0.06)'
                    : 'rgba(0, 0, 0, 0.05)',
                borderColor: showDemoToolbar
                  ? isDark
                    ? Palette.green400
                    : Palette.green600
                  : theme.borderSubtle,
              },
              pressed && styles.pressed,
            ]}>
            <Ionicons
              name={showDemoToolbar ? 'sparkles' : 'sparkles-outline'}
              size={13}
              color={
                showDemoToolbar
                  ? isDark
                    ? Palette.green400
                    : Palette.green600
                  : theme.textSecondary
              }
            />
            <ThemedText
              style={[
                styles.demoToggleText,
                {
                  color: showDemoToolbar
                    ? isDark
                      ? Palette.green400
                      : Palette.green600
                    : theme.textSecondary,
                },
              ]}>
              Vista Previa Animada
            </ThemedText>
          </Pressable>
        </View>

        {/* Panel selector interactivo de Demo */}
        {showDemoToolbar && (
          <View
            style={[
              styles.demoToolbarCard,
              {
                backgroundColor: isDark
                  ? 'rgba(24, 24, 27, 0.75)'
                  : 'rgba(255, 255, 255, 0.85)',
                borderColor: theme.borderSubtle,
              },
            ]}>
            <ThemedText style={[styles.demoToolbarNotice, { color: theme.textTertiary }]}>
              Prueba la dinámica de fluidos y termómetro en tiempo real:
            </ThemedText>

            <View style={styles.demoChipsRow}>
              {/* Opción En Vivo */}
              <Pressable
                onPress={() => handleSelectPreset('live')}
                style={[
                  styles.demoChip,
                  activePreset === 'live' && styles.demoChipActive,
                  {
                    backgroundColor:
                      activePreset === 'live'
                        ? isDark
                          ? 'rgba(52, 211, 153, 0.22)'
                          : 'rgba(16, 185, 129, 0.15)'
                        : isDark
                          ? 'rgba(255, 255, 255, 0.05)'
                          : 'rgba(0, 0, 0, 0.04)',
                    borderColor:
                      activePreset === 'live'
                        ? Palette.green500
                        : 'transparent',
                  },
                ]}>
                <Ionicons
                  name="radio"
                  size={12}
                  color={
                    activePreset === 'live'
                      ? Palette.green500
                      : theme.textTertiary
                  }
                />
                <ThemedText
                  style={[
                    styles.demoChipText,
                    {
                      color:
                        activePreset === 'live'
                          ? isDark
                            ? Palette.green400
                            : Palette.green700
                          : theme.textSecondary,
                      fontFamily:
                        activePreset === 'live' ? Fonts.semiBold : Fonts.regular,
                    },
                  ]}>
                  En Vivo
                </ThemedText>
              </Pressable>

              {/* Opción 20% Seco */}
              <Pressable
                onPress={() => handleSelectPreset('dry')}
                style={[
                  styles.demoChip,
                  activePreset === 'dry' && styles.demoChipActive,
                  {
                    backgroundColor:
                      activePreset === 'dry'
                        ? isDark
                          ? 'rgba(245, 158, 11, 0.22)'
                          : Palette.amber100
                        : isDark
                          ? 'rgba(255, 255, 255, 0.05)'
                          : 'rgba(0, 0, 0, 0.04)',
                    borderColor:
                      activePreset === 'dry'
                        ? Palette.amber500
                        : 'transparent',
                  },
                ]}>
                <Ionicons
                  name="water"
                  size={12}
                  color={
                    activePreset === 'dry'
                      ? Palette.amber500
                      : theme.textTertiary
                  }
                />
                <ThemedText
                  style={[
                    styles.demoChipText,
                    {
                      color:
                        activePreset === 'dry'
                          ? isDark
                            ? Palette.amber400
                            : Palette.amber800
                          : theme.textSecondary,
                      fontFamily:
                        activePreset === 'dry' ? Fonts.semiBold : Fonts.regular,
                    },
                  ]}>
                  20% Seco
                </ThemedText>
              </Pressable>

              {/* Opción 52% Óptimo */}
              <Pressable
                onPress={() => handleSelectPreset('optimal')}
                style={[
                  styles.demoChip,
                  activePreset === 'optimal' && styles.demoChipActive,
                  {
                    backgroundColor:
                      activePreset === 'optimal'
                        ? isDark
                          ? 'rgba(16, 185, 129, 0.22)'
                          : 'rgba(16, 185, 129, 0.12)'
                        : isDark
                          ? 'rgba(255, 255, 255, 0.05)'
                          : 'rgba(0, 0, 0, 0.04)',
                    borderColor:
                      activePreset === 'optimal'
                        ? Palette.green500
                        : 'transparent',
                  },
                ]}>
                <Ionicons
                  name="leaf"
                  size={12}
                  color={
                    activePreset === 'optimal'
                      ? Palette.green500
                      : theme.textTertiary
                  }
                />
                <ThemedText
                  style={[
                    styles.demoChipText,
                    {
                      color:
                        activePreset === 'optimal'
                          ? isDark
                            ? Palette.green400
                            : Palette.green700
                          : theme.textSecondary,
                      fontFamily:
                        activePreset === 'optimal'
                          ? Fonts.semiBold
                          : Fonts.regular,
                    },
                  ]}>
                  52% Óptimo
                </ThemedText>
              </Pressable>

              {/* Opción 80% Saturado */}
              <Pressable
                onPress={() => handleSelectPreset('saturated')}
                style={[
                  styles.demoChip,
                  activePreset === 'saturated' && styles.demoChipActive,
                  {
                    backgroundColor:
                      activePreset === 'saturated'
                        ? isDark
                          ? 'rgba(14, 165, 233, 0.22)'
                          : Palette.sky100
                        : isDark
                          ? 'rgba(255, 255, 255, 0.05)'
                          : 'rgba(0, 0, 0, 0.04)',
                    borderColor:
                      activePreset === 'saturated'
                        ? Palette.sky500
                        : 'transparent',
                  },
                ]}>
                <Ionicons
                  name="rainy"
                  size={12}
                  color={
                    activePreset === 'saturated'
                      ? Palette.sky500
                      : theme.textTertiary
                  }
                />
                <ThemedText
                  style={[
                    styles.demoChipText,
                    {
                      color:
                        activePreset === 'saturated'
                          ? isDark
                            ? Palette.sky400
                            : Palette.sky800
                          : theme.textSecondary,
                      fontFamily:
                        activePreset === 'saturated'
                          ? Fonts.semiBold
                          : Fonts.regular,
                    },
                  ]}>
                  80% Sat.
                </ThemedText>
              </Pressable>
            </View>
          </View>
        )}

        {/* 1. Medidor inmersivo: Ola Líquida de Humedad */}
        <SoilMoistureWaveCard
          value={effectiveHumidity}
          status={humidityStatus}
          subtitle={timeSubtitle}
          loading={isDemoActive ? false : readingLoading}
          error={isDemoActive ? null : readingError}
          onRetry={retryReading}
          humedadMin={phenologyState?.humedadMin}
          humedadMax={phenologyState?.humedadMax}
        />

        {/* 2. Medidor inmersivo: Termómetro con Gradiente Continuo y Cursor Pulsante */}
        <ThermometerCard
          value={effectiveTemperature}
          status={temperatureStatus}
          subtitle={timeSubtitle}
          loading={isDemoActive ? false : readingLoading}
          error={isDemoActive ? null : readingError}
          onRetry={retryReading}
        />
      </ScrollView>

      {/* Modal para Compartir Reporte Ejecutivo */}
      <ShareReportModal
        visible={shareModalVisible}
        onClose={() => setShareModalVisible(false)}
        device={device}
        reading={isDemoActive ? { ...reading, humedad: effectiveHumidity, temperatura: effectiveTemperature } as any : reading}
        phenologyState={phenologyState}
        nowMs={nowMs}
      />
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
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
    marginTop: Spacing.one,
  },
  sectionTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: 13,
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  },
  demoToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: Spacing.two,
    paddingVertical: 5,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  demoToggleText: {
    fontFamily: Fonts.medium,
    fontSize: 11.5,
  },
  pressed: {
    opacity: 0.75,
  },
  demoToolbarCard: {
    padding: Spacing.three,
    borderRadius: Radius.xl,
    borderWidth: 1,
    gap: Spacing.two,
  },
  demoToolbarNotice: {
    fontFamily: Fonts.regular,
    fontSize: 11,
  },
  demoChipsRow: {
    flexDirection: 'row',
    gap: Spacing.one,
  },
  demoChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 7,
    paddingHorizontal: 4,
    borderRadius: Radius.lg,
    borderWidth: 1,
  },
  demoChipActive: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  demoChipText: {
    fontSize: 10.5,
  },
});
