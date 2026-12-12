import { StyleSheet, View } from 'react-native';

import { BackButton } from '@/components/back-button';
import { Screen } from '@/components/screen';
import { ActionButton, SectionCard } from '@/components/shell';
import { Text } from '@/components/ui/text';
import { shellPalette } from '@/constants/shell';
import { useCopy } from '@/lib/copy';
import { useWelcome } from '@/lib/welcome';

// Explains, in plain words, how a reading is calculated. Free for everyone:
// the method is part of why the reading can be trusted.
export default function MethodScreen() {
  const copy = useCopy();
  const welcome = useWelcome();

  return (
    <Screen readingWidth>
      <BackButton />
      <View style={styles.header}>
        <Text style={styles.eyebrow}>{copy.method.eyebrow}</Text>
        <Text accessibilityRole="header" style={styles.title}>
          {copy.method.title}
        </Text>
        <Text style={styles.intro}>{copy.method.intro}</Text>
      </View>

      {copy.method.sections.map((section) => (
        <SectionCard key={section.title} title={section.title}>
          {section.paragraphs.map((paragraph) => (
            <Text key={paragraph} style={styles.paragraph}>
              {paragraph}
            </Text>
          ))}
        </SectionCard>
      ))}

      <ActionButton label={copy.welcome.replay} onPress={welcome.open} testID="method-replay-intro" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: 8,
  },
  eyebrow: {
    color: shellPalette.accentStrong,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  title: {
    color: shellPalette.text,
    fontSize: 30,
    lineHeight: 35,
    fontWeight: '900',
  },
  intro: {
    color: shellPalette.text,
    fontSize: 16.5,
    lineHeight: 25,
  },
  paragraph: {
    color: shellPalette.text,
    fontSize: 15.5,
    lineHeight: 23,
  },
});
