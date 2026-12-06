import AsyncStorage from '@react-native-async-storage/async-storage';
import { collection, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Platform, useColorScheme as useRNColorScheme } from 'react-native';

import { db } from '@/lib/firebase';
import { setHapticsEnabled as setGlobalHapticsEnabled } from '@/utils/haptics';
import { getDefaultPlantingDate } from '@/utils/phenology';

type NotificationsModule = typeof import('expo-notifications');

let cachedNotificationsModule: NotificationsModule | null | undefined;

async function getNotificationsModule(): Promise<NotificationsModule | null> {
  if (cachedNotificationsModule !== undefined) {
    return cachedNotificationsModule;
  }
  try {
    const mod = await import('expo-notifications');
    cachedNotificationsModule = mod;
    return mod;
  } catch {
    cachedNotificationsModule = null;
    return null;
  }
}

export type ThemePreference = 'system' | 'light' | 'dark';

export interface SettingsState {
  themePreference: ThemePreference;
  notificationsEnabled: boolean;
  hapticsEnabled: boolean;
  plantingDate: string;
  effectiveColorScheme: 'light' | 'dark';
  isLoaded: boolean;
  setThemePreference: (pref: ThemePreference) => Promise<void>;
  setNotificationsEnabled: (enabled: boolean) => Promise<boolean>;
  setHapticsEnabled: (enabled: boolean) => Promise<void>;
  setPlantingDate: (isoDate: string) => Promise<void>;
  sendTestNotification: () => Promise<void>;
}

const STORAGE_KEY = '@lotplatano/settings';

