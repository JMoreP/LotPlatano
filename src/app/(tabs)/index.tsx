import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import type { Timestamp } from 'firebase/firestore';
import { type ComponentProps, useCallback, useEffect, useMemo, useState } from 'react';
import { type LayoutChangeEvent, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HomeBentoRow } from '@/components/HomeBentoRow';
import { ImmersiveWaterScene, type MoistureState } from '@/components/ImmersiveWaterScene';
import { ShareReportModal } from '@/components/ShareReportModal';
import { ThemedText } from '@/components/themed-text';
import { PulseDot } from '@/components/ui/PulseDot';
import { BottomTabInset, Fonts, Palette, Radius, Spacing } from '@/constants/theme';
import { useSettings } from '@/context/SettingsContext';
import { useIsDark, useTheme } from '@/hooks/use-theme';
import { useAlerts } from '@/hooks/useAlerts';
import { useDeviceStatus } from '@/hooks/useDeviceStatus';
import { useLatestReading } from '@/hooks/useLatestReading';
import type { Reading } from '@/types/firestore';
import { triggerHaptic } from '@/utils/haptics';
import { calcularEstadoFenologico, type EstadoFenologico } from '@/utils/phenology';
import { formatTimeHHmm, getTemperatureStatus, isDeviceOnline } from '@/utils/sensorStatus';

type IoniconName = ComponentProps<typeof Ionicons>['name'];
type DemoPreset = 'live' | 'dry' | 'optimal' | 'saturated';

const DEMO_ORDER: DemoPreset[] = ['live', 'dry', 'optimal', 'saturated'];
const DEMO_VALUES: Record<Exclude<DemoPreset, 'live'>, { humedad: number; temperatura: number }> = {
  dry: { humedad: 22, temperatura: 30.4 },
  optimal: { humedad: 56, temperatura: 25.1 },
  saturated: { humedad: 84, temperatura: 23.6 },
};

const TELEMETRY_INTERVAL_MS = 5 * 60 * 1000;

const STATE_COPY: Record<MoistureState, { label: string; verdict: string }> = {
  optimo: { label: 'Óptimo', verdict: 'El suelo tiene la humedad ideal para esta etapa.' },
  seco: { label: 'Seco', verdict: 'Déficit hídrico: conviene programar riego pronto.' },
  saturado: { label: 'Saturado', verdict: 'Exceso de agua: vigila drenaje y riesgo de hongos.' },
  sin_datos: { label: 'Sin datos', verdict: 'Esperando la primera lectura del sensor ESP32.' },
};

function toMillis(ts: Timestamp | null | undefined): number | null {
  if (!ts) return null;
  if (typeof ts.toMillis === 'function') return ts.toMillis();
  return null;
}

/** Línea compacta en vivo: "En línea · próxima lectura 04:32". */
function LiveStatusLine({
  online,
  lastReadingTimestamp,
  lastSeen,
}: {
  online: boolean;
  lastReadingTimestamp: Timestamp | null;
  lastSeen: string;
}) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const lastMs = toMillis(lastReadingTimestamp);
  const remaining = lastMs !== null ? Math.max(0, lastMs + TELEMETRY_INTERVAL_MS - now) : null;
  const totalSec = remaining !== null ? Math.ceil(remaining / 1000) : 0;
  const mmss = `${String(Math.floor(totalSec / 60)).padStart(2, '0')}:${String(totalSec % 60).padStart(2, '0')}`;

  let detail = lastSeen !== '--:--' ? `última ${lastSeen}` : 'sin conexión';
  if (online && remaining !== null) {
    detail = remaining > 0 ? `próxima lectura ${mmss}` : 'sincronizando…';
  }

  return (
    <View style={styles.liveRow}>
      <PulseDot color={online ? '#6EE7B7' : '#FCA5A5'} size={7} />
      <ThemedText style={styles.liveText}>
        {online ? 'En línea' : 'Desconectado'} · {detail}
      </ThemedText>
    </View>
  );
}

function GlassIconButton({
  icon,
  label,
  onPress,
  badge,
}: {
  icon: IoniconName;
  label: string;
  onPress: () => void;
  badge?: number;
}) {
  return (
    <Pressable
      accessibilityLabel={label}
      hitSlop={6}
      onPress={() => {
        triggerHaptic('light');
        onPress();
      }}
      style={({ pressed }) => [styles.glassBtn, pressed && styles.pressed]}>
      <Ionicons name={icon} size={19} color="#FFFFFF" />
      {badge !== undefined && badge > 0 && (
        <View style={styles.badge}>
          <ThemedText style={styles.badgeText}>{badge > 9 ? '9+' : String(badge)}</ThemedText>
        </View>
      )}
    </Pressable>
  );
}

