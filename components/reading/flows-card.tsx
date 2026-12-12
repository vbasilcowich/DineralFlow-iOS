import { StyleSheet, View } from 'react-native';

import { Explainer } from '@/components/explainer';
import { describePercentile, PercentileBar } from '@/components/reading/scales';
import { Pill, SectionCard } from '@/components/shell';
import { Text } from '@/components/ui/text';
import { shellPalette } from '@/constants/shell';
import { useCopy } from '@/lib/copy';
import { useLanguage } from '@/lib/language';
import type { Reading, ReadingFlow } from '@/lib/reading-api';
import { formatLongDate, formatNumber, formatPercent, type Tone } from '@/lib/reading-format';

type FlowsCardProps = {
  reading: Reading;
  // Lists every market instead of only the two that moved most.
  showDetail: boolean;
};

const DIRECTION_TONES: Record<'inflow' | 'outflow' | 'flat', Tone> = {
  inflow: 'success',
  outflow: 'danger',
  flat: 'soft',
};

function hasFigures(flow: ReadingFlow): flow is Extract<ReadingFlow, { status: 'ok' | 'stale' }> {
  return flow.status === 'ok' || flow.status === 'stale';
}

export function FlowsCard({ reading, showDetail }: FlowsCardProps) {
  const copy = useCopy();
  const { language } = useLanguage();
  const byKey = (key: string | null) => reading.flows.find((flow) => flow.key === key) ?? null;
  const dated = reading.flows.find(hasFigures);

  return (
    <SectionCard eyebrow={copy.flows.eyebrow} title={copy.flows.title} body={copy.flows.body} testID="flows-card">
      <Leader title={copy.flows.leadingInflow} flow={byKey(reading.leading_inflow)} empty={copy.flows.noLeader} />
      <Leader title={copy.flows.leadingOutflow} flow={byKey(reading.leading_outflow)} empty={copy.flows.noLeader} />

      {dated ? (
        <Text style={styles.footnote}>{copy.indicators.asOf(formatLongDate(dated.as_of, language))}.</Text>
      ) : null}

      {showDetail ? (
        <View style={styles.markets}>
          <Text style={styles.marketsTitle}>{copy.flows.allMarkets}</Text>
          {reading.flows.map((flow) => (
            <View key={flow.key} style={styles.market} testID={`flow-${flow.key}`}>
              <View style={styles.marketHeader}>
                <View style={styles.marketName}>
                  <Text style={styles.marketLabel}>{flow.label}</Text>
                  <Text style={styles.marketInstrument}>
                    {flow.role_label} · {flow.instrument}
                  </Text>
                </View>
                {hasFigures(flow) ? (
                  <View style={styles.marketFigures}>
                    <Text style={styles.marketValue}>
                      {formatPercent(flow.value, language, { digits: 1, signed: true })}
                    </Text>
                    <Text style={styles.marketChange}>
                      {formatNumber(flow.change_4w, language, { digits: 1, signed: true })} ·{' '}
                      {copy.indicators.fourWeeks}
                    </Text>
                  </View>
                ) : null}
              </View>

              {hasFigures(flow) ? (
                <>
                  <View style={styles.pills}>
                    <Pill label={flow.direction_label} tone={DIRECTION_TONES[flow.direction]} />
                    {flow.stretched_label ? <Pill label={flow.stretched_label} tone="warning" /> : null}
                    {flow.status === 'stale' ? <Pill label={copy.indicators.stale} tone="warning" /> : null}
                  </View>
                  <PercentileBar
                    percentile={flow.level_percentile}
                    description={describePercentile(flow.level_percentile, copy, language)}
                  />
                </>
              ) : (
                <Text style={styles.leaderNote}>{copy.indicators.unavailable}</Text>
              )}
            </View>
          ))}
        </View>
      ) : null}

      <Explainer paragraphs={copy.explain.flows} testID="explain-flows" />
    </SectionCard>
  );
}

function Leader({ title, flow, empty }: { title: string; flow: ReadingFlow | null; empty: string }) {
  return (
    <View style={styles.leader}>
      <Text style={styles.leaderTitle}>{title}</Text>
      <Text style={styles.leaderName}>{flow ? flow.label : empty}</Text>
      {flow && hasFigures(flow) && flow.note ? <Text style={styles.leaderNote}>{flow.note}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  leader: {
    borderRadius: 16,
    backgroundColor: shellPalette.panelMuted,
    borderWidth: 1,
    borderColor: shellPalette.border,
    padding: 14,
    gap: 4,
  },
  leaderTitle: {
    color: shellPalette.textSoft,
    fontSize: 12.5,
    fontWeight: '700',
  },
  leaderName: {
    color: shellPalette.text,
    fontSize: 18,
    lineHeight: 23,
    fontWeight: '800',
  },
  leaderNote: {
    color: shellPalette.textSoft,
    fontSize: 14,
    lineHeight: 20,
  },
  footnote: {
    color: shellPalette.textSoft,
    fontSize: 13,
    lineHeight: 18,
  },
  markets: {
    gap: 2,
  },
  marketsTitle: {
    color: shellPalette.text,
    fontSize: 15,
    fontWeight: '800',
    paddingTop: 6,
    paddingBottom: 4,
  },
  market: {
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: shellPalette.border,
    gap: 10,
  },
  marketHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  marketName: {
    flex: 1,
    gap: 2,
  },
  marketLabel: {
    color: shellPalette.text,
    fontSize: 16,
    lineHeight: 21,
    fontWeight: '700',
  },
  marketInstrument: {
    color: shellPalette.textSoft,
    fontSize: 13,
    lineHeight: 18,
  },
  marketFigures: {
    alignItems: 'flex-end',
    gap: 2,
  },
  marketValue: {
    color: shellPalette.text,
    fontSize: 17,
    lineHeight: 21,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  marketChange: {
    color: shellPalette.textSoft,
    fontSize: 13,
    lineHeight: 18,
    fontVariant: ['tabular-nums'],
  },
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
});
