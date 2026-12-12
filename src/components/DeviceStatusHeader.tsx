import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import type { Timestamp } from 'firebase/firestore';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { GradientCard } from '@/components/ui/GradientCard';
import { PulseDot } from '@/components/ui/PulseDot';
import { Skeleton } from '@/components/ui/Skeleton';
import { Fonts, Palette, Radius, Spacing } from '@/constants/theme';
import { useIsDark, useTheme } from '@/hooks/use-theme';
import type { Device } from '@/types/firestore';
import { triggerHaptic } from '@/utils/haptics';
import { formatTimeHHmm, isDeviceOnline } from '@/utils/sensorStatus';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const TELEMETRY_INTERVAL_MS = 5 * 60 * 1000; // 5 minutos (300,000 ms)
const RING_SIZE = 16;
const STROKE_WIDTH = 2;
const RADIUS = (RING_SIZE - STROKE_WIDTH) / 2; // 7
const CIRCUMFERENCE = 2 * Math.PI * RADIUS; // ~43.98

interface DeviceStatusHeaderProps {
  title: string;
  device: Device | null;
  loading: boolean;
  error: Error | null;
  nowMs: number;
  onRetry: () => void;
  lastReadingTimestamp?: Timestamp | null;
  onPressShare?: () => void;
  unreadAlertsCount?: number;
  onPressAlerts?: () => void;
}

function getTimestampMillis(ts: Timestamp | null | undefined): number | null {
  if (!ts) return null;
  if (typeof ts.toMillis === 'function') return ts.toMillis();
  if (typeof ts.toDate === 'function') return ts.toDate().getTime();
  return null;
}

interface TelemetryCountdownPillProps {
  lastReadingTimestamp?: Timestamp | null;
  online: boolean;
  lastSeenHHmm: string;
}

/**
 * Píldora de cuenta regresiva estilo Dynamic Island / Live Activity.
 * Maneja internamente su propio tick de 1 segundo para no re-renderizar pantallas completas.
 */
function TelemetryCountdownPill({
  lastReadingTimestamp,
  online,
  lastSeenHHmm,
}: TelemetryCountdownPillProps) {
  const theme = useTheme();
  const isDark = useIsDark();
  const [currentMs, setCurrentMs] = useState<number>(() => Date.now());

  const lastMs = getTimestampMillis(lastReadingTimestamp);
  const prevLastMsRef = useRef<number | null>(null);

  const pillScale = useSharedValue(1);
  const progressShared = useSharedValue(1);

  // Tick local de 1 segundo
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentMs(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Cálculo del tiempo restante y progreso normalizado (1.0 -> 0.0)
  const remainingMs =
    lastMs !== null
      ? Math.max(0, lastMs + TELEMETRY_INTERVAL_MS - currentMs)
      : null;

  const rawProgress =
    remainingMs !== null ? Math.min(1, Math.max(0, remainingMs / TELEMETRY_INTERVAL_MS)) : 0;

  // Actualizar animación fluida del anillo
  useEffect(() => {
    progressShared.set(
      withTiming(rawProgress, {
        duration: 900,
        easing: Easing.linear,
      })
    );
  }, [rawProgress, progressShared]);

  // Animación de destello / resorte cuando llega un nuevo paquete de Firestore
  useEffect(() => {
    if (lastMs !== null && prevLastMsRef.current !== null && lastMs !== prevLastMsRef.current) {
      pillScale.set(
        withSequence(
          withSpring(1.08, { damping: 10, stiffness: 280 }),
          withSpring(1, { damping: 14, stiffness: 200 })
        )
      );
    }
    prevLastMsRef.current = lastMs;
  }, [lastMs, pillScale]);

  const animatedCircleProps = useAnimatedProps(() => ({
    strokeDashoffset: CIRCUMFERENCE * (1 - progressShared.value),
  }));

  const pillAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pillScale.value }],
  }));

  // Formateo de MM:SS
  const totalSeconds = remainingMs !== null ? Math.ceil(remainingMs / 1000) : 0;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const formattedCountdown = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  const ringBg = isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.08)';

  return (
    <Animated.View
      style={[
        styles.countdownPill,
        {
          backgroundColor: theme.backgroundElement,
          borderColor: theme.borderSubtle,
        },
        pillAnimStyle,
      ]}>
      {online && remainingMs !== null ? (
        remainingMs > 0 ? (
          <>
            {/* Anillo circular de progreso de 16x16 */}
            <View style={styles.ringWrapper}>
              <Svg width={RING_SIZE} height={RING_SIZE} viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}>
                <Circle
                  cx={RING_SIZE / 2}
                  cy={RING_SIZE / 2}
                  r={RADIUS}
                  stroke={ringBg}
                  strokeWidth={STROKE_WIDTH}
                  fill="none"
                />
                <AnimatedCircle
                  cx={RING_SIZE / 2}
                  cy={RING_SIZE / 2}
                  r={RADIUS}
                  stroke={theme.tint}
                  strokeWidth={STROKE_WIDTH}
                  strokeDasharray={`${CIRCUMFERENCE} ${CIRCUMFERENCE}`}
                  animatedProps={animatedCircleProps}
                  strokeLinecap="round"
                  fill="none"
                  transform={`rotate(-90 ${RING_SIZE / 2} ${RING_SIZE / 2})`}
                />
              </Svg>
            </View>

            {/* Texto tabular de cuenta regresiva */}
            <ThemedText style={[styles.countdownText, { color: theme.textSecondary }]}>
              {formattedCountdown}
            </ThemedText>
          </>
        ) : (
          /* Estado sincronizando al llegar a 00:00 */
          <View style={styles.syncingRow}>
            <PulseDot color={theme.tint} size={6} />
            <ThemedText style={[styles.syncingText, { color: theme.tint }]}>
              Sincronizando...
            </ThemedText>
          </View>
        )
      ) : (
        /* Estado desconectado o sin telemetría */
        <View style={styles.offlineRow}>
          <Ionicons name="time-outline" size={13} color={theme.textTertiary} />
          <ThemedText style={[styles.offlineText, { color: theme.textTertiary }]}>
            {lastSeenHHmm !== '--:--' ? `Última: ${lastSeenHHmm}` : 'Sin datos'}
          </ThemedText>
        </View>
      )}
    </Animated.View>
  );
}

