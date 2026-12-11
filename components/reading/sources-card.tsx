import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { Pill, SectionCard } from '@/components/shell';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { shellPalette } from '@/constants/shell';
import { useCopy } from '@/lib/copy';
import { useLanguage } from '@/lib/language';
import type { Reading } from '@/lib/reading-api';
import { daysSince, formatLongDate, statusTone } from '@/lib/reading-format';

// Where every figure comes from, with the date of its latest data.
export function SourcesCard({ reading }: { reading: Reading }) {
  const copy = useCopy();
  const { language } = useLanguage();

  return (
    <SectionCard eyebrow={copy.sources.eyebrow} title={copy.sources.title} testID="sources-card">
      <View>
        {reading.sources.map((source) => (
          <Pressable
            key={source.key}
            accessibilityRole="link"
            accessibilityLabel={`${source.name}. ${source.publisher}`}
            accessibilityHint={copy.sources.openHint}
            onPress={() => {
              // Only web addresses are ever opened, whatever the server sends.
              if (/^https:\/\//i.test(source.url)) {
                void Linking.openURL(source.url).catch(() => {});
              }
            }}
            style={({ pressed }) => [styles.source, pressed && styles.sourcePressed]}
            testID={`source-${source.key}`}>
            <View style={styles.sourceText}>
              <Text style={styles.sourceName}>{source.name}</Text>
              <Text style={styles.sourcePublisher}>{source.publisher}</Text>
              <View style={styles.pills}>
                <Pill label={source.cadence_label} tone="soft" />
                {source.as_of ? (
                  <Pill
                    label={copy.sources.latest(formatLongDate(source.as_of, language))}
                    tone={statusTone(source.status)}
                  />
                ) : null}
                {/* A date that has already passed is not shown as still to come. */}
                {source.next_expected && (daysSince(source.next_expected) ?? 1) <= 0 ? (
                  <Pill label={copy.sources.next(formatLongDate(source.next_expected, language))} tone="soft" />
                ) : null}
              </View>
            </View>
            <IconSymbol name="arrow.up.right" size={16} color={shellPalette.textMuted} />
          </Pressable>
        ))}
      </View>
    </SectionCard>
  );
}

const styles = StyleSheet.create({
  source: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: shellPalette.border,
  },
  sourcePressed: {
    opacity: 0.7,
  },
  sourceText: {
    flex: 1,
    gap: 4,
  },
  sourceName: {
    color: shellPalette.text,
    fontSize: 15.5,
    lineHeight: 21,
    fontWeight: '700',
  },
  sourcePublisher: {
    color: shellPalette.textSoft,
    fontSize: 13.5,
    lineHeight: 19,
  },
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingTop: 4,
  },
});
