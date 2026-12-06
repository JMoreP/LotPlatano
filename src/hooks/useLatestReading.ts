import { useCallback, useEffect, useState } from 'react';
import { collection, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';

import { db } from '@/lib/firebase';
import type { Reading } from '@/types/firestore';

const DEFAULT_DEVICE_ID = 'esp32_platano_01';

export interface UseLatestReadingResult {
  data: Reading | null;
  loading: boolean;
  error: Error | null;
  retry: () => void;
}

interface LatestReadingState {
  subscriptionKey: string | null;
  data: Reading | null;
  error: Error | null;
}

/**
 * Escucha en tiempo real la última lectura de un dispositivo en la colección `readings`
 * usando `where` + `orderBy('timestamp', 'desc')` + `limit(1)`.
 */
export function useLatestReading(deviceId: string = DEFAULT_DEVICE_ID): UseLatestReadingResult {
  const [retryCount, setRetryCount] = useState<number>(0);
  const subscriptionKey = `${deviceId}:${retryCount}`;

  const [state, setState] = useState<LatestReadingState>({
    subscriptionKey: null,
    data: null,
    error: null,
  });

  const retry = useCallback(() => {
    setRetryCount((prev) => prev + 1);
  }, []);

  useEffect(() => {
    const latestQuery = query(
      collection(db, 'readings'),
      where('deviceId', '==', deviceId),
      orderBy('timestamp', 'desc'),
      limit(1)
    );

    const unsubscribe = onSnapshot(
      latestQuery,
      (snapshot) => {
        const docSnap = snapshot.docs[0];
        setState({
          subscriptionKey,
          data: docSnap
            ? {
                id: docSnap.id,
                ...(docSnap.data() as Omit<Reading, 'id'>),
              }
            : null,
          error: null,
        });
      },
      (snapshotError) => {
        setState({
          subscriptionKey,
          data: null,
          error: snapshotError,
        });
      }
    );

    return () => {
      unsubscribe();
    };
  }, [deviceId, subscriptionKey]);

  const isLoading = state.subscriptionKey !== subscriptionKey;

  return {
    data: isLoading ? null : state.data,
    loading: isLoading,
    error: isLoading ? null : state.error,
    retry,
  };
}
