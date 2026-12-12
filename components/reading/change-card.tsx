import { StyleSheet } from 'react-native';

import { BulletList, SectionCard } from '@/components/shell';
import { Text } from '@/components/ui/text';
import { shellPalette } from '@/constants/shell';
import { useCopy } from '@/lib/copy';
import { useLanguage } from '@/lib/language';
import type { Reading } from '@/lib/reading-api';
import { daysSince, formatLongDate } from '@/lib/reading-format';

// What moved since the previous edition and when the next one is expected:
// the two things that make it worth coming back. The sentences come written
// from the server.
export function ChangeCard({ reading }: { reading: Reading }) {
  const copy = useCopy();
  const { language } = useLanguage();
  const change = reading.change && typeof reading.change.summary === 'string' ? reading.change : null;
  // A date that has already passed says nothing about what comes next.
  const nextEdition =
    reading.next_edition && (daysSince(reading.next_edition) ?? 1) <= 0 ? reading.next_edition : null;

  if (!change && !nextEdition) {
    return null;
  }

  return (
    <SectionCard eyebrow={copy.change.eyebrow} testID="change-card">
      {change ? <Text style={styles.summary}>{change.summary}</Text> : null}
      {change && Array.isArray(change.notes) && change.notes.length > 0 ? (
        <BulletList items={change.notes} muted />
      ) : null}
      {nextEdition ? (
        <Text style={styles.next} testID="next-edition">
          {copy.change.next(formatLongDate(nextEdition, language))}
        </Text>
      ) : null}
    </SectionCard>
  );
}

const styles = StyleSheet.create({
  summary: {
    color: shellPalette.text,
    fontSize: 16.5,
    lineHeight: 24,
    fontWeight: '600',
  },
  next: {
    color: shellPalette.accentStrong,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '700',
  },
});
