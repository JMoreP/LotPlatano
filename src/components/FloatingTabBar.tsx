import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import type { Tabs } from 'expo-router';
import { type ComponentProps, useEffect, useState } from 'react';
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
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { useIsDark, useTheme } from '@/hooks/use-theme';
import { isHapticsEnabled } from '@/utils/haptics';

const AnimatedPath = Animated.createAnimatedComponent(Path);

type IoniconName = ComponentProps<typeof Ionicons>['name'];

export interface TabMeta {
  name: string;
  title: string;
  activeIcon: IoniconName;
  inactiveIcon: IoniconName;
}

export const TAB_CONFIG: TabMeta[] = [
  { name: 'index', title: 'Inicio', activeIcon: 'home', inactiveIcon: 'home-outline' },
  { name: 'cultivo', title: 'Cultivo', activeIcon: 'leaf', inactiveIcon: 'leaf-outline' },
  { name: 'diagnostico', title: 'Diagnóstico', activeIcon: 'scan', inactiveIcon: 'scan-outline' },
  {
    name: 'bitacora',
    title: 'Bitácora',
    activeIcon: 'journal',
    inactiveIcon: 'journal-outline',
  },
  {
    name: 'historial',
    title: 'Historial',
    activeIcon: 'stats-chart',
    inactiveIcon: 'stats-chart-outline',
  },
];

export type FloatingTabBarProps = Parameters<
  NonNullable<ComponentProps<typeof Tabs>['tabBar']>
>[0];

// Dimensiones de la barra sólida y de la muesca cóncava SVG
const BAR_CONTENT_HEIGHT = 60;
const OVERHANG_TOP = 24;
const ACTIVE_BUTTON_SIZE = 50;
const NOTCH_HALF_WIDTH = 38; // ~76px de ancho total
const NOTCH_DEPTH = 22; // ~22px de profundidad
const SVG_TOP_OFFSET = 1; // 1px para que el borde superior de 1px no se recorte

