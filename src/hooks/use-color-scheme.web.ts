import { useSyncExternalStore } from 'react';
import { useColorScheme as useRNColorScheme } from 'react-native';
import { useSettingsOptional } from '@/context/SettingsContext';

const emptySubscribe = () => () => {};

/**
 * To support static rendering, this value needs to be re-calculated on the client side for web
 */
export function useColorScheme(): 'light' | 'dark' {
  const hasHydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const settings = useSettingsOptional();
  const system = useRNColorScheme() ?? 'light';

  if (!hasHydrated) {
    return 'light';
  }

  if (settings) {
    return settings.effectiveColorScheme;
  }

  return system === 'dark' ? 'dark' : 'light';
}
