import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import { GradientCard } from '@/components/ui/GradientCard';
import { Skeleton } from '@/components/ui/Skeleton';
import { StatusPill } from '@/components/ui/StatusPill';
import { Fonts, Palette, Radius, Spacing } from '@/constants/theme';
import { useIsDark, useTheme } from '@/hooks/use-theme';
import type { SensorBadgeStatus } from '@/utils/sensorStatus';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

interface SensorCardProps {
  title: string;
  iconName: IoniconName;
  iconColor: string;
  iconTintBg: string;
  value: number | null;
  unit: string;
  decimals?: number;
  status: SensorBadgeStatus | null;
  subtitle?: string | null;
  loading: boolean;
  error: Error | null;
  onRetry: () => void;
}

/**
 * Tarjeta premium para mostrar una métrica agroclimática con AnimatedNumber, StatusPill y Skeleton.
 */
export function SensorCard({
  title,
  iconName,
  iconColor,
  iconTintBg,
  value,
  unit,
  decimals = 1,
  status,
  subtitle,
  loading,
  error,
  onRetry,
}: SensorCardProps) {
  const theme = useTheme();
  const isDark = useIsDark();

  const cardGradient = isDark
    ? ([Palette.ink800, Palette.ink900] as const)
    : (['#FFFFFF', Palette.snow100] as const);

  return (
    <GradientCard gradient={cardGradient} padding={Spacing.four}>
      <View style={styles.header}>
        <View style={[styles.iconCircle, { backgroundColor: iconTintBg }]}>
          <Ionicons name={iconName} size={24} color={iconColor} />
        </View>
        <ThemedText style={[styles.title, { color: theme.textSecondary }]}>{title}</ThemedText>
      </View>

      {loading && (
        <View style={styles.skeletonBlock}>
          <Skeleton width="45%" height={14} radius={Radius.sm} />
          <Skeleton width="60%" height={52} radius={Radius.md} />
          <Skeleton width="35%" height={14} radius={Radius.full} />
        </View>
      )}

      {!loading && error && (
        <View style={styles.stateContainer}>
          <ThemedText
            style={[styles.errorText, { color: isDark ? Palette.red400 : Palette.red800 }]}>
            No se pudo cargar: {error.message}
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
              <ThemedText style={styles.retryButtonText}>Reintentar</ThemedText>
            </LinearGradient>
          </Pressable>
        </View>
      )}

      {!loading && !error && value === null && (
        <View style={styles.stateContainer}>
          <ThemedText style={[styles.emptyTitle, { color: theme.text }]}>
            Sin lecturas disponibles
          </ThemedText>
          <ThemedText style={[styles.emptySubtitle, { color: theme.textTertiary }]}>
            Esperando datos en la colección readings.
          </ThemedText>
        </View>
      )}

      {!loading && !error && value !== null && (
        <View style={styles.valueSection}>
          <View style={styles.numberRow}>
            <AnimatedNumber
              value={value}
              decimals={decimals}
              style={{
                fontFamily: Fonts.sansExtraBold,
                fontSize: 56,
                lineHeight: 62,
                letterSpacing: -1.5,
                color: theme.text,
              }}
            />
            <ThemedText style={[styles.unitText, { color: theme.textSecondary }]}>{unit}</ThemedText>
          </View>

          {status && (
            <StatusPill
              label={status.label}
              iconName={status.iconName}
              fg={status.fg}
              bg={status.bg}
            />
          )}

          {subtitle ? (
            <ThemedText style={[styles.subtitle, { color: theme.textTertiary }]}>
              {subtitle}
            </ThemedText>
          ) : null}
        </View>
      )}
    </GradientCard>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 14,
    lineHeight: 18,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  skeletonBlock: {
    marginTop: Spacing.three,
    gap: Spacing.three,
  },
  stateContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.four,
    gap: Spacing.two,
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
  retryButtonText: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 14,
    lineHeight: 18,
    color: '#FFFFFF',
  },
  pressed: {
    opacity: 0.85,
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
  valueSection: {
    marginTop: Spacing.three,
    gap: Spacing.two,
  },
  numberRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.one,
  },
  unitText: {
    fontFamily: Fonts.sansBold,
    fontSize: 32,
    lineHeight: 38,
  },
  subtitle: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    lineHeight: 16,
  },
});
