import { StyleSheet, View } from 'react-native';

import { Pill, SectionCard, StatTile } from '@/components/shell';
import { Text } from '@/components/ui/text';
import { shellPalette } from '@/constants/shell';
import { useCopy } from '@/lib/copy';
import { useLanguage } from '@/lib/language';
import type { Reading } from '@/lib/reading-api';
import { formatScore, scalePosition, signTone } from '@/lib/reading-format';

// The signals behind the score, each on its own scale from -100 to +100.
export function SignalsCard({ reading }: { reading: Reading }) {
  const copy = useCopy();
  const { language } = useLanguage();
  const { regime } = reading;

  if (reading.signals.length === 0) {
    return null;
  }

  return (
    <SectionCard
      eyebrow={copy.signals.eyebrow}
      title={copy.signals.title}
      body={copy.signals.body}
      testID="signals-card">
      <View style={styles.tiles}>
        <StatTile label={copy.signals.stressSignal} value={formatScore(regime.stress_signal, language)} />
        <StatTile label={copy.signals.flowSignal} value={formatScore(regime.flow_signal, language)} />
        <StatTile label={copy.signals.score} value={formatScore(regime.score, language)} />
      </View>
      <Text style={styles.note}>{copy.signals.scoreNote}</Text>

      <View>
        {reading.signals.map((signal) => {
          const value = formatScore(signal.value, language);
          // The bar grows from the centre: right for appetite, left for caution.
          const half = scalePosition(Math.abs(signal.value), 0, 100) * 50;

          return (
            <View
              key={signal.key}
              accessible
              accessibilityLabel={`${signal.label}: ${value}. ${signal.sign_label}`}
              style={styles.signal}
              testID={`signal-${signal.key}`}>
              <View style={styles.signalHeader}>
                <Text style={styles.signalLabel}>{signal.label}</Text>
                <Text style={styles.signalValue}>{value}</Text>
              </View>
              <View style={styles.track}>
                <View style={styles.centre} />
                <View
                  style={[
                    styles.fill,
                    signal.value >= 0 ? styles.fillPositive : styles.fillNegative,
                    signal.value >= 0 ? { left: '50%', width: `${half}%` } : { right: '50%', width: `${half}%` },
                  ]}
                />
              </View>
              <Pill label={signal.sign_label} tone={signTone(signal.sign)} />
            </View>
          );
        })}
      </View>
    </SectionCard>
  );
}

const styles = StyleSheet.create({
  tiles: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  note: {
    color: shellPalette.textSoft,
    fontSize: 13,
    lineHeight: 18,
  },
  signal: {
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: shellPalette.border,
    gap: 8,
  },
  signalHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 12,
  },
  signalLabel: {
    flex: 1,
    color: shellPalette.text,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '600',
  },
  signalValue: {
    color: shellPalette.text,
    fontSize: 16,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  track: {
    height: 8,
    borderRadius: 4,
    backgroundColor: shellPalette.panelSoft,
    overflow: 'hidden',
  },
  centre: {
    position: 'absolute',
    left: '50%',
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: shellPalette.textMuted,
  },
  fill: {
    position: 'absolute',
    top: 0,
    bottom: 0,
  },
  fillPositive: {
    backgroundColor: shellPalette.accent,
  },
  fillNegative: {
    backgroundColor: shellPalette.danger,
  },
});
