import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  G,
  Path,
  RadialGradient as SvgRadialGradient,
  Stop,
} from 'react-native-svg';

export type LlanoAtmosphereKey = 'fresca' | 'pleno' | 'calido';

interface DynamicLlanoBackdropProps {
  temperatura: number | null;
  isDark: boolean;
  soilHorizonBottom: number;
  badgeTopOffset: number;
}

const ATMOSPHERE_PALETTES: Record<
  LlanoAtmosphereKey,
  {
    light: readonly [string, string, string];
    dark: readonly [string, string, string];
    sunColor: string;
    horizonBackLight: string;
    horizonFrontLight: string;
    horizonBackDark: string;
    horizonFrontDark: string;
    label: string;
    icon: 'partly-sunny-outline' | 'sunny-outline' | 'flame-outline';
    accentLight: string;
    accentDark: string;
  }
> = {
  fresca: {
    light: ['#DBEAFE', '#EFF6FF', '#F8FAFC'] as const,
    dark: ['#0B1526', '#111D30', '#12151B'] as const,
    sunColor: '#93C5FD',
    horizonBackLight: '#1E3A8A',
    horizonFrontLight: '#047857',
    horizonBackDark: '#38BDF8',
    horizonFrontDark: '#10B981',
    label: 'Mañana fresca',
    icon: 'partly-sunny-outline',
    accentLight: '#0369A1',
    accentDark: '#7DD3FC',
  },
  pleno: {
    light: ['#E0F2FE', '#FEFCE8', '#F8FAFC'] as const,
    dark: ['#0E1A2B', '#161E29', '#12151B'] as const,
    sunColor: '#FDE047',
    horizonBackLight: '#065F46',
    horizonFrontLight: '#15803D',
    horizonBackDark: '#34D399',
    horizonFrontDark: '#10B981',
    label: 'Sol pleno',
    icon: 'sunny-outline',
    accentLight: '#047857',
    accentDark: '#6EE7B7',
  },
  calido: {
    light: ['#FFEDD5', '#FEF3C7', '#FAF8F5'] as const,
    dark: ['#221512', '#1B161A', '#12151B'] as const,
    sunColor: '#FB923C',
    horizonBackLight: '#9A3412',
    horizonFrontLight: '#B45309',
    horizonBackDark: '#FBBF24',
    horizonFrontDark: '#F59E0B',
    label: 'Calor llanero',
    icon: 'flame-outline',
    accentLight: '#B45309',
    accentDark: '#FCD34D',
  },
};

export function getLlanoAtmosphereKey(
  temperatura: number | null
): LlanoAtmosphereKey {
  if (temperatura === null || Number.isNaN(temperatura)) {
    return 'pleno';
  }
  if (temperatura < 26) {
    return 'fresca';
  }
  if (temperatura <= 32) {
    return 'pleno';
  }
  return 'calido';
}

