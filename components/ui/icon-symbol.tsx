import { SymbolView, type SymbolViewProps, type SymbolWeight } from 'expo-symbols';
import type { StyleProp, ViewStyle } from 'react-native';

// An SF Symbol. The app runs on iPhone and iPad only, so there is no
// fallback icon set for other platforms.
//
// Every icon in the app sits next to the words it illustrates, so it is hidden
// from VoiceOver. That is not enough inside a button or a link: iOS builds
// their spoken name from everything inside, the name of the symbol included
// ("questionmark.circle"), so they must carry their own `accessibilityLabel`.
export function IconSymbol({
  name,
  size = 24,
  color,
  style,
  weight = 'regular',
}: {
  name: SymbolViewProps['name'];
  size?: number;
  color: string;
  style?: StyleProp<ViewStyle>;
  weight?: SymbolWeight;
}) {
  return (
    <SymbolView
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      weight={weight}
      tintColor={color}
      resizeMode="scaleAspectFit"
      name={name}
      style={[{ width: size, height: size }, style]}
    />
  );
}
