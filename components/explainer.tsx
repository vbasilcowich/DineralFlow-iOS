import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { IconSymbol } from '@/components/ui/icon-symbol';
import { Text } from '@/components/ui/text';
import { shellPalette } from '@/constants/shell';
import { useCopy } from '@/lib/copy';

type ExplainerProps = {
  paragraphs: string[];
  // For a card with a dark background.
  onDark?: boolean;
  testID: string;
};

// A plain-language note about a card. It stays folded until the reader asks
// for it, so it never gets in the way of someone who already knows.
export function Explainer({ paragraphs, onDark = false, testID }: ExplainerProps) {
  const copy = useCopy();
  const [isOpen, setIsOpen] = useState(false);
  const color = onDark ? shellPalette.contrastText : shellPalette.accentStrong;
  const label = isOpen ? copy.explain.hide : copy.explain.show;

  return (
    <View style={styles.container}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ expanded: isOpen }}
        onPress={() => setIsOpen((value) => !value)}
        hitSlop={8}
        style={({ pressed }) => [styles.toggle, pressed && styles.pressed]}
        testID={testID}>
        <IconSymbol name="questionmark.circle" size={17} color={color} />
        <Text style={[styles.label, { color }]}>{label}</Text>
      </Pressable>
      {isOpen ? (
        <View style={[styles.body, onDark && styles.bodyOnDark]} testID={`${testID}-body`}>
          {paragraphs.map((paragraph) => (
            <Text key={paragraph} style={[styles.paragraph, onDark && styles.paragraphOnDark]}>
              {paragraph}
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 10,
  },
  toggle: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
  },
  pressed: {
    opacity: 0.6,
  },
  label: {
    fontSize: 14,
    fontWeight: '700',
  },
  body: {
    gap: 8,
    borderRadius: 16,
    backgroundColor: shellPalette.panelMuted,
    borderWidth: 1,
    borderColor: shellPalette.border,
    padding: 14,
  },
  bodyOnDark: {
    backgroundColor: 'rgba(245,248,251,0.10)',
    borderColor: 'rgba(245,248,251,0.16)',
  },
  paragraph: {
    color: shellPalette.text,
    fontSize: 14.5,
    lineHeight: 21,
  },
  paragraphOnDark: {
    color: shellPalette.contrastText,
  },
});
