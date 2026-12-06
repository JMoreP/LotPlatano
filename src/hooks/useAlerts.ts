import { useCallback, useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';

import { db } from '@/lib/firebase';
import type { Alert } from '@/types/firestore';

export interface UseAlertsResult {
  data: Alert[];
  loading: boolean;
  error: Error | null;
  hasMore: boolean;
  retry: () => void;
  markAsRead: (alertId: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  loadMore: () => void;
  clearOldHistory: () => Promise<number>;
}

interface AlertsState {
  subscriptionKey: string | null;
  data: Alert[];
  hasMore: boolean;
  error: Error | null;
}

const DEFAULT_ACTIVE_LIMIT = 10;
const DEFAULT_HISTORY_LIMIT = 15;
const PAGE_INCREMENT = 15;
const PURGE_BATCH_LIMIT = 50;
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Escucha en tiempo real las alertas filtradas por estado `leida` ordenadas cronológicamente,
 * con paginación controlada mediante limit(), marcado en lote y purga de historial antiguo.
 */
export function useAlerts(leida: boolean, initialLimit?: number): UseAlertsResult {
  const defaultLimit = initialLimit ?? (leida ? DEFAULT_HISTORY_LIMIT : DEFAULT_ACTIVE_LIMIT);
  const [currentLimit, setCurrentLimit] = useState<number>(defaultLimit);
  const [retryCount, setRetryCount] = useState<number>(0);

  const subscriptionKey = `${String(leida)}:${currentLimit}:${retryCount}`;

  const [state, setState] = useState<AlertsState>({
    subscriptionKey: null,
    data: [],
    hasMore: false,
    error: null,
  });

  const retry = useCallback(() => {
    setRetryCount((prev) => prev + 1);
  }, []);

  const loadMore = useCallback(() => {
    setCurrentLimit((prev) => prev + PAGE_INCREMENT);
  }, []);

  const markAsRead = useCallback(async (alertId: string) => {
    const alertRef = doc(db, 'alerts', alertId);
    await updateDoc(alertRef, { leida: true });
  }, []);

  const markAllAsRead = useCallback(async () => {
    if (state.data.length === 0) return;

    const batch = writeBatch(db);
    for (const alert of state.data) {
      if (alert.id) {
        const alertRef = doc(db, 'alerts', alert.id);
        batch.update(alertRef, { leida: true });
      }
    }
    await batch.commit();
  }, [state.data]);

  const clearOldHistory = useCallback(async (): Promise<number> => {
    const thirtyDaysAgoTimestamp = Timestamp.fromMillis(Date.now() - THIRTY_DAYS_MS);
    const oldAlertsQuery = query(
      collection(db, 'alerts'),
      where('leida', '==', true),
      where('timestamp', '<', thirtyDaysAgoTimestamp),
      limit(PURGE_BATCH_LIMIT)
    );

    const snapshot = await getDocs(oldAlertsQuery);
    if (snapshot.empty) return 0;

    const batch = writeBatch(db);
    snapshot.docs.forEach((docSnap) => {
      batch.delete(docSnap.ref);
    });

    await batch.commit();
    return snapshot.docs.length;
  }, []);

  useEffect(() => {
    const alertsQuery = query(
      collection(db, 'alerts'),
      where('leida', '==', leida),
      orderBy('timestamp', 'desc'),
      limit(currentLimit)
    );

    const unsubscribe = onSnapshot(
      alertsQuery,
      (snapshot) => {
        const alerts: Alert[] = snapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          ...(docSnap.data() as Omit<Alert, 'id'>),
        }));

        setState({
          subscriptionKey,
          data: alerts,
          hasMore: snapshot.docs.length >= currentLimit,
          error: null,
        });
      },
      (snapshotError) => {
        setState({
          subscriptionKey,
          data: [],
          hasMore: false,
          error: snapshotError,
        });
      }
    );

    return () => {
      unsubscribe();
    };
  }, [currentLimit, leida, subscriptionKey]);

  const isLoading = state.subscriptionKey !== subscriptionKey;

  return {
    data: isLoading ? [] : state.data,
    loading: isLoading,
    error: isLoading ? null : state.error,
    hasMore: isLoading ? false : state.hasMore,
    retry,
    markAsRead,
    markAllAsRead,
    loadMore,
    clearOldHistory,
  };
}
