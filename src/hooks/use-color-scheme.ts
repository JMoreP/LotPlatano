import { useColorScheme as useRNColorScheme } from 'react-native';
import { useSettingsOptional } from '@/context/SettingsContext';

export function useColorScheme(): 'light' | 'dark' {
  const settings = useSettingsOptional();
  const system = useRNColorScheme() ?? 'light';
  if (settings) {
    return settings.effectiveColorScheme;
  }
  return system === 'dark' ? 'dark' : 'light';
}