export default function InicioScreen() {
  const router = useRouter();
  const theme = useTheme();
  const isDark = useIsDark();
  const insets = useSafeAreaInsets();
  const { plantingDate, effectiveColorScheme } = useSettings();

  const { data: device } = useDeviceStatus();
  const { data: reading, loading: readingLoading } = useLatestReading();
  const { data: activeAlerts } = useAlerts(false);

  const phenology = useMemo<EstadoFenologico>(
    () => calcularEstadoFenologico(plantingDate),
    [plantingDate]
  );

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [preset, setPreset] = useState<DemoPreset>('live');
  const [shareVisible, setShareVisible] = useState(false);
  const [headerHeight, setHeaderHeight] = useState(140);
  const [sheetHeight, setSheetHeight] = useState(320);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);

  // La escena siempre es oscura/saturada: forzar barra de estado clara solo en esta pestaña
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle('light');
      return () => setStatusBarStyle(effectiveColorScheme === 'dark' ? 'light' : 'dark');
    }, [effectiveColorScheme])
  );

  const isDemo = preset !== 'live';
  const humidity = isDemo ? DEMO_VALUES[preset].humedad : (reading?.humedad ?? null);
  const temperature = isDemo ? DEMO_VALUES[preset].temperatura : (reading?.temperatura ?? null);

  const moistureState: MoistureState =
    humidity === null
      ? 'sin_datos'
      : humidity < phenology.humedadMin
        ? 'seco'
        : humidity > phenology.humedadMax
          ? 'saturado'
          : 'optimo';

  const online = device ? isDeviceOnline(device.lastSeen, nowMs) : false;
  const lastSeen = device ? formatTimeHHmm(device.lastSeen) : '--:--';
  const temperatureStatus = temperature !== null ? getTemperatureStatus(temperature, isDark) : null;

  const shareReading: Reading | null =
    isDemo && reading
      ? { ...reading, humedad: humidity ?? reading.humedad, temperatura: temperature ?? reading.temperatura }
      : reading;

  const handleCycleDemo = () => {
    triggerHaptic('medium');
    setPreset((prev) => DEMO_ORDER[(DEMO_ORDER.indexOf(prev) + 1) % DEMO_ORDER.length]);
  };

  const sheetBg = isDark ? '#0E1117' : '#FFFFFF';
  const stateChipColor =
    moistureState === 'seco'
      ? Palette.amber500
      : moistureState === 'saturado'
        ? Palette.sky500
        : moistureState === 'optimo'
          ? Palette.green500
          : theme.textTertiary;

  return (
    <View style={styles.screen}>
      <ImmersiveWaterScene
        value={humidity}
        state={moistureState}
        isDark={isDark}
        topReserved={headerHeight}
        bottomReserved={sheetHeight}
      />

      {/* Cabecera editorial sobre el agua */}
      <View
        onLayout={(e: LayoutChangeEvent) => setHeaderHeight(e.nativeEvent.layout.height)}
        style={[styles.header, { paddingTop: insets.top + Spacing.two }]}>
        <View style={styles.headerTop}>
          <View style={styles.headerTitles}>
            <ThemedText style={styles.kicker}>LOTE · PLÁTANO HARTÓN</ThemedText>
            <ThemedText style={styles.title}>Humedad</ThemedText>
            <ThemedText style={styles.subtitle}>
              ideal <ThemedText style={styles.subtitleStrong}>{`${phenology.humedadMin}–${phenology.humedadMax}%`}</ThemedText>
              {` · Día ${phenology.diasTranscurridos} de 300`}
            </ThemedText>
          </View>

          <View style={styles.headerActions}>
            <GlassIconButton
              icon={activeAlerts.length > 0 ? 'notifications' : 'notifications-outline'}
              label="Alertas"
              badge={activeAlerts.length}
              onPress={() => router.push('/alertas')}
            />
            <GlassIconButton
              icon="share-social-outline"
              label="Compartir reporte"
              onPress={() => setShareVisible(true)}
            />
            <GlassIconButton
              icon="settings-outline"
              label="Configuración"
              onPress={() => router.push('/configuracion')}
            />
          </View>
        </View>

        <LiveStatusLine
          online={online}
          lastReadingTimestamp={reading?.timestamp ?? null}
          lastSeen={lastSeen}
        />
      </View>

      {/* Hoja inferior "Hoy" */}
      <View
        onLayout={(e: LayoutChangeEvent) => setSheetHeight(e.nativeEvent.layout.height)}
        style={[
          styles.sheet,
          { backgroundColor: sheetBg, paddingBottom: BottomTabInset + Spacing.four },
        ]}>
        <View style={styles.sheetHeader}>
          <ThemedText style={[styles.sheetTitle, { color: theme.text }]}>Hoy</ThemedText>

          <View style={[styles.stateChip, { borderColor: stateChipColor }]}>
            <View style={[styles.stateDot, { backgroundColor: stateChipColor }]} />
            <ThemedText style={[styles.stateChipText, { color: theme.text }]}>
              {STATE_COPY[moistureState].label}
            </ThemedText>
          </View>

          <Pressable
            accessibilityLabel="Modo demostración"
            onPress={handleCycleDemo}
            hitSlop={8}
            style={({ pressed }) => [
              styles.demoBtn,
              {
                backgroundColor: isDemo
                  ? isDark
                    ? '#F8FAFC'
                    : '#111827'
                  : isDark
                    ? 'rgba(255,255,255,0.06)'
                    : 'rgba(15,23,42,0.05)',
              },
              pressed && styles.pressed,
            ]}>
            <Ionicons
              name={isDemo ? 'options' : 'options-outline'}
              size={14}
              color={isDemo ? (isDark ? '#090B0E' : '#FFFFFF') : theme.textTertiary}
            />
          </Pressable>
        </View>

        <Animated.View key={moistureState} entering={FadeIn.duration(300)} exiting={FadeOut.duration(150)}>
          <ThemedText style={[styles.verdict, { color: theme.textSecondary }]}>
            {isDemo ? 'Demostración · ' : ''}
            {STATE_COPY[moistureState].verdict}
          </ThemedText>
        </Animated.View>

        <HomeBentoRow
          temperature={temperature}
          temperatureStatus={temperatureStatus}
          loading={isDemo ? false : readingLoading}
          phenology={phenology}
          onPressCultivo={() => router.push('/cultivo')}
        />
      </View>

      <ShareReportModal
        visible={shareVisible}
        onClose={() => setShareVisible(false)}
        device={device}
        reading={shareReading}
        phenologyState={phenology}
        nowMs={nowMs}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    overflow: 'hidden',
  },
  header: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    paddingHorizontal: 22,
    gap: 10,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  headerTitles: {
    flex: 1,
    gap: 2,
  },
  kicker: {
    fontFamily: Fonts.sansBold,
    fontSize: 10.5,
    letterSpacing: 1.6,
    color: 'rgba(255,255,255,0.62)',
  },
  title: {
    fontFamily: Fonts.sansLight,
    fontSize: 38,
    lineHeight: 44,
    letterSpacing: -1,
    color: '#FFFFFF',
  },
  subtitle: {
    fontFamily: Fonts.sansLight,
    fontSize: 16,
    lineHeight: 22,
    color: 'rgba(255,255,255,0.72)',
    fontVariant: ['tabular-nums'],
  },
  subtitleStrong: {
    fontFamily: Fonts.sansBold,
    fontSize: 16,
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 4,
  },
  glassBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.30)',
  },
  badge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: Palette.red500,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontFamily: Fonts.sansBold,
    fontSize: 10,
    lineHeight: 12,
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },
  liveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  liveText: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 12,
    color: 'rgba(255,255,255,0.80)',
    fontVariant: ['tabular-nums'],
  },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: Spacing.four,
    paddingTop: 22,
    gap: 10,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  sheetTitle: {
    fontFamily: Fonts.sansExtraBold,
    fontSize: 26,
    lineHeight: 31,
    letterSpacing: -0.6,
  },
  stateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  stateDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  stateChipText: {
    fontFamily: Fonts.sansBold,
    fontSize: 12,
  },
  demoBtn: {
    marginLeft: 'auto',
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verdict: {
    fontFamily: Fonts.sans,
    fontSize: 13.5,
    lineHeight: 19,
    marginBottom: 4,
  },
  pressed: {
    opacity: 0.75,
  },
});
