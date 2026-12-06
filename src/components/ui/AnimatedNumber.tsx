import { useEffect } from 'react';
import { type StyleProp, StyleSheet, TextInput, type TextInputProps, type TextStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

const AnimatedTextInput = Animated.createAnimatedComponent(TextInput);

interface AnimatedNumberProps {
  value: number;
  decimals?: number;
  suffix?: string;
  style?: StyleProp<TextStyle>;
  duration?: number;
}

export function AnimatedNumber({
  value,
  decimals = 1,
  suffix = '',
  style,
  duration = 800,
}: AnimatedNumberProps) {
  const animatedValue = useSharedValue(0);

  useEffect(() => {
    animatedValue.value = withTiming(value, {
      duration,
      easing: Easing.out(Easing.cubic),
    });
  }, [value, duration, animatedValue]);

  const animatedProps = useAnimatedProps(() => {
    const text = `${animatedValue.value.toFixed(decimals)}${suffix}`;
    return { text } as Partial<TextInputProps>;
  });

  return (
    <AnimatedTextInput
      underlineColorAndroid="transparent"
      editable={false}
      defaultValue={`${value.toFixed(decimals)}${suffix}`}
      animatedProps={animatedProps}
      style={[styles.text, style]}
    />
  );
}

const styles = StyleSheet.create({
  text: {
    padding: 0,
    margin: 0,
    fontVariant: ['tabular-nums'],
  },
});
