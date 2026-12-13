import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useMemo } from 'react';
import { type LayoutChangeEvent, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient as SvgGradient, Path, Stop } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import { Fonts } from '@/constants/theme';

export type MoistureState = 'seco' | 'optimo' | 'saturado' | 'sin_datos';

export interface ScenePalette {
  sky: readonly [string, string];
  waterTop: string;
  waterMid: string;
  waterDeep: string;
  waveBack: string;
  meniscus: string;
}

export function getScenePalette(state: MoistureState, isDark: boolean): ScenePalette {
  if (state === 'seco') {
    return isDark
      ? {
          sky: ['#2D2114', '#1E160D'],
          waterTop: '#E59A3C',
          waterMid: '#9A5B14',
          waterDeep: '#3A1F04',
          waveBack: '#C9822B',
          meniscus: 'rgba(254, 240, 199, 0.72)',
        }
      : {
          sky: ['#9E7A4A', '#7A5A30'],
          waterTop: '#F5B041',
          waterMid: '#B9701A',
          waterDeep: '#5C3408',
          waveBack: '#DC9635',
          meniscus: 'rgba(255, 247, 230, 0.78)',
        };
  }
  if (state === 'saturado') {
    return isDark
      ? {
          sky: ['#0F2438', '#0A1929'],
          waterTop: '#38BDF8',
          waterMid: '#0369A1',
          waterDeep: '#062038',
          waveBack: '#0EA5E9',
          meniscus: 'rgba(224, 242, 254, 0.75)',
        }
      : {
          sky: ['#4E84A8', '#33658A'],
          waterTop: '#38BDF8',
          waterMid: '#0284C7',
          waterDeep: '#083358',
          waveBack: '#29A8E0',
          meniscus: 'rgba(240, 249, 255, 0.85)',
        };
  }
  if (state === 'sin_datos') {
    return isDark
      ? {
          sky: ['#1D222B', '#14181F'],
          waterTop: '#64748B',
          waterMid: '#334155',
          waterDeep: '#0F172A',
          waveBack: '#475569',
          meniscus: 'rgba(226, 232, 240, 0.5)',
        }
      : {
          sky: ['#788696', '#5B6978'],
          waterTop: '#94A3B8',
          waterMid: '#475569',
          waterDeep: '#1E293B',
          waveBack: '#64748B',
          meniscus: 'rgba(241, 245, 249, 0.65)',
        };
  }
  // Óptimo: paleta cristalina turquesa-océano estilo agua real del video
  return isDark
    ? {
        sky: ['#143642', '#0D2630'],
        waterTop: '#2DD4BF',
        waterMid: '#0F766E',
        waterDeep: '#042F2E',
        waveBack: '#14B8A6',
        meniscus: 'rgba(204, 251, 241, 0.78)',
      }
    : {
        sky: ['#4C8B9B', '#2F6A7B'],
        waterTop: '#38D9C5',
        waterMid: '#12828A',
        waterDeep: '#073B47',
        waveBack: '#26B5B0',
        meniscus: 'rgba(230, 255, 250, 0.88)',
      };
}

interface ImmersiveWaterSceneProps {
  value: number | null;
  state: MoistureState;
  isDark: boolean;
  topReserved: number;
  bottomReserved: number;
}

const WAVE_AMPLITUDE = 10;
const WAVE_BAND = 36;

interface BubbleSpec {
  id: number;
  leftPct: number;
  size: number;
  duration: number;
  delay: number;
  opacity: number;
}

const BUBBLES: readonly BubbleSpec[] = [
  { id: 1, leftPct: 14, size: 7, duration: 5400, delay: 0, opacity: 0.28 },
  { id: 2, leftPct: 32, size: 5, duration: 4300, delay: 900, opacity: 0.22 },
  { id: 3, leftPct: 52, size: 9, duration: 6100, delay: 1700, opacity: 0.24 },
  { id: 4, leftPct: 68, size: 6, duration: 4800, delay: 400, opacity: 0.30 },
  { id: 5, leftPct: 82, size: 8, duration: 5800, delay: 2200, opacity: 0.20 },
  { id: 6, leftPct: 43, size: 4, duration: 3900, delay: 1400, opacity: 0.26 },
  { id: 7, leftPct: 76, size: 5, duration: 4600, delay: 2900, opacity: 0.22 },
] as const;

