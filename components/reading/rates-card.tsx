import { StyleSheet, View } from 'react-native';

import { Explainer } from '@/components/explainer';
import { DataRow, RowGroup } from '@/components/reading/data-row';
import { describePercentile, PercentileBar } from '@/components/reading/scales';
import { Pill, SectionCard } from '@/components/shell';
import { Text } from '@/components/ui/text';
import { shellPalette } from '@/constants/shell';
import { useCopy } from '@/lib/copy';
import { useLanguage } from '@/lib/language';
import type { ReadingRates } from '@/lib/reading-api';
import { formatBasisPoints, formatLongDate, formatPercent } from '@/lib/reading-format';

type RatesCardProps = {
  rates: ReadingRates;
  // Shows the rest of the curve, real yields and expected inflation.
  showDetail: boolean;
};

export function RatesCard({ rates, showDetail }: RatesCardProps) {
  const copy = useCopy();
  const { language } = useLanguage();

  if (rates.status !== 'ok' && rates.status !== 'stale') {
    return (
      <SectionCard eyebrow={copy.rates.eyebrow} title={copy.rates.title} testID="rates-card">
        <Text style={styles.unavailable}>{copy.indicators.unavailable}</Text>
      </SectionCard>
    );
  }

  const change = (value: number | null, period: string) =>
    value === null ? undefined : `${formatBasisPoints(value, language, { signed: true })} · ${period}`;
  const tenYear = rates.ust_10y;

  return (
    <SectionCard eyebrow={copy.rates.eyebrow} title={copy.rates.title} testID="rates-card">
      <View style={styles.headline}>
        <View style={styles.headlineFigure}>
          <Text style={styles.figure} testID="rates-ten-year">
            {formatPercent(tenYear.value, language)}
          </Text>
          <Text style={styles.figureLabel}>{copy.rates.tenYear}</Text>
        </View>
        <View style={styles.pills}>
          {tenYear.change_1m_bp !== null ? (
            <Pill label={change(tenYear.change_1m_bp, copy.indicators.oneMonth) ?? ''} tone="soft" />
          ) : null}
          {rates.status === 'stale' ? <Pill label={copy.indicators.stale} tone="warning" /> : null}
        </View>
      </View>

      <Text style={styles.footnote}>
        {copy.rates.note} {copy.indicators.asOf(formatLongDate(rates.as_of, language))}.
      </Text>

      {showDetail ? (
        <>
          <PercentileBar
            percentile={tenYear.level_percentile}
            description={describePercentile(tenYear.level_percentile, copy, language)}
          />
          <RowGroup>
            <DataRow
              label={copy.indicators.changeOver(copy.indicators.oneWeek)}
              value={formatBasisPoints(tenYear.change_1w_bp, language, { signed: true })}
            />
            {rates.ust_2y ? (
              <DataRow label={copy.rates.twoYear} value={formatPercent(rates.ust_2y.value, language)} />
            ) : null}
            {rates.slope_2s10s ? (
              <DataRow
                label={copy.rates.slope}
                value={formatBasisPoints(rates.slope_2s10s.value_bp, language, { signed: true })}
                detail={change(rates.slope_2s10s.change_1m_bp, copy.indicators.oneMonth)}
                note={rates.slope_2s10s.inverted ? copy.rates.inverted : null}
              />
            ) : null}
            {rates.real_10y ? (
              <DataRow label={copy.rates.real} value={formatPercent(rates.real_10y.value, language)} />
            ) : null}
            {rates.breakeven_10y ? (
              <DataRow
                label={copy.rates.breakeven}
                value={formatPercent(rates.breakeven_10y.value, language)}
                detail={change(rates.breakeven_10y.change_1m_bp, copy.indicators.oneMonth)}
              />
            ) : null}
          </RowGroup>
        </>
      ) : null}

      <Explainer paragraphs={copy.explain.rates} testID="explain-rates" />
    </SectionCard>
  );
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
