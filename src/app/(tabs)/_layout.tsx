import { LinearGradient } from 'expo-linear-gradient';
import { Tabs } from 'expo-router';
import { StyleSheet } from 'react-native';

import { FloatingTabBar } from '@/components/FloatingTabBar';
import { useTheme } from '@/hooks/use-theme';

export default function TabLayout() {
  const theme = useTheme();

  return (
    <LinearGradient
      colors={theme.screenGradient as unknown as [string, string]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.screenGradient}>
      <Tabs
        tabBar={(props) => <FloatingTabBar {...props} />}
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: 'transparent' },
        }}>
        <Tabs.Screen name="index" options={{ title: 'Inicio' }} />
        <Tabs.Screen name="cultivo" options={{ title: 'Cultivo' }} />
        <Tabs.Screen name="diagnostico" options={{ title: 'Diagnóstico' }} />
        <Tabs.Screen name="bitacora" options={{ title: 'Bitácora' }} />
        <Tabs.Screen name="historial" options={{ title: 'Historial' }} />
      </Tabs>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  screenGradient: {
    flex: 1,
  },
});
