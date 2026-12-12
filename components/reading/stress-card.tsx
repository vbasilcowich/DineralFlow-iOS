import { StyleSheet, View } from 'react-native';

import { Explainer } from '@/components/explainer';
import { DataRow, RowGroup } from '@/components/reading/data-row';
import { describePercentile, PercentileBar } from '@/components/reading/scales';
import { Pill, SectionCard } from '@/components/shell';
import { Text } from '@/components/ui/text';
import { shellPalette } from '@/constants/shell';
import { useCopy } from '@/lib/copy';
import { useLanguage } from '@/lib/language';
import type { ReadingStress } from '@/lib/reading-api';
import { formatLongDate, formatNumber } from '@/lib/reading-format';

type StressCardProps = {
  stress: ReadingStress;
  // Says that the detail of this card is a sample of what Premium adds to the
  // other indicators. The detail itself is open to everyone.
  sample?: boolean;
};

export function StressCard({ stress, sample = false }: StressCardProps) {
  const copy = useCopy();
  const { language } = useLanguage();

  if (stress.status !== 'ok' && stress.status !== 'stale') {
    return (
      <SectionCard eyebrow={copy.stress.eyebrow} title={copy.stress.title} testID="stress-card">
        <Text style={styles.unavailable}>{copy.indicators.unavailable}</Text>
      </SectionCard>
    );
  }

  const signed = (value: number | null) => formatNumber(value, language, { signed: true });

  return (
    <SectionCard eyebrow={copy.stress.eyebrow} title={copy.stress.title} testID="stress-card">
      <View style={styles.headline}>
        <View style={styles.headlineFigure}>
          <Text style={styles.figure} testID="stress-average">
            {formatNumber(stress.average, language)}
          </Text>
          <Text style={styles.figureLabel}>{copy.stress.average(stress.average_days)}</Text>
        </View>
        <View style={styles.pills}>
          <Pill
            label={stress.above_average ? copy.stress.above : copy.stress.below}
            tone={stress.above_average ? 'warning' : 'success'}
          />
          {stress.status === 'stale' ? <Pill label={copy.indicators.stale} tone="warning" /> : null}
        </View>
      </View>

      <PercentileBar
        percentile={stress.level_percentile}
        description={describePercentile(stress.level_percentile, copy, language)}
      />
      <Text style={styles.footnote}>
        {copy.stress.zeroNote} {copy.indicators.asOf(formatLongDate(stress.as_of, language))}.
      </Text>

      {sample ? <Pill label={copy.stress.sample} tone="accent" /> : null}

      <RowGroup>
        <DataRow label={copy.stress.latest} value={formatNumber(stress.value, language)} />
        <DataRow label={copy.indicators.changeOver(copy.indicators.oneWeek)} value={signed(stress.change_1w)} />
        <DataRow label={copy.indicators.changeOver(copy.indicators.oneMonth)} value={signed(stress.change_1m)} />
      </RowGroup>

      {stress.components.length > 0 ? (
        <RowGroup title={copy.stress.components} note={copy.stress.componentsNote}>
          {stress.components.map((component) => (
            <DataRow
              key={component.key}
              label={capitalize(component.label)}
              value={formatNumber(component.value, language)}
              detail={signed(component.change_1m ?? null)}
            />
          ))}
        </RowGroup>
      ) : null}

      {stress.regions.length > 0 ? (
        <RowGroup title={copy.stress.regions}>
          {stress.regions.map((region) => (
            <DataRow key={region.key} label={region.label} value={formatNumber(region.value, language)} />
          ))}
        </RowGroup>
      ) : null}

      <Explainer paragraphs={copy.explain.stress} testID="explain-stress" />
    </SectionCard>
  );
}

// Component names arrive in lower case because the server also uses them
// inside sentences.
function capitalize(text: string): string {
  return text.charAt(0).toLocaleUpperCase() + text.slice(1);
}

const styles = StyleSheet.create({
  unavailable: {
    color: shellPalette.textSoft,
    fontSize: 15,
    lineHeight: 22,
  },
  headline: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headlineFigure: {
    gap: 2,
  },
  figure: {
    color: shellPalette.text,
    fontSize: 34,
    lineHeight: 38,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  figureLabel: {
    color: shellPalette.textSoft,
    fontSize: 13,
    fontWeight: '600',
  },
  pills: {
    gap: 6,
    alignItems: 'flex-start',
    flexShrink: 1,
  },
  footnote: {
    color: shellPalette.textSoft,
    fontSize: 13,
    lineHeight: 18,
  },
});
