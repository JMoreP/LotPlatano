import { View, type ViewProps } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

type BackgroundColorKey =
  | 'background'
  | 'backgroundElevated'
  | 'backgroundElement'
  | 'backgroundSelected';

export type ThemedViewProps = ViewProps & {
  type?: BackgroundColorKey;
};

export function ThemedView({ style, type, ...otherProps }: ThemedViewProps) {
  const theme = useTheme();

  return (
    <View style={[{ backgroundColor: theme[type ?? 'background'] }, style]} {...otherProps} />
  );
}
