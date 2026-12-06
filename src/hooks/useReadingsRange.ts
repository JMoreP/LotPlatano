import { useCallback, useEffect, useState } from 'react';
import { collection, onSnapshot, orderBy, query, Timestamp, where } from 'firebase/firestore';

import { db } from '@/lib/firebase';
import type { Reading } from '@/types/firestore';

export type TimeRange = 'hoy' | 'semana' | 'mes';

const RANGE_DURATION_MS: Record<TimeRange, number> = {
  hoy: 24 * 60 * 60 * 1000,
  semana: 7 * 24 * 60 * 60 * 1000,
  mes: 30 * 24 * 60 * 60 * 1000,
};

export interface UseReadingsRangeResult {
  data: Reading[];
  loading: boolean;
  error: Error | null;
  retry: () => void;
}

interface ReadingsRangeState {
  subscriptionKey: string | null;
  data: Reading[];
  error: Error | null;
}

/**
 * Escucha en tiempo real las lecturas de `readings` dentro de un rango temporal (`hoy`, `semana`, `mes`)
 * ordenadas de forma ascendente por `timestamp`.
 */
export function useReadingsRange(range: TimeRange): UseReadingsRangeResult {
  const [retryCount, setRetryCount] = useState<number>(0);
  const subscriptionKey = `${range}:${retryCount}`;

  const [state, setState] = useState<ReadingsRangeState>({
    subscriptionKey: null,
    data: [],
    error: null,
  });

  const retry = useCallback(() => {
    setRetryCount((prev) => prev + 1);
  }, []);

  useEffect(() => {
    const startTimestamp = Timestamp.fromMillis(Date.now() - RANGE_DURATION_MS[range]);

    const readingsQuery = query(
      collection(db, 'readings'),
      where('timestamp', '>=', startTimestamp),
      orderBy('timestamp', 'asc')
    );

    const unsubscribe = onSnapshot(
      readingsQuery,
      (snapshot) => {
        const readings: Reading[] = snapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          ...(docSnap.data() as Omit<Reading, 'id'>),
        }));

        setState({
          subscriptionKey,
          data: readings,
          error: null,
        });
      },
      (snapshotError) => {
        setState({
          subscriptionKey,
          data: [],
          error: snapshotError,
        });
      }
    );

    return () => {
      unsubscribe();
    };
  }, [range, subscriptionKey]);

  const isLoading = state.subscriptionKey !== subscriptionKey;

  return {
    data: isLoading ? [] : state.data,
    loading: isLoading,
    error: isLoading ? null : state.error,
    retry,
  };
}
