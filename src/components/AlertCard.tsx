import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import type { Timestamp } from 'firebase/firestore';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  FadeInDown,
  FadeOutRight,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { PulseDot } from '@/components/ui/PulseDot';
import { StatusPill } from '@/components/ui/StatusPill';
import { Fonts, Palette, Radius, Spacing } from '@/constants/theme';
import { useIsDark, useTheme } from '@/hooks/use-theme';
import type { Alert, AlertSeverity, AlertType } from '@/types/firestore';
import { triggerHaptic } from '@/utils/haptics';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

const ALERT_TYPE_TITLES: Record<AlertType, string> = {
  hongo: 'Riesgo de Hongo',
  estres_hidrico: 'Estrés Hídrico',
};

function getAlertIcon(tipo: AlertType): IoniconName {
  switch (tipo) {
    case 'estres_hidrico':
      return 'water-outline';
    case 'hongo':
      return 'bug-outline';
    default:
      return 'warning-outline';
  }
}

function formatAlertTime(timestamp?: Timestamp | null): string {
  if (!timestamp || typeof timestamp.toDate !== 'function') return 'Sin fecha';
  const date = timestamp.toDate();
  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);

  if (diffMins < 1) return 'Hace un momento';
  if (diffMins < 60) return `Hace ${diffMins} min`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `Hace ${diffHours} h`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Ayer';
  if (diffDays < 7) return `Hace ${diffDays} d`;
  return date.toLocaleDateString(undefined, { day: '2-digit', month: 'short' });
}

interface SeverityStyle {
  label: string;
  accentColor: string;
  titleColor: string;
  cardGradient: readonly [string, string];
  cardBorder: string;
  iconBg: string;
  pillBg: string;
  pillFg: string;
  recommendationBg: string;
  recommendationBorder: string;
  buttonGradient: readonly [string, string];
}

function getSeverityStyle(severidad: AlertSeverity, isDark: boolean, isLeida: boolean): SeverityStyle {
  if (severidad === 'critica') {
    return {
      label: 'Crítica',
      accentColor: Palette.red500,
      titleColor: isDark ? Palette.red400 : Palette.red800,
      cardGradient: isLeida
        ? isDark
          ? (['#1B2028', '#151920'] as const)
          : (['#FFFFFF', '#FFFFFF'] as const)
        : isDark
          ? (['rgba(35, 14, 18, 0.92)', 'rgba(22, 10, 12, 0.95)'] as const)
          : (['#FFF5F5', '#FFF5F5'] as const),
      cardBorder: isLeida
        ? isDark
          ? 'rgba(255, 255, 255, 0.06)'
          : 'rgba(0, 0, 0, 0.06)'
        : isDark
          ? 'rgba(239, 68, 68, 0.32)'
          : 'rgba(239, 68, 68, 0.25)',
      iconBg: isDark ? 'rgba(239, 68, 68, 0.20)' : 'rgba(239, 68, 68, 0.15)',
      pillBg: isDark ? 'rgba(239, 68, 68, 0.22)' : Palette.red100,
      pillFg: isDark ? Palette.red400 : Palette.red800,
      recommendationBg: isDark ? 'rgba(0, 0, 0, 0.35)' : 'rgba(255, 255, 255, 0.75)',
      recommendationBorder: isDark ? 'rgba(239, 68, 68, 0.25)' : 'rgba(239, 68, 68, 0.18)',
      buttonGradient: ['#EF4444', '#DC2626'] as const,
    };
  }

  return {
    label: 'Preventiva',
    accentColor: Palette.amber500,
    titleColor: isDark ? Palette.amber400 : Palette.amber800,
    cardGradient: isLeida
      ? isDark
        ? (['#1B2028', '#151920'] as const)
        : (['#FFFFFF', '#FFFFFF'] as const)
      : isDark
        ? (['rgba(34, 24, 12, 0.92)', 'rgba(22, 16, 10, 0.95)'] as const)
        : (['#FFFBEB', '#FFFBEB'] as const),
    cardBorder: isLeida
      ? isDark
        ? 'rgba(255, 255, 255, 0.06)'
        : 'rgba(0, 0, 0, 0.06)'
      : isDark
        ? 'rgba(245, 158, 11, 0.32)'
        : 'rgba(245, 158, 11, 0.25)',
    iconBg: isDark ? 'rgba(245, 158, 11, 0.20)' : 'rgba(245, 158, 11, 0.15)',
    pillBg: isDark ? 'rgba(245, 158, 11, 0.22)' : Palette.amber100,
    pillFg: isDark ? Palette.amber400 : Palette.amber800,
    recommendationBg: isDark ? 'rgba(0, 0, 0, 0.35)' : 'rgba(255, 255, 255, 0.75)',
    recommendationBorder: isDark ? 'rgba(245, 158, 11, 0.25)' : 'rgba(245, 158, 11, 0.18)',
    buttonGradient: ['#F59E0B', '#D97706'] as const,
  };
}

interface AlertCardProps {
  alert: Alert;
  onMarkAsRead?: (alertId: string) => void;
  isUpdating?: boolean;
}

/**
 * Tarjeta premium de alerta fitosanitaria con glassmorphism, micro-interacciones,
 * barra lateral de acento y transiciones fluidas de entrada/salida.
 */
