import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View, type ViewProps } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useIsDark, useTheme } from '@/hooks/use-theme';

interface GradientCardProps extends ViewProps {
  gradient?: readonly [string, string];
  padding?: number;
}

export function GradientCard({
  children,
  style,
  gradient,
  padding = Spacing.four,
  ...rest
}: GradientCardProps) {
  const theme = useTheme();
  const isDark = useIsDark();
  const colors =
    gradient ??
    (isDark
      ? (['#1B2028', '#151920'] as const)
      : (['#FFFFFF', '#FFFFFF'] as const));

  return (
    <View style={[styles.wrapper, theme.cardShadow, style]} {...rest}>
      <LinearGradient
        colors={colors as unknown as [string, string]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[
          styles.card,
          {
            padding,
            borderColor: isDark ? theme.borderSubtle : theme.border,
            borderWidth: 1,
          },
        ]}>
        {children}
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderRadius: Radius['2xl'],
    borderCurve: 'continuous',
  },
  card: {
    borderRadius: Radius['2xl'],
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
});
