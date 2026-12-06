import { useCallback, useState } from 'react';
import { Alert as RNAlert, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AlertsPanel } from '@/components/AlertsPanel';
import { ThemedText } from '@/components/themed-text';
import { BottomTabInset, Fonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAlerts } from '@/hooks/useAlerts';
import { triggerHaptic } from '@/utils/haptics';

export default function AlertasScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const {
    data: activeAlerts,
    loading: activeLoading,
    error: activeError,
    retry: retryActive,
    markAsRead,
    markAllAsRead,
  } = useAlerts(false);

  const {
    data: historyAlerts,
    loading: historyLoading,
    error: historyError,
    hasMore: historyHasMore,
    retry: retryHistory,
    loadMore: loadMoreHistory,
    clearOldHistory,
  } = useAlerts(true);

  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [isMarkingAll, setIsMarkingAll] = useState<boolean>(false);
  const [isClearingOld, setIsClearingOld] = useState<boolean>(false);

  const handleMarkAsRead = useCallback(
    async (alertId: string) => {
      setUpdatingId(alertId);
      try {
        await markAsRead(alertId);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'No se pudo actualizar la alerta.';
        RNAlert.alert('Error', message);
      } finally {
        setUpdatingId(null);
      }
    },
    [markAsRead]
  );

  const handleMarkAllAsRead = useCallback(() => {
    RNAlert.alert(
      'Limpiar alertas activas',
      '¿Deseas marcar todas las alertas visibles como leídas?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Marcar todas',
          onPress: async () => {
            setIsMarkingAll(true);
            try {
              await markAllAsRead();
              triggerHaptic('success');
            } catch (err) {
              const message =
                err instanceof Error ? err.message : 'No se pudieron actualizar las alertas.';
              RNAlert.alert('Error', message);
            } finally {
              setIsMarkingAll(false);
            }
          },
        },
      ]
    );
  }, [markAllAsRead]);

  const handleClearOldHistory = useCallback(() => {
    RNAlert.alert(
      'Purgar historial antiguo',
      '¿Deseas eliminar del servidor las alertas leídas anteriores a 30 días para ahorrar cuota en Firebase?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Purgar',
          style: 'destructive',
          onPress: async () => {
            setIsClearingOld(true);
            try {
              const deletedCount = await clearOldHistory();
              triggerHaptic('medium');
              RNAlert.alert(
                'Purga finalizada',
                deletedCount > 0
                  ? `Se han eliminado ${deletedCount} alertas antiguas del servidor.`
                  : 'No se encontraron alertas leídas anteriores a 30 días.'
              );
            } catch (err) {
              const message =
                err instanceof Error ? err.message : 'No se pudo purgar el historial.';
              RNAlert.alert('Error', message);
            } finally {
              setIsClearingOld(false);
            }
          },
        },
      ]
    );
  }, [clearOldHistory]);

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
            Centro Fitosanitario
          </ThemedText>
          <ThemedText style={[styles.editorialSubtitle, { color: theme.textSecondary }]}>
            Monitoreo preventivo y riesgos del cultivo
          </ThemedText>
        </View>

        {/* Panel 1: Alertas Activas (con botón Limpiar todas si >= 2) */}
        <AlertsPanel
          title="Alertas Activas"
          alerts={activeAlerts}
          loading={activeLoading}
          error={activeError}
          emptyMessage="No hay alertas activas en este momento."
          onRetry={retryActive}
          onMarkAsRead={handleMarkAsRead}
          updatingId={updatingId}
          onMarkAllAsRead={handleMarkAllAsRead}
          isMarkingAll={isMarkingAll}
        />

        {/* Panel 2: Historial Colapsable (paginado + botón purga) */}
        <AlertsPanel
          title="Historial"
          alerts={historyAlerts}
          loading={historyLoading}
          error={historyError}
          emptyMessage="Aún no hay alertas archivadas."
          onRetry={retryHistory}
          collapsible
          defaultExpanded={false}
          hasMore={historyHasMore}
          onLoadMore={loadMoreHistory}
          onClearOldHistory={handleClearOldHistory}
          isClearingOld={isClearingOld}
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
    gap: Spacing.five,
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
