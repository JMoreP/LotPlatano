import { useEffect, useState } from 'react';
import { LayoutChangeEvent, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Fonts, Radius, Spacing } from '@/constants/theme';
import type { TimeRange } from '@/hooks/useReadingsRange';
import { useTheme } from '@/hooks/use-theme';

interface RangeOption {
  value: TimeRange;
  label: string;
}

const RANGE_OPTIONS: RangeOption[] = [
  { value: 'hoy', label: 'Hoy' },
  { value: 'semana', label: 'Semana' },
  { value: 'mes', label: 'Mes' },
];

interface RangeSelectorProps {
  selectedRange: TimeRange;
  onSelectRange: (range: TimeRange) => void;
}

/**
 * Selector segmentado con indicador animado deslizante (`withSpring`).
 */
export function RangeSelector({ selectedRange, onSelectRange }: RangeSelectorProps) {
  const theme = useTheme();
  const [containerWidth, setContainerWidth] = useState(0);

  const selectedIndex = Math.max(
    0,
    RANGE_OPTIONS.findIndex((option) => option.value === selectedRange)
  );
  const innerWidth = Math.max(0, containerWidth - Spacing.one * 2);
  const tabWidth = innerWidth / RANGE_OPTIONS.length;

  const translateX = useSharedValue(0);

  useEffect(() => {
    if (tabWidth > 0) {
      translateX.value = withSpring(selectedIndex * tabWidth, {
        damping: 18,
        stiffness: 180,
      });
    }
  }, [selectedIndex, tabWidth, translateX]);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const handleLayout = (event: LayoutChangeEvent) => {
    setContainerWidth(event.nativeEvent.layout.width);
  };

  return (
    <View
      onLayout={handleLayout}
      style={[
        styles.container,
        {
          backgroundColor: theme.backgroundElement,
          borderColor: theme.borderSubtle,
        },
      ]}>
      {tabWidth > 0 && (
        <Animated.View
          style={[
            styles.indicator,
            {
              width: tabWidth,
              backgroundColor: theme.tint,
            },
            indicatorStyle,
          ]}
        />
      )}

      <View style={styles.row}>
        {RANGE_OPTIONS.map((option) => {
          const isSelected = option.value === selectedRange;
          return (
            <Pressable
              key={option.value}
              onPress={() => onSelectRange(option.value)}
              style={styles.button}>
              <ThemedText
                style={[
                  styles.label,
                  { color: isSelected ? '#FFFFFF' : theme.textSecondary },
                ]}>
                {option.label}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.one,
    borderRadius: Radius.full,
    borderWidth: 1,
    position: 'relative',
  },
  indicator: {
    position: 'absolute',
    top: Spacing.one,
    bottom: Spacing.one,
    left: Spacing.one,
    borderRadius: Radius.full,
  },
  row: {
    flexDirection: 'row',
  },
  button: {
    flex: 1,
    paddingVertical: Spacing.two,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 14,
    lineHeight: 18,
  },
});
