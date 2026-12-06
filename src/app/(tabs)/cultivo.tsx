import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { Image, type ImageSource } from 'expo-image';
import { useEffect, useMemo, useState } from 'react';
import {
  type LayoutChangeEvent,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import { DynamicLlanoBackdrop } from '@/components/DynamicLlanoBackdrop';
import { PlantingDateModal } from '@/components/PlantingDateModal';
import { ThemedText } from '@/components/themed-text';
import { GradientCard } from '@/components/ui/GradientCard';
import { Fonts, Palette, Radius, Spacing } from '@/constants/theme';
import { useSettings } from '@/context/SettingsContext';
import { useIsDark, useTheme } from '@/hooks/use-theme';
import { useLatestReading } from '@/hooks/useLatestReading';
import { isHapticsEnabled, triggerHaptic } from '@/utils/haptics';
import {
  calcularEstadoFenologico,
  type EtapaFenologicaKey,
  parsePlantingDateMs,
} from '@/utils/phenology';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const DAY_MS = 24 * 60 * 60 * 1000;

// 4 composiciones verticales unificadas (3:4, 896x1200) con canal alfa transparente en el cielo
// y el corte transversal de suelo + sistema radicular en el ~30.5% inferior.
const UNIFIED_STAGE_IMAGES: Record<EtapaFenologicaKey, ImageSource> = {
  establecimiento: require('../../assets/images/platano/etapa-1-unificada.png'),
  vegetativo: require('../../assets/images/platano/etapa-2-unificada.png'),
  floracion: require('../../assets/images/platano/etapa-3-unificada.png'),
  llenado: require('../../assets/images/platano/etapa-4-unificada.png'),
};

const ALL_STAGE_KEYS: readonly EtapaFenologicaKey[] = [
  'establecimiento',
  'vegetativo',
  'floracion',
  'llenado',
] as const;

const SOIL_HORIZON_RATIO = 0.305;

const STAGE_SHORT_LABEL: Record<EtapaFenologicaKey, string> = {
  establecimiento: 'Brotación y Establecimiento',
  vegetativo: 'Crecimiento Vegetativo',
  floracion: 'Floración y Bellota',
  llenado: 'Llenado de Racimo',
};

const QUICK_SIM_STAGES = [
  { label: 'Real', day: null as number | null },
  { label: 'M1', day: 25 },
  { label: 'M4', day: 120 },
  { label: 'M7', day: 205 },
  { label: 'M10', day: 285 },
];

// Constantes del anillo SVG de la tarjeta Ciclo (34x34 px)
const CYCLE_RING_SIZE = 34;
const CYCLE_STROKE = 3.5;
const CYCLE_RADIUS = (CYCLE_RING_SIZE - CYCLE_STROKE) / 2;
const CYCLE_CIRCUMFERENCE = 2 * Math.PI * CYCLE_RADIUS;

// Constantes de la ola sinusoidal continua para la tarjeta de Humedad Ideal
const WAVE_WIDTH = 150;
const MINI_WAVE_TOTAL_WIDTH = WAVE_WIDTH * 2;
const MINI_WAVE_HEIGHT = 46;
const MINI_WAVE_PATH =
  'M 0 10 Q 37.5 2, 75 10 T 150 10 T 225 10 T 300 10 L 300 46 L 0 46 Z';
const MINI_WAVE_BACK_PATH =
  'M 0 13 Q 37.5 21, 75 13 T 150 13 T 225 13 T 300 13 L 300 46 L 0 46 Z';

export default function CultivoScreen() {
  const theme = useTheme();
  const isDark = useIsDark();
  const insets = useSafeAreaInsets();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();

  const { plantingDate, setPlantingDate } = useSettings();
  const { data: latestReading } = useLatestReading();

  const [modalVisible, setModalVisible] = useState(false);
  const [simulatedDay, setSimulatedDay] = useState<number | null>(null);
  const [mountNowMs] = useState<number>(() => Date.now());
  const [segmentedWidth, setSegmentedWidth] = useState(0);

  const selectedSimIndex = useMemo(() => {
    const idx = QUICK_SIM_STAGES.findIndex((item) => item.day === simulatedDay);
    return idx >= 0 ? idx : 0;
  }, [simulatedDay]);

  const segmentItemWidth =
    segmentedWidth > 6 ? (segmentedWidth - 6) / QUICK_SIM_STAGES.length : 0;
  const segmentTranslateX = useSharedValue(0);

  useEffect(() => {
    if (segmentItemWidth > 0) {
      segmentTranslateX.set(
        withSpring(selectedSimIndex * segmentItemWidth, {
          damping: 20,
          stiffness: 240,
        })
      );
    }
  }, [selectedSimIndex, segmentItemWidth, segmentTranslateX]);

  const segmentIndicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: segmentTranslateX.value }],
  }));

  const handleSegmentLayout = (e: LayoutChangeEvent) => {
    setSegmentedWidth(e.nativeEvent.layout.width);
  };

  const estado = useMemo(() => {
    if (simulatedDay === null) return calcularEstadoFenologico(plantingDate);
    const refMs =
      parsePlantingDateMs(plantingDate) + simulatedDay * DAY_MS + DAY_MS / 2;
    return calcularEstadoFenologico(plantingDate, refMs);
  }, [plantingDate, simulatedDay]);

  // Seguimiento de la etapa activa y la etapa saliente para que la planta anterior permanezca visible detrás
  // (zIndex: 1) mientras la nueva etapa se despliega desde el horizonte de tierra (zIndex: 2) durante 500ms.
  const [stageTransition, setStageTransition] = useState<{
    active: EtapaFenologicaKey;
    prev: EtapaFenologicaKey | null;
  }>(() => ({
    active: estado.etapa.key,
    prev: null,
  }));

  if (stageTransition.active !== estado.etapa.key) {
    setStageTransition({
      active: estado.etapa.key,
      prev: stageTransition.active,
    });
  }

  const currentMonth = Math.min(
    10,
    Math.max(1, Math.ceil((estado.diasTranscurridos || 1) / 30))
  );

  const progressRatio = Math.min(1, Math.max(0, estado.porcentajeCiclo / 100));
  const targetDashoffset = CYCLE_CIRCUMFERENCE * (1 - progressRatio);

  const liveTemperatura =
    latestReading && typeof latestReading.temperatura === 'number'
      ? latestReading.temperatura
      : null;
  const rawTemp = liveTemperatura ?? 28.0;
  const tempNorm = Math.min(1, Math.max(0.18, (rawTemp - 15) / 20));

  // Shared values para las 4 mini-tarjetas animadas y para el revelado vertical limpio de la planta
  const strokeDashoffsetSv = useSharedValue(targetDashoffset);
  const cyclePercentSv = useSharedValue(progressRatio);
  const miniWaveX = useSharedValue(-WAVE_WIDTH);
  const tempFillSv = useSharedValue(tempNorm);

  // Revelado vertical puro de la máscara (500ms) + desvanecimiento limpio de la etapa previa al finalizar
  const clipRevealSv = useSharedValue(1);
  const prevPlantOpacitySv = useSharedValue(0);

  useEffect(() => {
    miniWaveX.set(-WAVE_WIDTH);
    miniWaveX.set(
      withRepeat(
        withTiming(0, {
          duration: 2600,
          easing: Easing.linear,
        }),
        -1,
        false
      )
    );
  }, [miniWaveX]);

  useEffect(() => {
    clipRevealSv.set(0);
    clipRevealSv.set(
      withTiming(1, {
        duration: 500,
        easing: Easing.out(Easing.cubic),
      })
    );

    prevPlantOpacitySv.set(1);
    prevPlantOpacitySv.set(
      withTiming(0, {
        duration: 500,
        easing: Easing.in(Easing.cubic),
      })
    );
  }, [estado.etapa.key, clipRevealSv, prevPlantOpacitySv]);

  useEffect(() => {
    strokeDashoffsetSv.set(
      withTiming(targetDashoffset, {
        duration: 650,
        easing: Easing.out(Easing.cubic),
      })
    );
    cyclePercentSv.set(
      withTiming(progressRatio, {
        duration: 650,
        easing: Easing.out(Easing.cubic),
      })
    );
  }, [targetDashoffset, progressRatio, strokeDashoffsetSv, cyclePercentSv]);

  useEffect(() => {
    tempFillSv.set(
      withTiming(tempNorm, {
        duration: 550,
        easing: Easing.out(Easing.cubic),
      })
    );
  }, [tempNorm, tempFillSv]);

  // Margen inferior para la barra sólida con muesca curva deslizante (insets.bottom + 78)
  const tabBarClearance = insets.bottom + 78;
  const unifiedSceneBottom = Math.max(60, Math.max(insets.bottom, 12) + 58);
  const unifiedSceneHeight = Math.min(
    screenHeight - insets.top - 52,
    Math.round(screenWidth * 1.34)
  );
  // Altura fija de la franja de tierra (~30.5% inferior) y de la zona aérea superior (~69.5%)
  const soilBandHeight = Math.round(unifiedSceneHeight * SOIL_HORIZON_RATIO);
  const upperPlantZoneHeight = unifiedSceneHeight - soilBandHeight;
  const soilHorizonBottomFromScreen = unifiedSceneBottom + soilBandHeight;

  // Máscara que se expande verticalmente de abajo hacia arriba desde la línea de tierra hacia el cielo (500ms)
  const plantRevealMaskStyle = useAnimatedStyle(() => ({
    height: Math.max(1, clipRevealSv.value * upperPlantZoneHeight),
  }));

  // Opacidad de la etapa anterior detrás (zIndex: 1) mientras la nueva etapa (zIndex: 2) brota desde el suelo
  const prevPlantUnderlayStyle = useAnimatedStyle(() => ({
    opacity: prevPlantOpacitySv.value,
  }));

  // 1. Props animados del anillo circular SVG (Tarjeta Ciclo)
  const cycleCircleAnimatedProps = useAnimatedProps(() => ({
    strokeDashoffset: strokeDashoffsetSv.value,
  }));

  // 2. Estilo animado de la ola sinusoidal continua (Tarjeta Humedad Ideal)
  const miniWaveAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: miniWaveX.value }],
  }));

  // 3. Estilo animado del mercurio vertical (Tarjeta Temp. Lote)
  const thermometerFillStyle = useAnimatedStyle(() => ({
    height: `${Math.round(tempFillSv.value * 100)}%`,
  }));

  // 4. Estilo animado de la barra de progreso horizontal (Tarjeta Cosecha)
  const harvestBarStyle = useAnimatedStyle(() => ({
    width: `${Math.max(6, Math.round(cyclePercentSv.value * 100))}%`,
  }));

  // Colores opacos 100% sólidos en tanto modo claro como modo oscuro para que nunca se transparente ninguna sombra detrás
  const cardGradients = useMemo(
    () => ({
      ciclo: isDark
        ? (['#162A24', '#161B22'] as const)
        : (['#F0FDF4', '#FFFFFF'] as const),
      humedad: isDark
        ? (['#152634', '#161B22'] as const)
        : (['#F0F9FF', '#FFFFFF'] as const),
      temp: isDark
        ? (['#2A2116', '#161B22'] as const)
        : (['#FFFBEB', '#FFFFFF'] as const),
      cosecha: isDark
        ? (['#281F16', '#161B22'] as const)
        : (['#FEF7EC', '#FFFFFF'] as const),
    }),
    [isDark]
  );

  const tempColor =
    rawTemp > 28
      ? Palette.red500
      : rawTemp > 26
        ? Palette.amber500
        : Palette.green500;

  const tempDisplay = `${rawTemp.toFixed(1)} °C`;
  const tempSubtitle = rawTemp > 26 ? 'Alerta > 26 °C' : 'Rango óptimo';

  const shortHarvestDate = useMemo(() => {
    const projectedMs = mountNowMs + estado.diasRestantes * DAY_MS;
    return new Date(projectedMs).toLocaleDateString('es-ES', {
      day: 'numeric',
      month: 'short',
    });
  }, [mountNowMs, estado.diasRestantes]);

  return (
    <View style={styles.screen}>
      {/* 1. PAISAJE LLANERO DINÁMICO (Cambia de atmósfera según la temperatura real del ESP32) */}
      <DynamicLlanoBackdrop
        temperatura={liveTemperatura}
        isDark={isDark}
        soilHorizonBottom={soilHorizonBottomFromScreen}
        badgeTopOffset={insets.top + 88}
      />

      {/* Base inferior de suelo oscuro detrás del FloatingTabBar para continuidad total */}
      <View
        style={[
          styles.bottomSoilExtension,
          { height: tabBarClearance + 24 },
        ]}
      />

      {/* 2. ESCENA UNIFICADA: 4 imágenes precargadas en memoria + Base de tierra fija + Revelado vertical desde el suelo */}
      <View
        pointerEvents="none"
        style={[
          styles.unifiedSceneContainer,
          {
            bottom: unifiedSceneBottom,
            height: unifiedSceneHeight,
          },
        ]}>
        {/* A. BASE DE TIERRA FIJA (~30.5% inferior): Sólida y estable */}
        <View
          style={[
            styles.soilFixedMask,
            { height: soilBandHeight },
          ]}>
          {ALL_STAGE_KEYS.map((stageKey) => {
            const isCurrent = estado.etapa.key === stageKey;
            return (
              <View
                key={`soil-${stageKey}`}
                style={[
                  styles.stageBottomAlignedLayer,
                  {
                    height: unifiedSceneHeight,
                    opacity: isCurrent ? 1 : 0,
                  },
                ]}>
                <Image
                  source={UNIFIED_STAGE_IMAGES[stageKey]}
                  contentFit="cover"
                  contentPosition="bottom center"
                  style={styles.unifiedImage}
                />
              </View>
            );
          })}
        </View>

        {/* B. CAPA ANTERIOR DETRÁS (zIndex: 1): Permanece visible mientras la nueva etapa sube, evitando que la planta desaparezca */}
        <Animated.View
          style={[
            styles.prevPlantUnderlayMask,
            {
              bottom: soilBandHeight,
              height: upperPlantZoneHeight,
            },
            prevPlantUnderlayStyle,
          ]}>
          <View
            style={[
              styles.upperPlantCanvas,
              {
                height: unifiedSceneHeight,
                bottom: -soilBandHeight,
              },
            ]}>
            {ALL_STAGE_KEYS.map((stageKey) => {
              const isPrev =
                stageTransition.prev === stageKey &&
                stageTransition.prev !== estado.etapa.key;
              return (
                <View
                  key={`prev-plant-${stageKey}`}
                  style={[
                    StyleSheet.absoluteFill,
                    { opacity: isPrev ? 1 : 0 },
                  ]}>
                  <Image
                    source={UNIFIED_STAGE_IMAGES[stageKey]}
                    contentFit="cover"
                    contentPosition="bottom center"
                    style={styles.unifiedImage}
                  />
                </View>
              );
            })}
          </View>
        </Animated.View>

        {/* C. NUEVA ETAPA DESPLEGÁNDOSE DESDE EL HORIZONTE DE TIERRA HACIA ARRIBA (zIndex: 2, 500ms) */}
        <Animated.View
          style={[
            styles.plantRevealClipMask,
            { bottom: soilBandHeight },
            plantRevealMaskStyle,
          ]}>
          <View
            style={[
              styles.upperPlantCanvas,
              {
                height: unifiedSceneHeight,
                bottom: -soilBandHeight,
              },
            ]}>
            {ALL_STAGE_KEYS.map((stageKey) => {
              const isCurrent = estado.etapa.key === stageKey;
              return (
                <View
                  key={`plant-${stageKey}`}
                  style={[
                    StyleSheet.absoluteFill,
                    { opacity: isCurrent ? 1 : 0 },
                  ]}>
                  <Image
                    source={UNIFIED_STAGE_IMAGES[stageKey]}
                    contentFit="cover"
                    contentPosition="bottom center"
                    style={styles.unifiedImage}
                  />
                </View>
              );
            })}
          </View>
        </Animated.View>
      </View>

      {/* 3. CONTENIDO EDITORIAL FRONTAL (Cabecera + Columna izquierda de 4 tarjetas Frosted Glass) */}
      <View
        style={[
          styles.foreground,
          {
            paddingTop: insets.top + Spacing.two,
            paddingBottom: tabBarClearance + 8,
          },
        ]}>
        {/* Cabecera Superior */}
        <View style={styles.topSection}>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <ThemedText
                style={[styles.title, { color: theme.text }]}
                numberOfLines={1}>
                Plátano Hartón
              </ThemedText>

              <View style={styles.subtitleWrap}>
                <View
                  style={[
                    styles.stageDot,
                    { backgroundColor: estado.etapa.color },
                  ]}
                />
                <ThemedText
                  style={[styles.subtitle, { color: theme.textSecondary }]}>
                  Día {Math.min(estado.diasTranscurridos, estado.diasTotales)} de{' '}
                  {estado.diasTotales} • {STAGE_SHORT_LABEL[estado.etapa.key]}
                </ThemedText>
              </View>
            </View>

            <Pressable
              onPress={() => {
                triggerHaptic('light');
                setModalVisible(true);
              }}
              accessibilityLabel="Configurar fecha de siembra"
              style={({ pressed }) => [
                styles.siembraButton,
                {
                  backgroundColor: isDark
                    ? 'rgba(20, 26, 35, 0.82)'
                    : '#FFFFFF',
                  borderColor: isDark
                    ? 'rgba(255, 255, 255, 0.14)'
                    : theme.border,
                  opacity: pressed ? 0.78 : 1,
                },
              ]}>
              <Ionicons name="calendar-outline" size={15} color={theme.tint} />
              <ThemedText
                style={[styles.siembraButtonText, { color: theme.text }]}
                numberOfLines={1}>
                Siembra
              </ThemedText>
            </Pressable>
          </View>

          {/* Control Segmentado estilo iOS (UISegmentedControl con píldora activa deslizante withSpring) */}
          <View
            onLayout={handleSegmentLayout}
            style={[
              styles.segmentedControl,
              {
                backgroundColor: isDark
                  ? 'rgba(20, 26, 35, 0.78)'
                  : 'rgba(15, 23, 42, 0.08)',
                borderColor: isDark
                  ? 'rgba(255, 255, 255, 0.14)'
                  : 'rgba(15, 23, 42, 0.10)',
              },
            ]}>
            {segmentItemWidth > 0 && (
              <Animated.View
                style={[
                  styles.segmentActiveThumb,
                  {
                    width: segmentItemWidth,
                    backgroundColor: isDark
                      ? 'rgba(52, 211, 153, 0.22)'
                      : '#FFFFFF',
                    borderColor: isDark
                      ? 'rgba(52, 211, 153, 0.42)'
                      : 'rgba(15, 23, 42, 0.12)',
                  },
                  segmentIndicatorStyle,
                ]}
              />
            )}

            {QUICK_SIM_STAGES.map((item) => {
              const active = simulatedDay === item.day;
              return (
                <Pressable
                  key={item.label}
                  onPress={() => {
                    if (isHapticsEnabled()) {
                      Haptics.selectionAsync().catch(() => {});
                    }
                    setSimulatedDay(item.day);
                  }}
                  style={styles.segmentButton}>
                  <ThemedText
                    style={[
                      styles.segmentText,
                      {
                        color: active
                          ? isDark
                            ? Palette.green400
                            : Palette.green700
                          : theme.textSecondary,
                        fontFamily: active
                          ? Fonts.sansBold
                          : Fonts.sansSemiBold,
                      },
                    ]}>
                    {item.label}
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Columna izquierda de 4 tarjetas con GradientCard */}
        <View style={styles.mainStageArea}>
          <View style={styles.leftColumn}>
            {/* TARJETA 1: CICLO */}
            <Pressable
              onPress={() => {
                triggerHaptic('light');
                setModalVisible(true);
              }}>
              <GradientCard
                gradient={cardGradients.ciclo}
                padding={12}
                style={styles.widgetCard}>
                <View style={styles.widgetHeaderRow}>
                  <ThemedText
                    style={[
                      styles.widgetLabel,
                      { color: isDark ? Palette.green400 : Palette.green700 },
                    ]}>
                    Ciclo
                  </ThemedText>
                  <Ionicons
                    name="sync-outline"
                    size={13}
                    color={isDark ? Palette.green400 : Palette.green600}
                  />
                </View>

                <View style={styles.cycleBodyRow}>
                  <View style={styles.cycleRingBox}>
                    <Svg
                      width={CYCLE_RING_SIZE}
                      height={CYCLE_RING_SIZE}
                      viewBox={`0 0 ${CYCLE_RING_SIZE} ${CYCLE_RING_SIZE}`}>
                      <Circle
                        cx={CYCLE_RING_SIZE / 2}
                        cy={CYCLE_RING_SIZE / 2}
                        r={CYCLE_RADIUS}
                        stroke={
                          isDark
                            ? 'rgba(52, 211, 153, 0.22)'
                            : 'rgba(16, 185, 129, 0.22)'
                        }
                        strokeWidth={CYCLE_STROKE}
                        fill="none"
                      />
                      <AnimatedCircle
                        cx={CYCLE_RING_SIZE / 2}
                        cy={CYCLE_RING_SIZE / 2}
                        r={CYCLE_RADIUS}
                        originX={CYCLE_RING_SIZE / 2}
                        originY={CYCLE_RING_SIZE / 2}
                        rotation={-90}
                        stroke={isDark ? Palette.green400 : Palette.green600}
                        strokeWidth={CYCLE_STROKE}
                        strokeDasharray={CYCLE_CIRCUMFERENCE}
                        animatedProps={cycleCircleAnimatedProps}
                        strokeLinecap="round"
                        fill="none"
                      />
                    </Svg>
                  </View>

                  <View style={styles.cycleTextCol}>
                    <ThemedText
                      style={[styles.widgetValue, { color: theme.text }]}>
                      {Math.round(estado.porcentajeCiclo)}%
                    </ThemedText>
                    <ThemedText
                      style={[
                        styles.widgetSub,
                        { color: theme.textSecondary },
                      ]}>
                      Mes {currentMonth} de 10
                    </ThemedText>
                  </View>
                </View>
              </GradientCard>
            </Pressable>

            {/* TARJETA 2: HUMEDAD IDEAL */}
            <GradientCard
              gradient={cardGradients.humedad}
              padding={12}
              style={styles.widgetCard}>
              <View pointerEvents="none" style={styles.miniWaveClip}>
                <Animated.View
                  style={[styles.miniWaveStrip, miniWaveAnimatedStyle]}>
                  <Svg
                    width={MINI_WAVE_TOTAL_WIDTH}
                    height={MINI_WAVE_HEIGHT}
                    viewBox={`0 0 ${MINI_WAVE_TOTAL_WIDTH} ${MINI_WAVE_HEIGHT}`}>
                    <Path
                      d={MINI_WAVE_BACK_PATH}
                      fill={
                        isDark
                          ? 'rgba(56, 189, 248, 0.16)'
                          : 'rgba(14, 165, 233, 0.14)'
                      }
                    />
                    <Path
                      d={MINI_WAVE_PATH}
                      fill={
                        isDark
                          ? 'rgba(14, 165, 233, 0.26)'
                          : 'rgba(14, 165, 233, 0.22)'
                      }
                    />
                  </Svg>
                </Animated.View>
              </View>

              <View style={styles.widgetHeaderRow}>
                <ThemedText
                  style={[
                    styles.widgetLabel,
                    { color: isDark ? Palette.sky400 : Palette.sky800 },
                  ]}>
                  Humedad Ideal
                </ThemedText>
                <Ionicons
                  name="water"
                  size={13}
                  color={isDark ? Palette.sky400 : Palette.sky500}
                />
              </View>

              <ThemedText style={[styles.widgetValue, { color: theme.text }]}>
                {estado.humedadMin}–{estado.humedadMax}%
              </ThemedText>
              <ThemedText
                style={[styles.widgetSub, { color: theme.textSecondary }]}>
                Óptimo actual
              </ThemedText>
            </GradientCard>

            {/* TARJETA 3: TEMP. LOTE */}
            <GradientCard
              gradient={cardGradients.temp}
              padding={12}
              style={styles.widgetCard}>
              <View style={styles.tempRow}>
                <View style={styles.miniThermoContainer}>
                  <View
                    style={[
                      styles.miniThermoTube,
                      {
                        backgroundColor: isDark
                          ? 'rgba(255,255,255,0.12)'
                          : 'rgba(15,23,42,0.09)',
                      },
                    ]}>
                    <Animated.View
                      style={[
                        styles.miniThermoFill,
                        { backgroundColor: tempColor },
                        thermometerFillStyle,
                      ]}
                    />
                  </View>
                  <View
                    style={[
                      styles.miniThermoBulb,
                      { backgroundColor: tempColor },
                    ]}
                  />
                </View>

                <View style={styles.tempContentCol}>
                  <ThemedText
                    style={[
                      styles.widgetLabel,
                      { color: isDark ? Palette.amber400 : Palette.amber800 },
                    ]}>
                    Temp. Lote
                  </ThemedText>
                  <ThemedText
                    style={[styles.widgetValue, { color: theme.text }]}>
                    {tempDisplay}
                  </ThemedText>
                  <ThemedText
                    style={[styles.widgetSub, { color: theme.textSecondary }]}>
                    {tempSubtitle}
                  </ThemedText>
                </View>
              </View>
            </GradientCard>

            {/* TARJETA 4: COSECHA */}
            <Pressable
              onPress={() => {
                triggerHaptic('light');
                setModalVisible(true);
              }}>
              <GradientCard
                gradient={cardGradients.cosecha}
                padding={12}
                style={styles.widgetCard}>
                <View style={styles.widgetHeaderRow}>
                  <ThemedText
                    style={[
                      styles.widgetLabel,
                      { color: isDark ? '#FBBF24' : '#B45309' },
                    ]}>
                    Cosecha
                  </ThemedText>
                  <Ionicons
                    name="basket-outline"
                    size={13}
                    color={isDark ? '#FBBF24' : '#B45309'}
                  />
                </View>

                <ThemedText style={[styles.widgetValue, { color: theme.text }]}>
                  {estado.esCosechaLista ? 'Lista' : `${estado.diasRestantes} d`}
                </ThemedText>

                <View
                  style={[
                    styles.harvestProgressTrack,
                    {
                      backgroundColor: isDark
                        ? 'rgba(255,255,255,0.12)'
                        : 'rgba(180, 83, 9, 0.14)',
                    },
                  ]}>
                  <Animated.View
                    style={[
                      styles.harvestProgressFill,
                      {
                        backgroundColor: estado.esCosechaLista
                          ? Palette.green500
                          : Palette.amber500,
                      },
                      harvestBarStyle,
                    ]}
                  />
                </View>

                <ThemedText
                  style={[styles.widgetSub, { color: theme.textSecondary }]}>
                  {estado.esCosechaLista
                    ? '100% maduro'
                    : `Est. ${shortHarvestDate}`}
                </ThemedText>
              </GradientCard>
            </Pressable>
          </View>
        </View>
      </View>

      {/* Modal para Fecha de Siembra y Simulación de Etapas */}
      <PlantingDateModal
        visible={modalVisible}
        plantingDate={plantingDate}
        simulatedDay={simulatedDay}
        onClose={() => setModalVisible(false)}
        onSaveDate={(iso) => {
          setPlantingDate(iso);
          setSimulatedDay(null);
          setModalVisible(false);
        }}
        onSelectSimulation={(day) => setSimulatedDay(day)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    overflow: 'hidden',
  },
  bottomSoilExtension: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#120C07',
    zIndex: 1,
  },
  unifiedSceneContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 2,
  },
  soilFixedMask: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
  },
  stageBottomAlignedLayer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  prevPlantUnderlayMask: {
    position: 'absolute',
    left: 0,
    right: 0,
    overflow: 'hidden',
    zIndex: 1,
  },
  plantRevealClipMask: {
    position: 'absolute',
    left: 0,
    right: 0,
    overflow: 'hidden',
    zIndex: 2,
  },
  upperPlantCanvas: {
    position: 'absolute',
    left: 0,
    right: 0,
  },
  unifiedImage: {
    width: '100%',
    height: '100%',
  },
  foreground: {
    flex: 1,
    paddingHorizontal: Spacing.four,
    zIndex: 10,
  },
  topSection: {
    zIndex: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  headerLeft: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontSize: 28,
    lineHeight: 34,
    fontFamily: Fonts.sansExtraBold,
    letterSpacing: -0.6,
  },
  subtitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 3,
  },
  stageDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 17,
    fontFamily: Fonts.sansSemiBold,
    fontVariant: ['tabular-nums'],
  },
  siembraButton: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: Radius.full,
    borderWidth: 1,
    marginTop: 2,
  },
  siembraButtonText: {
    fontSize: 12.5,
    lineHeight: 16,
    fontFamily: Fonts.sansBold,
  },
  segmentedControl: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    width: 248,
    height: 34,
    padding: 3,
    borderRadius: 12,
    borderCurve: 'continuous',
    borderWidth: 1,
    marginTop: Spacing.two,
    overflow: 'hidden',
  },
  segmentActiveThumb: {
    position: 'absolute',
    top: 3,
    bottom: 3,
    left: 3,
    borderRadius: 9,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
  segmentButton: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  segmentText: {
    fontSize: 11.5,
    lineHeight: 15,
  },
  mainStageArea: {
    flex: 1,
    marginTop: Spacing.three,
    justifyContent: 'flex-start',
    zIndex: 10,
  },
  leftColumn: {
    width: 156,
    gap: 10,
  },
  widgetCard: {
    borderRadius: Radius.lg,
  },
  widgetHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  widgetLabel: {
    fontSize: 11,
    lineHeight: 14,
    fontFamily: Fonts.sansBold,
    letterSpacing: 0.2,
  },
  widgetValue: {
    fontSize: 22,
    lineHeight: 26,
    fontFamily: Fonts.sansExtraBold,
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
  },
  widgetSub: {
    fontSize: 11,
    lineHeight: 14,
    fontFamily: Fonts.sansSemiBold,
    marginTop: 2,
  },
  cycleBodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    marginTop: 2,
  },
  cycleRingBox: {
    width: CYCLE_RING_SIZE,
    height: CYCLE_RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cycleTextCol: {
    flex: 1,
  },
  miniWaveClip: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '44%',
    overflow: 'hidden',
  },
  miniWaveStrip: {
    width: MINI_WAVE_TOTAL_WIDTH,
    height: MINI_WAVE_HEIGHT,
  },
  tempRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  miniThermoContainer: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    width: 14,
    height: 48,
  },
  miniThermoTube: {
    width: 7,
    height: 38,
    borderRadius: 4,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  miniThermoFill: {
    width: '100%',
    borderRadius: 4,
  },
  miniThermoBulb: {
    width: 13,
    height: 13,
    borderRadius: 6.5,
    marginTop: -3,
  },
  tempContentCol: {
    flex: 1,
  },
  harvestProgressTrack: {
    height: 5,
    borderRadius: 3,
    overflow: 'hidden',
    marginTop: 6,
    marginBottom: 4,
  },
  harvestProgressFill: {
    height: '100%',
    borderRadius: 3,
  },
});