function FloatingBubble({ spec }: { spec: BubbleSpec }) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.set(
      withDelay(
        spec.delay,
        withRepeat(
          withTiming(1, { duration: spec.duration, easing: Easing.inOut(Easing.quad) }),
          -1,
          false
        )
      )
    );
  }, [progress, spec.delay, spec.duration]);

  const animStyle = useAnimatedStyle(() => {
    const translateY = (1 - progress.value) * 260;
    const translateX = Math.sin(progress.value * Math.PI * 2) * 8;
    const fade =
      progress.value < 0.15
        ? progress.value / 0.15
        : progress.value > 0.8
          ? (1 - progress.value) / 0.2
          : 1;
    return {
      opacity: fade * spec.opacity,
      transform: [{ translateY }, { translateX }],
    };
  });

  return (
    <Animated.View
      style={[
        styles.bubble,
        {
          left: `${spec.leftPct}%`,
          width: spec.size,
          height: spec.size,
          borderRadius: spec.size / 2,
        },
        animStyle,
      ]}
    />
  );
}

function buildWaveCurve(width: number, period: number, amplitude: number): string {
  const half = period / 2;
  const mid = WAVE_BAND / 2;
  let d = `M 0 ${mid}`;
  for (let x = 0; x < width; x += period) {
    d += ` C ${x + half * 0.45} ${mid - amplitude}, ${x + half * 0.55} ${mid - amplitude}, ${x + half} ${mid}`;
    d += ` C ${x + half * 1.45} ${mid + amplitude}, ${x + half * 1.55} ${mid + amplitude}, ${x + period} ${mid}`;
  }
  return d;
}

/**
 * Escena física de agua real a pantalla completa:
 * - Se inclina con la gravedad real del teléfono (Accelerometer de expo-sensors).
 * - Hace chapoteo elástico ("slosh") al subir/bajar la humedad.
 * - Doble ola sinusoidal con menisco brillante en la cresta y burbujas subacuáticas.
 * - Porcentaje gigante sumergido justo debajo de la cresta, igual al video de referencia.
 */
