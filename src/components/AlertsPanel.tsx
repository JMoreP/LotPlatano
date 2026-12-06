import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AlertCard } from '@/components/AlertCard';
import { ThemedText } from '@/components/themed-text';
import { GradientCard } from '@/components/ui/GradientCard';
import { Skeleton } from '@/components/ui/Skeleton';
import { Fonts, Palette, Radius, Spacing } from '@/constants/theme';
import { useIsDark, useTheme } from '@/hooks/use-theme';
import type { Alert } from '@/types/firestore';
import { triggerHaptic } from '@/utils/haptics';

interface AlertsPanelProps {
  title: string;
  alerts: Alert[];
  loading: boolean;
  error: Error | null;
  emptyMessage: string;
  onRetry: () => void;
  onMarkAsRead?: (alertId: string) => void;
  updatingId?: string | null;
  onMarkAllAsRead?: () => void;
  isMarkingAll?: boolean;
  collapsible?: boolean;
  defaultExpanded?: boolean;
  hasMore?: boolean;
  onLoadMore?: () => void;
  onClearOldHistory?: () => void;
  isClearingOld?: boolean;
}

/**
 * Panel modular para alertas activas o historial paginado y colapsable.
 */
export function AlertsPanel({
  title,
  alerts,
  loading,
  error,
  emptyMessage,
  onRetry,
  onMarkAsRead,
  updatingId = null,
  onMarkAllAsRead,
  isMarkingAll = false,
  collapsible = false,
  defaultExpanded = false,
  hasMore = false,
  onLoadMore,
  onClearOldHistory,
  isClearingOld = false,
}: AlertsPanelProps) {
  const theme = useTheme();
  const isDark = useIsDark();
  const [isExpanded, setIsExpanded] = useState<boolean>(defaultExpanded);

  const toggleCollapse = () => {
    triggerHaptic('light');
    setIsExpanded((prev) => !prev);
  };

  const showCleanAll = !collapsible && onMarkAllAsRead && alerts.length >= 2;

  return (
    <View style={styles.section}>
      {/* Cabecera del Panel */}
      <View style={styles.sectionHeader}>
        <View style={styles.titleWithBadge}>
          <ThemedText style={[styles.sectionTitle, { color: theme.text }]}>{title}</ThemedText>
          <View style={[styles.countBadge, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText style={[styles.countText, { color: theme.text }]}>
              {alerts.length}
            </ThemedText>
          </View>
        </View>

        {/* Botón "Limpiar todas" para alertas activas */}
        {showCleanAll && (
          <Pressable
            disabled={isMarkingAll}
            onPress={onMarkAllAsRead}
            style={({ pressed }) => [
              styles.cleanAllButton,
              {
                backgroundColor: isDark
                  ? 'rgba(52, 211, 153, 0.15)'
                  : 'rgba(5, 150, 105, 0.12)',
                borderColor: isDark ? 'rgba(52, 211, 153, 0.3)' : 'rgba(5, 150, 105, 0.25)',
              },
              (pressed || isMarkingAll) && styles.pressed,
            ]}>
            <Ionicons
              name="checkmark-done-outline"
              size={14}
              color={isDark ? Palette.green400 : Palette.green700}
            />
            <ThemedText
              style={[
                styles.cleanAllText,
                { color: isDark ? Palette.green400 : Palette.green700 },
              ]}>
              {isMarkingAll ? 'Limpiando...' : 'Limpiar todas'}
            </ThemedText>
          </Pressable>
        )}

        {/* Toggle para sección colapsable */}
        {collapsible && (
          <Pressable
            onPress={toggleCollapse}
            style={({ pressed }) => [
              styles.collapseToggle,
              {
                backgroundColor: theme.backgroundElement,
                borderColor: theme.borderSubtle,
              },
              pressed && styles.pressed,
            ]}>
            <ThemedText style={[styles.collapseToggleText, { color: theme.textSecondary }]}>
              {isExpanded ? 'Ocultar' : 'Ver recientes'}
            </ThemedText>
            <Ionicons
              name={isExpanded ? 'chevron-up' : 'chevron-down'}
              size={14}
              color={theme.textSecondary}
            />
          </Pressable>
        )}
      </View>

      {/* Resumen colapsado para historial */}
      {collapsible && !isExpanded && (
        <Pressable onPress={toggleCollapse} style={({ pressed }) => [pressed && styles.pressed]}>
          <GradientCard padding={Spacing.four}>
            <View style={styles.collapsedCardContent}>
              <View
                style={[
                  styles.collapsedIconCircle,
                  { backgroundColor: theme.backgroundElement },
                ]}>
                <Ionicons name="archive-outline" size={20} color={theme.tint} />
              </View>
              <View style={styles.collapsedTextCol}>
                <ThemedText style={[styles.collapsedTitle, { color: theme.text }]}>
                  {alerts.length > 0
                    ? `Ver historial reciente (últimas ${alerts.length})`
                    : 'Ver historial de alertas'}
                </ThemedText>
                <ThemedText style={[styles.collapsedSubtitle, { color: theme.textTertiary }]}>
                  Toca para expandir el registro de alertas archivadas
                </ThemedText>
              </View>
              <Ionicons name="chevron-forward" size={18} color={theme.textTertiary} />
            </View>
          </GradientCard>
        </Pressable>
      )}

      {/* Contenido expandido o no colapsable */}
      {(!collapsible || isExpanded) && (
        <>
          {loading && (
            <GradientCard padding={Spacing.four}>
              <View style={styles.skeletonBlock}>
                <Skeleton width="55%" height={18} radius={Radius.sm} />
                <Skeleton width="90%" height={14} radius={Radius.sm} />
                <Skeleton width="100%" height={48} radius={Radius.md} />
              </View>
            </GradientCard>
          )}

          {!loading && error && (
            <GradientCard padding={Spacing.four}>
              <View style={styles.stateContent}>
                <ThemedText
                  style={[styles.errorText, { color: isDark ? Palette.red400 : Palette.red800 }]}>
                  Error al consultar alertas: {error.message}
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
            </GradientCard>
          )}

          {!loading && !error && alerts.length === 0 && (
            <GradientCard padding={Spacing.four}>
              <ThemedText style={[styles.emptyText, { color: theme.textTertiary }]}>
                {emptyMessage}
              </ThemedText>
            </GradientCard>
          )}

          {!loading &&
            !error &&
            alerts.map((alert) => (
              <AlertCard
                key={alert.id ?? `${alert.tipo}-${alert.descripcion}`}
                alert={alert}
                onMarkAsRead={onMarkAsRead}
                isUpdating={alert.id !== undefined && updatingId === alert.id}
              />
            ))}

          {/* Barra de acciones al pie del Historial: Cargar más y Purgar */}
          {collapsible && !loading && !error && (
            <View style={styles.historyActionsRow}>
              {hasMore && onLoadMore && (
                <Pressable
                  onPress={() => {
                    triggerHaptic('light');
                    onLoadMore();
                  }}
                  style={({ pressed }) => [
                    styles.loadMoreButton,
                    {
                      backgroundColor: theme.backgroundElement,
                      borderColor: theme.borderSubtle,
                    },
                    pressed && styles.pressed,
                  ]}>
                  <Ionicons name="arrow-down-circle-outline" size={16} color={theme.tint} />
                  <ThemedText style={[styles.loadMoreText, { color: theme.tint }]}>
                    Cargar más (+15)
                  </ThemedText>
                </Pressable>
              )}

              {onClearOldHistory && (
                <Pressable
                  disabled={isClearingOld}
                  onPress={() => {
                    triggerHaptic('warning');
                    onClearOldHistory();
                  }}
                  style={({ pressed }) => [
                    styles.purgeButton,
                    {
                      backgroundColor: isDark
                        ? 'rgba(239, 68, 68, 0.10)'
                        : 'rgba(239, 68, 68, 0.06)',
                      borderColor: isDark
                        ? 'rgba(239, 68, 68, 0.25)'
                        : 'rgba(239, 68, 68, 0.20)',
                    },
                    (pressed || isClearingOld) && styles.pressed,
                  ]}>
                  <Ionicons
                    name="trash-outline"
                    size={14}
                    color={isDark ? Palette.red400 : Palette.red800}
                  />
                  <ThemedText
                    style={[
                      styles.purgeText,
                      { color: isDark ? Palette.red400 : Palette.red800 },
                    ]}>
                    {isClearingOld ? 'Purgando...' : 'Purgar >30 días'}
                  </ThemedText>
                </Pressable>
              )}
            </View>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.three,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  titleWithBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  sectionTitle: {
    fontFamily: Fonts.sansBold,
    fontSize: 20,
    lineHeight: 26,
  },
  countBadge: {
    paddingHorizontal: Spacing.two,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  countText: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 12,
    lineHeight: 16,
  },
  cleanAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.two,
    paddingVertical: 5,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  cleanAllText: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 11.5,
    lineHeight: 16,
  },
  collapseToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.two,
    paddingVertical: 5,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  collapseToggleText: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 11.5,
    lineHeight: 16,
  },
  collapsedCardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  collapsedIconCircle: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  collapsedTextCol: {
    flex: 1,
    gap: 2,
  },
  collapsedTitle: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 13.5,
    lineHeight: 18,
  },
  collapsedSubtitle: {
    fontFamily: Fonts.sans,
    fontSize: 11,
    lineHeight: 15,
  },
  historyActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    marginTop: Spacing.one,
  },
  loadMoreButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: Spacing.two,
    borderRadius: Radius.lg,
    borderWidth: 1,
  },
  loadMoreText: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 12.5,
  },
  purgeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.lg,
    borderWidth: 1,
  },
  purgeText: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 12,
  },
  skeletonBlock: {
    gap: Spacing.two,
  },
  stateContent: {
    alignItems: 'center',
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
    opacity: 0.82,
  },
  emptyText: {
    fontFamily: Fonts.sans,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
});