export function AlertCard({ alert, onMarkAsRead, isUpdating = false }: AlertCardProps) {
  const theme = useTheme();
  const isDark = useIsDark();
  const palette = getSeverityStyle(alert.severidad, isDark, alert.leida);

  const title = ALERT_TYPE_TITLES[alert.tipo] ?? alert.tipo;
  const iconName = getAlertIcon(alert.tipo);
  const timeLabel = formatAlertTime(alert.timestamp);

  const buttonScale = useSharedValue(1);

  const buttonAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: buttonScale.value }],
  }));

  const handlePressIn = () => {
    buttonScale.set(withSpring(0.96, { damping: 14, stiffness: 260 }));
  };

  const handlePressOut = () => {
    buttonScale.set(withSpring(1, { damping: 14, stiffness: 260 }));
  };

  const handleMarkRead = () => {
    if (alert.id && onMarkAsRead) {
      triggerHaptic('success');
      onMarkAsRead(alert.id);
    }
  };

  return (
    <Animated.View
      entering={FadeInDown.duration(280)}
      exiting={FadeOutRight.duration(260)}
      layout={LinearTransition.springify().damping(18).stiffness(160)}
      style={[
        styles.wrapper,
        theme.cardShadow,
        alert.leida && styles.archivedWrapper,
      ]}>
      <LinearGradient
        colors={palette.cardGradient as unknown as [string, string]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[
          styles.card,
          {
            borderColor: palette.cardBorder,
          },
        ]}>
        {/* Barra lateral izquierda de acento de 4px */}
        <View style={[styles.leftAccentBar, { backgroundColor: palette.accentColor }]} />

        {/* Fila superior: Icono contextual + Título + StatusPill + PulseDot */}
        <View style={styles.headerRow}>
          <View style={styles.titleBlock}>
            <View style={[styles.iconCircle, { backgroundColor: palette.iconBg }]}>
              <Ionicons name={iconName} size={20} color={palette.accentColor} />
            </View>

            <View style={styles.titleMeta}>
              <View style={styles.titleWithPulse}>
                <ThemedText style={[styles.title, { color: palette.titleColor }]}>
                  {title}
                </ThemedText>
                {!alert.leida && (
                  <PulseDot color={palette.accentColor} size={7} />
                )}
              </View>
              <ThemedText style={[styles.dateText, { color: theme.textTertiary }]}>
                {timeLabel}
              </ThemedText>
            </View>
          </View>

          <StatusPill
            label={palette.label}
            iconName={alert.severidad === 'critica' ? 'alert-circle' : 'warning'}
            fg={palette.pillFg}
            bg={palette.pillBg}
          />
        </View>

        {/* Descripción técnica */}
        <ThemedText style={[styles.description, { color: theme.text }]}>
          {alert.descripcion}
        </ThemedText>

        {/* Contenedor tipo "Protocolo Sugerido / Acción Recomendada" */}
        <View
          style={[
            styles.protocolBox,
            {
              backgroundColor: palette.recommendationBg,
              borderColor: palette.recommendationBorder,
            },
          ]}>
          <View style={styles.protocolHeader}>
            <Ionicons
              name="checkmark-done-circle-outline"
              size={15}
              color={palette.accentColor}
            />
            <ThemedText style={[styles.protocolTitle, { color: palette.titleColor }]}>
              Acción recomendada
            </ThemedText>
          </View>
          <ThemedText style={[styles.protocolText, { color: theme.textSecondary }]}>
            {alert.recomendacion}
          </ThemedText>
        </View>

        {/* Botón de acción con gradiente y escala elástica */}
        {!alert.leida && alert.id && onMarkAsRead && (
          <Animated.View style={buttonAnimStyle}>
            <Pressable
              disabled={isUpdating}
              onPressIn={handlePressIn}
              onPressOut={handlePressOut}
              onPress={handleMarkRead}
              style={({ pressed }) => [
                styles.actionPressable,
                (pressed || isUpdating) && styles.actionDisabled,
              ]}>
              <LinearGradient
                colors={palette.buttonGradient as unknown as [string, string]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={[
                  styles.actionGradientButton,
                  { shadowColor: palette.accentColor },
                ]}>
                <Ionicons name="checkmark-circle-outline" size={17} color="#FFFFFF" />
                <ThemedText style={styles.actionButtonText}>
                  {isUpdating ? 'Actualizando...' : 'Marcar como leída'}
                </ThemedText>
              </LinearGradient>
            </Pressable>
          </Animated.View>
        )}
      </LinearGradient>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderRadius: Radius['2xl'],
    position: 'relative',
  },
  archivedWrapper: {
    opacity: 0.86,
  },
  card: {
    padding: Spacing.four,
    paddingLeft: Spacing.four + 4,
    borderRadius: Radius['2xl'],
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
    gap: Spacing.three,
  },
  leftAccentBar: {
    position: 'absolute',
    left: 0,
    top: 14,
    bottom: 14,
    width: 4,
    borderRadius: Radius.full,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  titleBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    flex: 1,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleMeta: {
    flex: 1,
    gap: 2,
  },
  titleWithPulse: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontFamily: Fonts.sansBold,
    fontSize: 15,
    lineHeight: 20,
  },
  dateText: {
    fontFamily: Fonts.sans,
    fontSize: 11.5,
    lineHeight: 15,
  },
  description: {
    fontFamily: Fonts.sans,
    fontSize: 13.5,
    lineHeight: 20,
  },
  protocolBox: {
    padding: Spacing.three,
    borderRadius: Radius.lg,
    borderWidth: 1,
    gap: 5,
  },
  protocolHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  protocolTitle: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 12,
    lineHeight: 16,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  protocolText: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    lineHeight: 19,
  },
  actionPressable: {
    borderRadius: Radius.full,
  },
  actionDisabled: {
    opacity: 0.75,
  },
  actionGradientButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: Spacing.four,
    borderRadius: Radius.full,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 3,
  },
  actionButtonText: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 13,
    lineHeight: 18,
    color: '#FFFFFF',
  },
});