/**
 * Cabecera del panel principal con título, chip, estado de conexión y cuenta regresiva Dynamic Island.
 */
export function DeviceStatusHeader({
  title,
  device,
  loading,
  error,
  nowMs,
  onRetry,
  lastReadingTimestamp,
  onPressShare,
  unreadAlertsCount = 0,
  onPressAlerts,
}: DeviceStatusHeaderProps) {
  const router = useRouter();
  const theme = useTheme();
  const isDark = useIsDark();
  const online = device ? isDeviceOnline(device.lastSeen, nowMs) : false;
  const lastSeenHHmm = device ? formatTimeHHmm(device.lastSeen) : '--:--';

  const gearScale = useSharedValue(1);
  const gearRotate = useSharedValue(0);

  const gearAnimStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: gearScale.value },
      { rotate: `${gearRotate.value}deg` },
    ],
  }));

  const handleGearPressIn = () => {
    gearScale.set(withSpring(0.92, { damping: 14, stiffness: 260 }));
    gearRotate.set(withSpring(45, { damping: 14, stiffness: 260 }));
  };

  const handleGearPressOut = () => {
    gearScale.set(withSpring(1, { damping: 14, stiffness: 260 }));
    gearRotate.set(withSpring(0, { damping: 14, stiffness: 260 }));
  };

  const handleGearPress = () => {
    triggerHaptic('light');
    router.push('/configuracion');
  };

  const glassGradient = isDark
    ? (['#1B2028', '#151920'] as const)
    : (['#FFFFFF', '#FFFFFF'] as const);

  return (
    <GradientCard gradient={glassGradient} padding={Spacing.four}>
      <View style={styles.topRow}>
        <View style={styles.titleBlock}>
          <View style={styles.badgeRow}>
            <LinearGradient
              colors={theme.primaryGradient as unknown as [string, string]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.innerBadge}>
              <Ionicons name="hardware-chip-outline" size={12} color="#FFFFFF" />
              <ThemedText style={styles.innerBadgeText}>
                {device?.nombre ?? 'esp32_platano_01'}
              </ThemedText>
            </LinearGradient>
          </View>

          <ThemedText style={[styles.title, { color: theme.text }]}>{title}</ThemedText>
        </View>

        {/* Botones de Alertas, Compartir y Configuración con micro-interacciones */}
        <View style={styles.topActionsRow}>
          {onPressAlerts && (
            <Pressable
              accessibilityLabel="Centro de Alertas Fitosanitarias"
              onPress={() => {
                triggerHaptic('light');
                onPressAlerts();
              }}
              style={({ pressed }) => [
                styles.actionButton,
                {
                  backgroundColor: theme.backgroundElement,
                  borderColor: unreadAlertsCount > 0 ? Palette.red500 : theme.borderSubtle,
                },
                pressed && styles.pressed,
              ]}>
              <Ionicons
                name={unreadAlertsCount > 0 ? 'notifications' : 'notifications-outline'}
                size={19}
                color={unreadAlertsCount > 0 ? Palette.red500 : theme.textSecondary}
              />
              {unreadAlertsCount > 0 && (
                <View style={styles.alertBadge}>
                  <ThemedText style={styles.alertBadgeText}>
                    {unreadAlertsCount > 9 ? '9+' : String(unreadAlertsCount)}
                  </ThemedText>
                </View>
              )}
            </Pressable>
          )}

          {onPressShare && (
            <Pressable
              accessibilityLabel="Compartir Reporte del Lote"
              onPress={() => {
                triggerHaptic('light');
                onPressShare();
              }}
              style={({ pressed }) => [
                styles.actionButton,
                {
                  backgroundColor: theme.backgroundElement,
                  borderColor: theme.borderSubtle,
                },
                pressed && styles.pressed,
              ]}>
              <Ionicons name="share-social-outline" size={19} color={theme.textSecondary} />
            </Pressable>
          )}

          <Animated.View style={gearAnimStyle}>
            <Pressable
              accessibilityLabel="Configuración"
              onPressIn={handleGearPressIn}
              onPressOut={handleGearPressOut}
              onPress={handleGearPress}
              style={({ pressed }) => [
                styles.actionButton,
                {
                  backgroundColor: theme.backgroundElement,
                  borderColor: theme.borderSubtle,
                },
                pressed && styles.pressed,
              ]}>
              <Ionicons name="settings-outline" size={20} color={theme.textSecondary} />
            </Pressable>
          </Animated.View>
        </View>
      </View>

      {loading ? (
        <View style={styles.skeletonRow}>
          <Skeleton width={110} height={18} radius={Radius.full} />
          <Skeleton width={90} height={14} radius={Radius.sm} />
        </View>
      ) : (
        <View style={styles.statusRow}>
          {/* Indicador de conexión */}
          <View style={styles.statusIndicator}>
            <PulseDot color={online ? Palette.green500 : Palette.red500} size={9} />
            <ThemedText
              style={[
                styles.statusText,
                { color: online ? theme.tint : isDark ? Palette.red400 : Palette.red800 },
              ]}>
              {online ? 'En Línea' : 'Desconectado'}
            </ThemedText>
          </View>

          {/* Cápsula de cuenta regresiva en vivo estilo Live Activity */}
          <TelemetryCountdownPill
            lastReadingTimestamp={lastReadingTimestamp}
            online={online}
            lastSeenHHmm={lastSeenHHmm}
          />
        </View>
      )}

      {!loading && error && (
        <View style={styles.errorRow}>
          <ThemedText
            style={[styles.errorText, { color: isDark ? Palette.red400 : Palette.red800 }]}>
            Error de conexión: {error.message}
          </ThemedText>
          <Pressable
            onPress={onRetry}
            style={({ pressed }) => [styles.retryShadow, pressed && styles.pressed]}>
            <LinearGradient
              colors={theme.primaryGradient as unknown as [string, string]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.retryPill}>
              <Ionicons name="refresh-outline" size={14} color="#FFFFFF" />
              <ThemedText style={styles.retryText}>Reintentar</ThemedText>
            </LinearGradient>
          </Pressable>
        </View>
      )}
    </GradientCard>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  topActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  actionButton: {
    width: 38,
    height: 38,
    borderRadius: Radius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: Palette.red500,
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertBadgeText: {
    fontFamily: Fonts.sansBold,
    fontSize: 10,
    lineHeight: 12,
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },
  titleBlock: {
    flex: 1,
    gap: Spacing.two,
  },
  badgeRow: {
    flexDirection: 'row',
  },
  innerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.two,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  innerBadgeText: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 11,
    lineHeight: 14,
    color: '#FFFFFF',
  },
  title: {
    fontFamily: Fonts.sansExtraBold,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.4,
  },
  skeletonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: Spacing.three,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    marginTop: Spacing.three,
  },
  statusIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  statusText: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 14,
    lineHeight: 18,
  },
  countdownPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.two,
    paddingVertical: 4,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  ringWrapper: {
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countdownText: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
    letterSpacing: 0.3,
    lineHeight: 16,
  },
  syncingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 2,
  },
  syncingText: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 11.5,
    lineHeight: 16,
  },
  offlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 2,
  },
  offlineText: {
    fontFamily: Fonts.sans,
    fontSize: 11.5,
    lineHeight: 16,
  },
  errorRow: {
    marginTop: Spacing.three,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    flexWrap: 'wrap',
  },
  errorText: {
    flex: 1,
    fontFamily: Fonts.sans,
    fontSize: 13,
    lineHeight: 18,
  },
  retryShadow: {
    borderRadius: Radius.full,
    shadowColor: Palette.green600,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
  },
  retryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Radius.full,
  },
  retryText: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 13,
    lineHeight: 16,
    color: '#FFFFFF',
  },
  pressed: {
    opacity: 0.85,
  },
});