export function DynamicLlanoBackdrop({
  temperatura,
  isDark,
  soilHorizonBottom,
  badgeTopOffset,
}: DynamicLlanoBackdropProps) {
  const { width: screenWidth } = useWindowDimensions();

  const currentKey = getLlanoAtmosphereKey(temperatura);
  const currentMeta = ATMOSPHERE_PALETTES[currentKey];

  // Transiciones suaves de 900ms entre las 3 atmósferas
  const frescaOp = useSharedValue(currentKey === 'fresca' ? 1 : 0);
  const plenoOp = useSharedValue(currentKey === 'pleno' ? 1 : 0);
  const calidoOp = useSharedValue(currentKey === 'calido' ? 1 : 0);

  // Desplazamiento horizontal lento de 2 nubes translúcidas (42,000 ms en bucle lineal)
  const cloudDrift = useSharedValue(0);

  useEffect(() => {
    frescaOp.set(
      withTiming(currentKey === 'fresca' ? 1 : 0, {
        duration: 900,
        easing: Easing.out(Easing.cubic),
      })
    );
    plenoOp.set(
      withTiming(currentKey === 'pleno' ? 1 : 0, {
        duration: 900,
        easing: Easing.out(Easing.cubic),
      })
    );
    calidoOp.set(
      withTiming(currentKey === 'calido' ? 1 : 0, {
        duration: 900,
        easing: Easing.out(Easing.cubic),
      })
    );
  }, [currentKey, frescaOp, plenoOp, calidoOp]);

  useEffect(() => {
    cloudDrift.set(0);
    cloudDrift.set(
      withRepeat(
        withTiming(1, {
          duration: 42000,
          easing: Easing.linear,
        }),
        -1,
        true
      )
    );
  }, [cloudDrift]);

  const frescaStyle = useAnimatedStyle(() => ({
    opacity: frescaOp.value,
  }));
  const plenoStyle = useAnimatedStyle(() => ({
    opacity: plenoOp.value,
  }));
  const calidoStyle = useAnimatedStyle(() => ({
    opacity: calidoOp.value,
  }));

  const cloud1Style = useAnimatedStyle(() => ({
    transform: [
      {
        translateX:
          -35 + cloudDrift.value * Math.max(110, screenWidth * 0.34),
      },
    ],
  }));

  const cloud2Style = useAnimatedStyle(() => ({
    transform: [
      {
        translateX:
          45 - cloudDrift.value * Math.max(95, screenWidth * 0.28),
      },
    ],
  }));

  const horizonBackColor = isDark
    ? currentMeta.horizonBackDark
    : currentMeta.horizonBackLight;
  const horizonFrontColor = isDark
    ? currentMeta.horizonFrontDark
    : currentMeta.horizonFrontLight;

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {/* 1. CAPAS DE CIELO DINÁMICO (Transición suave de 900ms entre fresca, pleno y cálido) */}
      <Animated.View style={[StyleSheet.absoluteFill, frescaStyle]}>
        <LinearGradient
          colors={
            (isDark
              ? ATMOSPHERE_PALETTES.fresca.dark
              : ATMOSPHERE_PALETTES.fresca.light) as unknown as [
              string,
              string,
              string,
            ]
          }
          locations={[0, 0.55, 1]}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>

      <Animated.View style={[StyleSheet.absoluteFill, plenoStyle]}>
        <LinearGradient
          colors={
            (isDark
              ? ATMOSPHERE_PALETTES.pleno.dark
              : ATMOSPHERE_PALETTES.pleno.light) as unknown as [
              string,
              string,
              string,
            ]
          }
          locations={[0, 0.55, 1]}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>

      <Animated.View style={[StyleSheet.absoluteFill, calidoStyle]}>
        <LinearGradient
          colors={
            (isDark
              ? ATMOSPHERE_PALETTES.calido.dark
              : ATMOSPHERE_PALETTES.calido.light) as unknown as [
              string,
              string,
              string,
            ]
          }
          locations={[0, 0.55, 1]}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>

      {/* 2. HALO SOLAR / BRUMA ATMOSFÉRICA EN LA ESQUINA SUPERIOR DERECHA */}
      <View style={styles.sunGlowContainer}>
        <Svg width={280} height={280} viewBox="0 0 280 280">
          <Defs>
            <SvgRadialGradient id="llanoSunHalo" cx="72%" cy="28%" r="65%">
              <Stop
                offset="0%"
                stopColor={currentMeta.sunColor}
                stopOpacity={isDark ? '0.22' : '0.38'}
              />
              <Stop
                offset="55%"
                stopColor={currentMeta.sunColor}
                stopOpacity={isDark ? '0.08' : '0.14'}
              />
              <Stop
                offset="100%"
                stopColor={currentMeta.sunColor}
                stopOpacity="0"
              />
            </SvgRadialGradient>
          </Defs>
          <Circle cx="200" cy="78" r="170" fill="url(#llanoSunHalo)" />
        </Svg>
      </View>

      {/* 3. NUBES LLANERAS TRANSLÚCIDAS EN DESPLAZAMIENTO CONTINUO (42,000 ms) */}
      <Animated.View
        style={[
          styles.cloudLayer1,
          { top: badgeTopOffset + 34 },
          cloud1Style,
        ]}>
        <Svg width={190} height={54} viewBox="0 0 190 54">
          <Path
            d="M 24 42 L 158 42 C 172 42 180 33 176 22 C 173 14 162 11 153 14 C 146 4 130 0 116 5 C 106 -1 88 1 80 11 C 66 8 52 15 48 26 C 34 25 22 33 24 42 Z"
            fill={isDark ? '#E2E8F0' : '#FFFFFF'}
            fillOpacity={isDark ? 0.06 : 0.62}
          />
        </Svg>
      </Animated.View>

      <Animated.View
        style={[
          styles.cloudLayer2,
          { top: badgeTopOffset + 92 },
          cloud2Style,
        ]}>
        <Svg width={150} height={44} viewBox="0 0 150 44">
          <Path
            d="M 18 35 L 128 35 C 139 35 144 27 140 19 C 137 13 128 11 121 13 C 115 5 101 2 90 6 C 81 2 67 4 61 12 C 50 10 39 16 36 24 C 25 23 16 29 18 35 Z"
            fill={isDark ? '#CBD5E1' : '#FFFFFF'}
            fillOpacity={isDark ? 0.05 : 0.48}
          />
        </Svg>
      </Animated.View>

      {/* 4. SILUETA LEJANA DE HORIZONTE LLANERO EN DOS PLANOS (opacidades 0.10 y 0.16 sobre la línea de tierra) */}
      <View
        style={[
          styles.horizonSilhouetteContainer,
          { bottom: Math.max(0, soilHorizonBottom - 6) },
        ]}>
        <Svg
          width={screenWidth}
          height={96}
          viewBox={`0 0 ${screenWidth} 96`}>
          {/* Plano lejano: serranía / sabana suave (opacidad 0.10) */}
          <Path
            d={`M 0 66 Q ${screenWidth * 0.18} 34, ${screenWidth * 0.42} 50 T ${screenWidth * 0.82} 42 T ${screenWidth} 52 L ${screenWidth} 96 L 0 96 Z`}
            fill={horizonBackColor}
            fillOpacity={0.1}
          />
          {/* Plano cercano: lomas llaneras y morichales distantes (opacidad 0.16) */}
          <Path
            d={`M 0 74 Q ${screenWidth * 0.25} 52, ${screenWidth * 0.52} 66 T ${screenWidth} 58 L ${screenWidth} 96 L 0 96 Z`}
            fill={horizonFrontColor}
            fillOpacity={0.16}
          />
          {/* Siluetas minimalistas de palmas llaneras lejanas a la izquierda */}
          <G opacity={0.14} fill={horizonFrontColor}>
            <Path d="M 38 70 L 40 53 L 41 70 Z" />
            <Circle cx="39.5" cy="51" r="5.5" />
            <Path d="M 56 72 L 57.5 58 L 58.5 72 Z" />
            <Circle cx="57.5" cy="56.5" r="4.2" />
          </G>
        </Svg>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sunGlowContainer: {
    position: 'absolute',
    top: -12,
    right: -18,
    width: 280,
    height: 280,
  },
  cloudLayer1: {
    position: 'absolute',
    left: 16,
  },
  cloudLayer2: {
    position: 'absolute',
    right: 28,
  },
  horizonSilhouetteContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 96,
  },
});
