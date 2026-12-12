import { StyleSheet, View } from 'react-native';

import { BackButton } from '@/components/back-button';
import { Screen } from '@/components/screen';
import { BulletList, SectionCard } from '@/components/shell';
import { Text } from '@/components/ui/text';
import { WebLink } from '@/components/web-link';
import { shellPalette } from '@/constants/shell';
import { useCopy, type AppCopy } from '@/lib/copy';

type LegalDocument = Exclude<keyof AppCopy['legal'], 'eyebrow'>;

// One of the four legal texts, all laid out the same way.
export function LegalScreen({ document }: { document: LegalDocument }) {
  const copy = useCopy();
  const text = copy.legal[document];

  return (
    <Screen readingWidth>
      <BackButton />
      <View style={styles.header}>
        <Text style={styles.eyebrow}>{copy.legal.eyebrow}</Text>
        <Text accessibilityRole="header" style={styles.title}>
          {text.title}
        </Text>
      </View>
      <SectionCard body={text.body}>
        <BulletList items={text.points} />
        {text.links?.map((link) => (
          <WebLink key={link.url} label={link.label} url={link.url} testID={`legal-link-${document}`} />
        ))}
      </SectionCard>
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
});