export function ImmersiveWaterScene({
  value,
  state,
  isDark,
  topReserved,
  bottomReserved,
}: ImmersiveWaterSceneProps) {
  const { width: screenWidth, height: windowHeight } = useWindowDimensions();
  const palette = getScenePalette(state, isDark);

  // Contenedor más ancho que la pantalla para que al inclinarse hasta 20° nunca muestre huecos en los bordes
  const oversizedWidth = Math.ceil(screenWidth * 1.65);
  const horizontalOffset = -Math.round((oversizedWidth - screenWidth) / 2);

  const sceneHeight = useSharedValue(windowHeight);
  const level = useSharedValue(0);
  const frontX = useSharedValue(0);
  const backX = useSharedValue(0);
  const sensorTiltDeg = useSharedValue(0);
  const sloshDeg = useSharedValue(0);

  const period = Math.max(150, Math.round(screenWidth * 0.72));
  const waveWidth = oversizedWidth + period * 2;

  const { frontFillPath, frontStrokePath, backFillPath } = useMemo(() => {
    const fCurve = buildWaveCurve(waveWidth, period, WAVE_AMPLITUDE);
    const bCurve = buildWaveCurve(waveWidth, period, WAVE_AMPLITUDE * 0.75);
    return {
      frontStrokePath: fCurve,
      frontFillPath: `${fCurve} L ${waveWidth} ${WAVE_BAND + 4} L 0 ${WAVE_BAND + 4} Z`,
      backFillPath: `${bCurve} L ${waveWidth} ${WAVE_BAND + 4} L 0 ${WAVE_BAND + 4} Z`,
    };
  }, [waveWidth, period]);

  const safePct = value !== null ? Math.max(0, Math.min(100, value)) : 0;

  // Subida/bajada del nivel + chapoteo físico ("slosh") cuando cambia la humedad
  useEffect(() => {
    level.set(withSpring(safePct / 100, { damping: 14, stiffness: 68, mass: 1.15 }));
    sloshDeg.set(
      withSequence(
        withTiming(5.5, { duration: 220, easing: Easing.out(Easing.quad) }),
        withTiming(-4.2, { duration: 300, easing: Easing.inOut(Easing.sin) }),
        withSpring(0, { damping: 6, stiffness: 85 })
      )
    );
  }, [level, sloshDeg, safePct]);

  // Movimiento continuo de doble ola
  useEffect(() => {
    frontX.set(0);
    backX.set(-period);
    frontX.set(
      withRepeat(withTiming(-period, { duration: 3100, easing: Easing.linear }), -1, false)
    );
    backX.set(
      withRepeat(withTiming(0, { duration: 4700, easing: Easing.linear }), -1, false)
    );
  }, [frontX, backX, period]);

  // Inclinación física por acelerómetro (lazy import seguro para web/simuladores)
  useEffect(() => {
    let active = true;
    let subscription: { remove: () => void } | null = null;

    async function subscribeSensor() {
      try {
        const sensors = await import('expo-sensors');
        const available = await sensors.Accelerometer.isAvailableAsync();
        if (!active || !available) return;
        sensors.Accelerometer.setUpdateInterval(40);
        subscription = sensors.Accelerometer.addListener(({ x }) => {
          // x ~ -1..1 -> inclinamos la superficie en sentido contrario para simular gravedad real
          const clampedDeg = Math.max(-18, Math.min(18, x * 24));
          sensorTiltDeg.set(
            withSpring(clampedDeg, { damping: 15, stiffness: 80, mass: 0.9 })
          );
        });
      } catch {
        // Sin sensor físico (emulador/web): sigue funcionando con el slosh suave
      }
    }

    subscribeSensor();
    return () => {
      active = false;
      subscription?.remove();
    };
  }, [sensorTiltDeg]);

  const handleLayout = (e: LayoutChangeEvent) => {
    sceneHeight.set(e.nativeEvent.layout.height);
  };

  // Altura vertical de la superficie del agua + rotación real por gravedad y chapoteo
  const waterBodyStyle = useAnimatedStyle(() => {
    const bottomY = sceneHeight.value - bottomReserved - 20;
    const topY = topReserved + 22;
    const surfaceY = bottomY + (topY - bottomY) * level.value;
    const totalTilt = sensorTiltDeg.value + sloshDeg.value;
    return {
      transform: [
        { translateY: surfaceY - WAVE_BAND / 2 },
        { rotate: `${totalTilt.toFixed(2)}deg` },
      ],
    };
  });

  // Porcentaje gigante sumergido justo DEBAJO de la cresta de la ola (igual que en el video)
  const percentStyle = useAnimatedStyle(() => {
    const bottomY = sceneHeight.value - bottomReserved - 20;
    const topY = topReserved + 22;
    const surfaceY = bottomY + (topY - bottomY) * level.value;
    // Asegurar que incluso a 0-15% el número no quede escondido detrás de la hoja inferior
    const maxY = sceneHeight.value - bottomReserved - 102;
    const clampedY = Math.min(maxY, surfaceY + 4);
    const subtleTilt = (sensorTiltDeg.value + sloshDeg.value) * 0.25;
    return {
      transform: [{ translateY: clampedY }, { rotate: `${subtleTilt.toFixed(2)}deg` }],
    };
  });

  const frontWaveStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: frontX.value }],
  }));
  const backWaveStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: backX.value }],
  }));

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} onLayout={handleLayout}>
      {/* Fondo atmosférico superior limpio */}
      <LinearGradient
        colors={palette.sky}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.8, y: 0.9 }}
        style={StyleSheet.absoluteFill}
      />

      {/* Destello suave de luz natural arriba */}
      <LinearGradient
        colors={['rgba(255,255,255,0.14)', 'rgba(255,255,255,0.02)', 'rgba(255,255,255,0)']}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 0.7, y: 0.5 }}
        style={StyleSheet.absoluteFill}
      />

      {/* Cuerpo de agua físico con inclinación gravitacional */}
      <Animated.View
        style={[
          styles.waterBody,
          {
            left: horizontalOffset,
            width: oversizedWidth,
            height: windowHeight + 160,
          },
          waterBodyStyle,
        ]}>
        {/* Ola trasera translúcida (profundidad 3D) */}
        <Animated.View style={[styles.waveRow, backWaveStyle]}>
          <Svg width={waveWidth} height={WAVE_BAND + 4}>
            <Path d={backFillPath} fill={palette.waveBack} fillOpacity={0.52} />
          </Svg>
        </Animated.View>

        {/* Ola frontal con degradado + menisco luminoso brillante */}
        <Animated.View style={[styles.waveRow, { top: 4 }, frontWaveStyle]}>
          <Svg width={waveWidth} height={WAVE_BAND + 4}>
            <Defs>
              <SvgGradient id="crestGrad" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={palette.waterTop} stopOpacity="0.98" />
                <Stop offset="1" stopColor={palette.waterTop} stopOpacity="1" />
              </SvgGradient>
            </Defs>
            <Path d={frontFillPath} fill="url(#crestGrad)" />
            <Path
              d={frontStrokePath}
              fill="none"
              stroke={palette.meniscus}
              strokeWidth={2.5}
              strokeLinecap="round"
            />
          </Svg>
        </Animated.View>

        {/* Volumen profundo del agua */}
        <LinearGradient
          colors={[palette.waterTop, palette.waterMid, palette.waterDeep]}
          locations={[0, 0.28, 0.85]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={[styles.waterFill, { top: WAVE_BAND + 2 }]}
        />

        {/* Caústica / reflejo subacuático justo bajo la cresta */}
        <LinearGradient
          colors={['rgba(255,255,255,0.22)', 'rgba(255,255,255,0)']}
          start={{ x: 0.3, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={[styles.causticBand, { top: WAVE_BAND + 2 }]}
        />

        {/* Burbujas subacuáticas ascendentes */}
        <View
          style={[
            styles.bubblesContainer,
            {
              left: -horizontalOffset,
              width: screenWidth,
              top: WAVE_BAND + 12,
            },
          ]}>
          {BUBBLES.map((spec) => (
            <FloatingBubble key={spec.id} spec={spec} />
          ))}
        </View>
      </Animated.View>

      {/* Porcentaje gigante sumergido justo debajo de la cresta (estilo video) */}
      <Animated.View style={[styles.percentRow, percentStyle]}>
        {value !== null ? (
          <AnimatedNumber value={safePct} decimals={0} style={styles.percentText} duration={950} />
        ) : (
          <ThemedText style={styles.percentText}>--</ThemedText>
        )}
        <ThemedText style={styles.percentSign}>%</ThemedText>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  waterBody: {
    position: 'absolute',
    top: 0,
    transformOrigin: 'top center',
  },
  waveRow: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  waterFill: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  causticBand: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 46,
  },
  bubblesContainer: {
    position: 'absolute',
    height: 280,
    overflow: 'hidden',
  },
  bubble: {
    position: 'absolute',
    top: 0,
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
  },
  percentRow: {
    position: 'absolute',
    left: 20,
    top: 0,
    height: 104,
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  percentText: {
    fontFamily: Fonts.sansExtraLight,
    fontSize: 96,
    lineHeight: 102,
    letterSpacing: -4.5,
    color: 'rgba(255, 255, 255, 0.94)',
    fontVariant: ['tabular-nums'],
    padding: 0,
    margin: 0,
  },
  percentSign: {
    fontFamily: Fonts.sansExtraLight,
    fontSize: 48,
    lineHeight: 70,
    color: 'rgba(255, 255, 255, 0.82)',
    marginLeft: 2,
  },
});
