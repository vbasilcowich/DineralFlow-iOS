import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { DOCK_MAX_FONT_SCALE, shellPalette } from '@/constants/shell';
import { useCopy } from '@/lib/copy';
import { useLanguage, type AppLanguage } from '@/lib/language';

const OPTIONS: AppLanguage[] = ['es', 'en'];

// Switches the language of the app and of the reading itself.
export function LanguageSwitcher() {
  const copy = useCopy();
  const { language, setLanguage } = useLanguage();

  return (
    <View style={styles.container}>
      {OPTIONS.map((option) => {
        const active = option === language;

        return (
          <Pressable
            key={option}
            accessibilityRole="button"
            accessibilityLabel={copy.dock.languageNames[option]}
            accessibilityHint={copy.dock.languageHint}
            accessibilityState={{ selected: active }}
            onPress={() => setLanguage(option)}
            testID={`language-${option}`}
            style={({ pressed }) => [styles.option, active && styles.optionActive, pressed && styles.optionPressed]}>
            <Text
              numberOfLines={1}
              maxFontSizeMultiplier={DOCK_MAX_FONT_SCALE}
              style={[styles.label, active && styles.labelActive]}>
              {option.toUpperCase()}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 4,
    padding: 4,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: shellPalette.border,
    backgroundColor: shellPalette.panel,
  },
  option: {
    minWidth: 40,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    paddingHorizontal: 8,
  },
  optionActive: {
    backgroundColor: shellPalette.accentSoft,
  },
  optionPressed: {
    opacity: 0.8,
  },
  label: {
    color: shellPalette.textSoft,
    fontSize: 13,
    fontWeight: '800',
  },
  labelActive: {
    color: shellPalette.accentStrong,
  },
});
