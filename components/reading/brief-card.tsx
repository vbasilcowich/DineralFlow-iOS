import { StyleSheet, View } from 'react-native';

import { BulletList, SectionCard } from '@/components/shell';
import { Text } from '@/components/ui/text';
import { shellPalette } from '@/constants/shell';
import { useCopy } from '@/lib/copy';
import type { Reading } from '@/lib/reading-api';

// The reading in words. Every sentence comes written from the server.
export function BriefCard({ reading }: { reading: Reading }) {
  const copy = useCopy();
  const { brief } = reading;
  // Problems with a source belong next to the other things to keep in mind.
  const caveats = [...reading.issues.map((issue) => issue.message), ...brief.caveats];

  return (
    <SectionCard eyebrow={copy.brief.title} testID="brief-card">
      <Text style={styles.summary}>{brief.summary}</Text>
      {brief.bullets.length > 0 ? <BulletList items={brief.bullets} /> : null}
      {caveats.length > 0 ? (
        <View style={styles.caveats}>
          <Text style={styles.caveatsTitle}>{copy.brief.caveats}</Text>
          <BulletList items={caveats} muted />
        </View>
      ) : null}
    </SectionCard>
  );
}

const styles = StyleSheet.create({
  summary: {
    color: shellPalette.text,
    fontSize: 16.5,
    lineHeight: 25,
  },
  caveats: {
    gap: 10,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: shellPalette.border,
  },
  caveatsTitle: {
    color: shellPalette.textSoft,
    fontSize: 13,
    fontWeight: '800',
  },
});