const SettingsContext = createContext<SettingsState | null>(null);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useRNColorScheme() ?? 'light';

  const [themePreference, setThemePreferenceState] = useState<ThemePreference>('system');
  const [notificationsEnabled, setNotificationsEnabledState] = useState<boolean>(false);
  const [hapticsEnabled, setHapticsEnabledState] = useState<boolean>(true);
  const [plantingDate, setPlantingDateState] = useState<string>(getDefaultPlantingDate());
  const [isLoaded, setIsLoaded] = useState<boolean>(false);

  // Cargar preferencias iniciales de AsyncStorage
  useEffect(() => {
    async function loadSettings() {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed.themePreference) setThemePreferenceState(parsed.themePreference);
          if (typeof parsed.notificationsEnabled === 'boolean') {
            setNotificationsEnabledState(parsed.notificationsEnabled);
          }
          if (typeof parsed.hapticsEnabled === 'boolean') {
            setHapticsEnabledState(parsed.hapticsEnabled);
            setGlobalHapticsEnabled(parsed.hapticsEnabled);
          }
          if (typeof parsed.plantingDate === 'string' && parsed.plantingDate) {
            setPlantingDateState(parsed.plantingDate);
          }
        }
      } catch (err) {
        console.warn('Error al cargar configuración local:', err);
      } finally {
        setIsLoaded(true);
      }
    }
    loadSettings();
  }, []);

  // Configuración segura del handler y canal de notificaciones (tolerante si falta el módulo nativo)
  useEffect(() => {
    let active = true;
    async function setupNotifications() {
      const Notifications = await getNotificationsModule();
      if (!active || !Notifications) return;

      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: true,
          shouldSetBadge: false,
        }),
      });

      if (Platform.OS === 'android') {
        Notifications.setNotificationChannelAsync('alerts-channel', {
          name: 'Alertas Fitosanitarias',
          importance: Notifications.AndroidImportance.HIGH,
          sound: 'default',
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#EF4444',
        }).catch(() => {});
      }
    }
    setupNotifications();
    return () => {
      active = false;
    };
  }, []);

  // Guardar en AsyncStorage
  const persistSettings = useCallback(
    async (next: {
      themePreference?: ThemePreference;
      notificationsEnabled?: boolean;
      hapticsEnabled?: boolean;
      plantingDate?: string;
    }) => {
      try {
        const current = {
          themePreference: next.themePreference ?? themePreference,
          notificationsEnabled: next.notificationsEnabled ?? notificationsEnabled,
          hapticsEnabled: next.hapticsEnabled ?? hapticsEnabled,
          plantingDate: next.plantingDate ?? plantingDate,
        };
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(current));
      } catch (err) {
        console.warn('Error al guardar configuración local:', err);
      }
    },
    [themePreference, notificationsEnabled, hapticsEnabled, plantingDate]
  );

  const setThemePreference = useCallback(
    async (pref: ThemePreference) => {
      setThemePreferenceState(pref);
      await persistSettings({ themePreference: pref });
    },
    [persistSettings]
  );

  const setHapticsEnabled = useCallback(
    async (enabled: boolean) => {
      setHapticsEnabledState(enabled);
      setGlobalHapticsEnabled(enabled);
      await persistSettings({ hapticsEnabled: enabled });
    },
    [persistSettings]
  );

  const setPlantingDate = useCallback(
    async (isoDate: string) => {
      setPlantingDateState(isoDate);
      await persistSettings({ plantingDate: isoDate });
    },
    [persistSettings]
  );

  const setNotificationsEnabled = useCallback(
    async (enabled: boolean): Promise<boolean> => {
      if (!enabled) {
        setNotificationsEnabledState(false);
        await persistSettings({ notificationsEnabled: false });
        return true;
      }

      try {
        const Notifications = await getNotificationsModule();
        if (!Notifications) {
          Alert.alert(
            'Módulo nativo no disponible',
            'Las notificaciones nativas requieren compilar un Development Build actualizado.'
          );
          setNotificationsEnabledState(false);
          await persistSettings({ notificationsEnabled: false });
          return false;
        }

        const { status: existingStatus } = await Notifications.getPermissionsAsync();
        let finalStatus = existingStatus;

        if (existingStatus !== 'granted') {
          const { status } = await Notifications.requestPermissionsAsync();
          finalStatus = status;
        }

        if (finalStatus !== 'granted') {
          Alert.alert(
            'Permisos requeridos',
            'Para recibir alertas del lote en tu teléfono, por favor habilita los permisos de notificaciones en los ajustes del sistema.'
          );
          setNotificationsEnabledState(false);
          await persistSettings({ notificationsEnabled: false });
          return false;
        }

        setNotificationsEnabledState(true);
        await persistSettings({ notificationsEnabled: true });
        return true;
      } catch (err) {
        console.warn('Error al solicitar permisos de notificación:', err);
        setNotificationsEnabledState(false);
        await persistSettings({ notificationsEnabled: false });
        return false;
      }
    },
    [persistSettings]
  );

  const sendTestNotification = useCallback(async () => {
    try {
      const Notifications = await getNotificationsModule();
      if (!Notifications) {
        Alert.alert(
          'Módulo nativo no disponible',
          'Las notificaciones nativas requieren un Development Build actualizado.'
        );
        return;
      }
      await Notifications.scheduleNotificationAsync({
        content: {
          title: '🌱 Alerta de Prueba — lotPlatano',
          body: 'Notificaciones activas. Recibirás alertas agronómicas automáticas del ESP32.',
          sound: true,
          data: { test: true },
        },
        trigger: null,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al enviar notificación';
      Alert.alert('Aviso', msg);
    }
  }, []);

  // Listener en tiempo real para alertas fitosanitarias entrantes
  const isFirstSnapshotRef = useRef<boolean>(true);
  const lastNotifiedIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!notificationsEnabled) return;

    isFirstSnapshotRef.current = true;

    const alertsQuery = query(
      collection(db, 'alerts'),
      where('leida', '==', false),
      orderBy('timestamp', 'desc'),
      limit(1)
    );

    const unsubscribe = onSnapshot(
      alertsQuery,
      (snapshot) => {
        if (snapshot.empty) {
          isFirstSnapshotRef.current = false;
          return;
        }

        const latestDoc = snapshot.docs[0];
        const alertId = latestDoc.id;
        const data = latestDoc.data();

        // Ignorar la primera carga inicial para no repetir alertas existentes
        if (isFirstSnapshotRef.current) {
          isFirstSnapshotRef.current = false;
          lastNotifiedIdRef.current = alertId;
          return;
        }

        if (alertId !== lastNotifiedIdRef.current) {
          lastNotifiedIdRef.current = alertId;
          const isCritica = data.severidad === 'critica';
          const title = isCritica
            ? `🚨 Alerta Crítica: ${data.tipo === 'hongo' ? 'Riesgo Fúngico' : 'Estrés Hídrico'}`
            : `⚠️ Alerta Preventiva: ${data.tipo === 'hongo' ? 'Riesgo Fúngico' : 'Estrés Hídrico'}`;
          const body = data.descripcion || data.recomendacion || 'Se detectaron anomalías en el lote de plátano.';

          getNotificationsModule()
            .then((Notifications) => {
              if (!Notifications) return;
              return Notifications.scheduleNotificationAsync({
                content: {
                  title,
                  body,
                  sound: true,
                  data: { alertId, tipo: data.tipo, severidad: data.severidad },
                },
                trigger: null,
              });
            })
            .catch(() => {});
        }
      },
      (error) => {
        console.warn('Error en listener de notificaciones de alertas:', error);
      }
    );

    return () => {
      unsubscribe();
    };
  }, [notificationsEnabled]);

  // Esquema efectivo de color
  const effectiveColorScheme = useMemo<'light' | 'dark'>(() => {
    if (themePreference === 'light') return 'light';
    if (themePreference === 'dark') return 'dark';
    return systemScheme === 'dark' ? 'dark' : 'light';
  }, [themePreference, systemScheme]);

  const value = useMemo<SettingsState>(
    () => ({
      themePreference,
      notificationsEnabled,
      hapticsEnabled,
      plantingDate,
      effectiveColorScheme,
      isLoaded,
      setThemePreference,
      setNotificationsEnabled,
      setHapticsEnabled,
      setPlantingDate,
      sendTestNotification,
    }),
    [
      themePreference,
      notificationsEnabled,
      hapticsEnabled,
      plantingDate,
      effectiveColorScheme,
      isLoaded,
      setThemePreference,
      setNotificationsEnabled,
      setHapticsEnabled,
      setPlantingDate,
      sendTestNotification,
    ]
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsState {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error('useSettings debe ser utilizado dentro de un SettingsProvider');
  }
  return context;
}

export function useSettingsOptional(): SettingsState | null {
  return useContext(SettingsContext);
}