export function FloatingTabBar({
  state,
  emitter,
  navigateToTab,
}: FloatingTabBarProps) {
  const theme = useTheme();
  const isDark = useIsDark();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();

  const [barWidth, setBarWidth] = useState(windowWidth);

  const bottomPad = Math.max(insets.bottom, 12);
  const svgHeight = BAR_CONTENT_HEIGHT + bottomPad + SVG_TOP_OFFSET;
  const totalWrapperHeight = OVERHANG_TOP + BAR_CONTENT_HEIGHT + bottomPad;

  const tabCount = state.routes.length || 1;
  const tabWidth = barWidth / tabCount;
  const targetCenterX = (state.index + 0.5) * tabWidth;

  const activeCenterX = useSharedValue(targetCenterX);
  const buttonTranslateY = useSharedValue(-14);
  const buttonScale = useSharedValue(1);

  useEffect(() => {
    if (barWidth <= 0) return;

    activeCenterX.set(
      withSpring(targetCenterX, {
        damping: 18,
        stiffness: 180,
        mass: 0.8,
      })
    );

    // Micro-animación vertical de inmersión (+10px) y rebote hacia arriba (-14px)
    buttonTranslateY.set(
      withSequence(
        withTiming(10, { duration: 110, easing: Easing.out(Easing.quad) }),
        withSpring(-14, { damping: 14, stiffness: 200 })
      )
    );

    buttonScale.set(
      withSequence(
        withTiming(0.86, { duration: 110, easing: Easing.out(Easing.quad) }),
        withSpring(1, { damping: 14, stiffness: 200 })
      )
    );
  }, [
    state.index,
    barWidth,
    targetCenterX,
    activeCenterX,
    buttonTranslateY,
    buttonScale,
  ]);

  const handleLayout = (event: LayoutChangeEvent) => {
    const measured = event.nativeEvent.layout.width;
    if (measured > 0 && measured !== barWidth) {
      setBarWidth(measured);
    }
  };

  // Path de relleno sólido de la barra con muesca cóncava Bézier cúbica simétrica
  const fillAnimatedProps = useAnimatedProps(() => {
    const cx = activeCenterX.value;
    const x0 = cx - NOTCH_HALF_WIDTH;
    const x3 = cx + NOTCH_HALF_WIDTH;
    const y0 = SVG_TOP_OFFSET;
    const yTrough = SVG_TOP_OFFSET + NOTCH_DEPTH;

    const d = [
      `M 0 ${y0}`,
      `L ${x0} ${y0}`,
      `C ${cx - 20} ${y0}, ${cx - 18} ${yTrough}, ${cx} ${yTrough}`,
      `C ${cx + 18} ${yTrough}, ${cx + 20} ${y0}, ${x3} ${y0}`,
      `L ${barWidth} ${y0}`,
      `L ${barWidth} ${svgHeight}`,
      `L 0 ${svgHeight}`,
      'Z',
    ].join(' ');

    return { d };
  });

  // Path del borde superior de 1px siguiendo la curvatura de la muesca
  const borderAnimatedProps = useAnimatedProps(() => {
    const cx = activeCenterX.value;
    const x0 = cx - NOTCH_HALF_WIDTH;
    const x3 = cx + NOTCH_HALF_WIDTH;
    const y0 = SVG_TOP_OFFSET;
    const yTrough = SVG_TOP_OFFSET + NOTCH_DEPTH;

    const d = [
      `M 0 ${y0}`,
      `L ${x0} ${y0}`,
      `C ${cx - 20} ${y0}, ${cx - 18} ${yTrough}, ${cx} ${yTrough}`,
      `C ${cx + 18} ${yTrough}, ${cx + 20} ${y0}, ${x3} ${y0}`,
      `L ${barWidth} ${y0}`,
    ].join(' ');

    return { d };
  });

  const floatingButtonStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: activeCenterX.value - ACTIVE_BUTTON_SIZE / 2 },
      { translateY: buttonTranslateY.value },
      { scale: buttonScale.value },
    ],
  }));

  const activeRoute = state.routes[state.index];
  const activeMeta =
    TAB_CONFIG.find((item) => item.name === activeRoute?.name) ?? TAB_CONFIG[0];

  const barBackground = isDark ? '#161920' : '#FFFFFF';
  const activeButtonBg = isDark ? '#222631' : '#FFFFFF';
  const inactiveColor = isDark ? '#9CA3AF' : '#6B7280';
  const emeraldColor = '#10B981';

  return (
    <View
      pointerEvents="box-none"
      onLayout={handleLayout}
      style={[styles.wrapper, { height: totalWrapperHeight }]}>
      {/* Sombra difusa muy suave hacia arriba */}
      <LinearGradient
        pointerEvents="none"
        colors={[
          'transparent',
          isDark ? 'rgba(0, 0, 0, 0.22)' : 'rgba(15, 23, 42, 0.045)',
        ]}
        style={[styles.upwardShadow, { top: OVERHANG_TOP - 10 }]}
      />

      {/* Fondo sólido SVG ancho completo con muesca cóncava deslizante */}
      <Svg
        pointerEvents="none"
        width={barWidth}
        height={svgHeight}
        style={[styles.svgBackground, { top: OVERHANG_TOP - SVG_TOP_OFFSET }]}>
        <AnimatedPath animatedProps={fillAnimatedProps} fill={barBackground} />
        <AnimatedPath
          animatedProps={borderAnimatedProps}
          stroke={theme.borderSubtle}
          strokeWidth={1}
          fill="none"
        />
      </Svg>

      {/* Botón circular flotante activo con anillo de 2px en verde esmeralda */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.floatingActiveButton,
          {
            top: OVERHANG_TOP,
            backgroundColor: activeButtonBg,
            borderColor: emeraldColor,
          },
          floatingButtonStyle,
        ]}>
        <Ionicons name={activeMeta.activeIcon} size={23} color={emeraldColor} />
      </Animated.View>

      {/* Fila interactiva de las 4 pestañas */}
      <View
        style={[
          styles.tabRow,
          {
            top: OVERHANG_TOP,
            height: BAR_CONTENT_HEIGHT,
          },
        ]}>
        {state.routes.map((route, index) => {
          const isFocused = state.index === index;
          const meta =
            TAB_CONFIG.find((item) => item.name === route.name) ?? TAB_CONFIG[0];

          const onPress = () => {
            if (isHapticsEnabled()) {
              Haptics.selectionAsync().catch(() => {});
            }
            const event = emitter.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigateToTab(route.key);
            }
          };

          return (
            <Pressable
              key={route.key}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={meta.title}
              onPress={onPress}
              style={styles.tabButton}>
              <Ionicons
                name={meta.inactiveIcon}
                size={23}
                color={inactiveColor}
                style={{ opacity: isFocused ? 0 : 1 }}
              />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  upwardShadow: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 10,
  },
  svgBackground: {
    position: 'absolute',
    left: 0,
    right: 0,
  },
  floatingActiveButton: {
    position: 'absolute',
    left: 0,
    width: ACTIVE_BUTTON_SIZE,
    height: ACTIVE_BUTTON_SIZE,
    borderRadius: ACTIVE_BUTTON_SIZE / 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 5,
    zIndex: 10,
  },
  tabRow: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    zIndex: 15,
  },
  tabButton: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
