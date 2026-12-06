import { useCallback, useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';

import { db } from '@/lib/firebase';
import type { Device } from '@/types/firestore';

const DEFAULT_DEVICE_ID = 'esp32_platano_01';

export interface UseDeviceStatusResult {
  data: Device | null;
  loading: boolean;
  error: Error | null;
  retry: () => void;
}

interface DeviceStatusState {
  subscriptionKey: string | null;
  data: Device | null;
  error: Error | null;
}

/**
 * Escucha en tiempo real mediante `onSnapshot` el documento de estado de un dispositivo en Firestore.
 * Devuelve `data: null` cuando el documento aún no existe.
 */
export function useDeviceStatus(deviceId: string = DEFAULT_DEVICE_ID): UseDeviceStatusResult {
  const [retryCount, setRetryCount] = useState<number>(0);
  const subscriptionKey = `${deviceId}:${retryCount}`;

  const [state, setState] = useState<DeviceStatusState>({
    subscriptionKey: null,
    data: null,
    error: null,
  });

  const retry = useCallback(() => {
    setRetryCount((prev) => prev + 1);
  }, []);

  useEffect(() => {
    const deviceRef = doc(db, 'devices', deviceId);

    const unsubscribe = onSnapshot(
      deviceRef,
      (snapshot) => {
        setState({
          subscriptionKey,
          data: snapshot.exists()
            ? {
                id: snapshot.id,
                ...(snapshot.data() as Omit<Device, 'id'>),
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
