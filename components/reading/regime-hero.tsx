import { StyleSheet, View } from 'react-native';

import { Explainer } from '@/components/explainer';
import { ScoreScale } from '@/components/reading/scales';
import { Pill } from '@/components/shell';
import { Text } from '@/components/ui/text';
import { regimePalette, shellPalette } from '@/constants/shell';
import { useCopy } from '@/lib/copy';
import { useLanguage } from '@/lib/language';
import type { Reading } from '@/lib/reading-api';
import { formatLongDate, formatScore } from '@/lib/reading-format';

// The answer the app exists to give: which regime the market is in, how
// strongly, and how much of the data agrees.
export function RegimeHero({ reading }: { reading: Reading }) {
  const copy = useCopy();
  const { language } = useLanguage();
  const { regime, agreement, coverage } = reading;
  const score = formatScore(regime.score, language);

  return (
    <View style={[styles.card, { backgroundColor: regimePalette[regime.key] }]} testID="regime-hero">
      <Text style={styles.eyebrow}>{copy.hero.eyebrow}</Text>
      <Text accessibilityRole="header" style={styles.regime}>
        {regime.label}
      </Text>
      <Text style={styles.headline}>{reading.brief.headline}</Text>
      {regime.meaning ? (
        <Text style={styles.meaning} testID="regime-meaning">
          {regime.meaning}
        </Text>
      ) : null}

      <View style={styles.scoreBlock}>
        <View style={styles.scoreRow}>
          <Text style={styles.scoreLabel}>{copy.hero.score}</Text>
          <Text style={styles.scoreValue} testID="regime-score">
            {score}
          </Text>
        </View>
        <ScoreScale
          score={regime.score}
          lowLabel={copy.hero.scaleLow}
          highLabel={copy.hero.scaleHigh}
          accessibilityLabel={`${copy.hero.score} ${score}. ${copy.hero.scoreHelp}`}
        />
      </View>

      {agreement.total > 0 ? (
        <View style={styles.agreement}>
          <Text style={styles.agreementText} testID="regime-agreement">
            {copy.hero.agreement(agreement.aligned, agreement.total)}
          </Text>
          <View style={styles.counts}>
            <Count label={copy.hero.supportive} value={agreement.supportive} />
            <Count label={copy.hero.defensive} value={agreement.defensive} />
            <Count label={copy.hero.neutral} value={agreement.neutral} />
          </View>
        </View>
      ) : null}

      <Text style={styles.run}>
        {regime.changed && regime.previous_label
          ? copy.hero.changedFrom(regime.previous_label)
          : regime.editions > 1
            ? copy.hero.since(regime.editions, formatLongDate(regime.since, language))
            : copy.hero.firstEdition}
      </Text>

      <View style={styles.pills}>
        <Pill label={copy.hero.coverage(coverage.available, coverage.expected)} onDark />
        {reading.source_mode === 'partial' ? <Pill label={copy.hero.partial} onDark /> : null}
        {reading.origin === 'reconstructed' ? <Pill label={copy.hero.reconstructed} onDark /> : null}
      </View>

      <Explainer paragraphs={copy.explain.hero} onDark testID="explain-hero" />
    </View>
  );
}

function Count({ label, value }: { label: string; value: number }) {
  return (
    <View accessible accessibilityLabel={`${label}: ${value}`} style={styles.count}>
      <Text style={styles.countValue}>{value}</Text>
      <Text style={styles.countLabel}>{label}</Text>
    </View>
  );
}

const SOFT_TEXT = 'rgba(245,248,251,0.82)';

const styles = StyleSheet.create({
  card: {
    borderRadius: 28,
    padding: 22,
    gap: 14,
    shadowColor: 'rgba(20,31,46,0.22)',
    shadowOpacity: 1,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
  },
  eyebrow: {
    color: SOFT_TEXT,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  regime: {
    color: shellPalette.contrastText,
    fontSize: 34,
    lineHeight: 39,
    fontWeight: '900',
  },
  headline: {
    color: shellPalette.contrastText,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '600',
  },
  meaning: {
    color: SOFT_TEXT,
    fontSize: 15.5,
    lineHeight: 22,
  },
  scoreBlock: {
    gap: 10,
    borderRadius: 18,
    backgroundColor: 'rgba(245,248,251,0.10)',
    padding: 14,
  },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 12,
  },
  scoreLabel: {
    color: SOFT_TEXT,
    fontSize: 14,
    fontWeight: '700',
  },
  scoreValue: {
    color: shellPalette.contrastText,
    fontSize: 30,
    lineHeight: 34,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  agreement: {
    gap: 10,
  },
  agreementText: {
    color: shellPalette.contrastText,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '700',
  },
  counts: {
    flexDirection: 'row',
    gap: 8,
  },
  count: {
    flex: 1,
    borderRadius: 14,
    backgroundColor: 'rgba(245,248,251,0.10)',
    paddingHorizontal: 10,
    paddingVertical: 10,
    gap: 2,
  },
  countValue: {
    color: shellPalette.contrastText,
    fontSize: 22,
    lineHeight: 26,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  countLabel: {
    color: SOFT_TEXT,
    fontSize: 12.5,
    lineHeight: 16,
    fontWeight: '600',
  },
  run: {
    color: SOFT_TEXT,
    fontSize: 14,
    lineHeight: 20,
  },
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
});
