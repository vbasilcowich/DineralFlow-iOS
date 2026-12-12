import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { shellPalette } from '@/constants/shell';
import type { AppCopy } from '@/lib/copy';
import type { AppLanguage } from '@/lib/language';
import { formatPercent, scalePosition } from '@/lib/reading-format';

// The bands of the regime: the score has to pass +/-25 to leave the middle.
const REGIME_ENTER = 25;

type ScoreScaleProps = {
  score: number;
  lowLabel: string;
  highLabel: string;
  accessibilityLabel: string;
};

// The regime score on its scale from -100 to +100, drawn on a dark card.
export function ScoreScale({ score, lowLabel, highLabel, accessibilityLabel }: ScoreScaleProps) {
  const position = scalePosition(score, -100, 100);

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel} style={styles.scoreScale}>
      <View style={styles.scoreTrackWrap}>
        <View style={styles.scoreTrack}>
          <View style={[styles.scoreBand, styles.scoreBandLow, { flex: 100 - REGIME_ENTER }]} />
          <View style={[styles.scoreBand, styles.scoreBandMiddle, { flex: REGIME_ENTER * 2 }]} />
          <View style={[styles.scoreBand, styles.scoreBandHigh, { flex: 100 - REGIME_ENTER }]} />
        </View>
        <View style={[styles.scoreMarker, { left: `${position * 100}%` }]} />
      </View>
      <View style={styles.scaleEnds}>
        <Text style={styles.scoreEnd}>{lowLabel}</Text>
        <Text style={[styles.scoreEnd, styles.scaleEndRight]}>{highLabel}</Text>
      </View>
    </View>
  );
}

// Where a percentile leaves a value against its own last three years, as a
// sentence. Mirrors the wording the server uses in its key points.
export function describePercentile(percentile: number, copy: AppCopy, language: AppLanguage): string {
  const isHigh = percentile >= 50;
  const share = Math.round(isHigh ? percentile : 100 - percentile);
  if (share >= 100) {
    return isHigh ? copy.indicators.atHigh : copy.indicators.atLow;
  }

  const text = formatPercent(share, language, { digits: 0 });
  return isHigh ? copy.indicators.above(text) : copy.indicators.below(text);
}

type PercentileBarProps = {
  percentile: number;
  description: string;
};

// A value's place within its own last three years.
export function PercentileBar({ percentile, description }: PercentileBarProps) {
  const position = scalePosition(percentile, 0, 100);

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={description} style={styles.percentile}>
      <View style={styles.percentileTrack}>
        <View style={[styles.percentileFill, { width: `${position * 100}%` }]} />
      </View>
      <Text style={styles.percentileText}>{description}</Text>
    </View>
  );
}

const MARKER_SIZE = 18;

const styles = StyleSheet.create({
  scoreScale: {
    gap: 8,
  },
  scoreTrackWrap: {
    height: MARKER_SIZE,
    justifyContent: 'center',
    // Room for half a marker at each end of the track.
    marginHorizontal: MARKER_SIZE / 2,
  },
  scoreTrack: {
    height: 8,
    borderRadius: 4,
    flexDirection: 'row',
    overflow: 'hidden',
    gap: 2,
  },
  scoreBand: {
    height: 8,
  },
  scoreBandLow: {
    backgroundColor: 'rgba(245,248,251,0.26)',
  },
  scoreBandMiddle: {
    backgroundColor: 'rgba(245,248,251,0.52)',
  },
  scoreBandHigh: {
    backgroundColor: 'rgba(245,248,251,0.26)',
  },
  scoreMarker: {
    position: 'absolute',
    top: 0,
    width: MARKER_SIZE,
    height: MARKER_SIZE,
    marginLeft: -MARKER_SIZE / 2,
    borderRadius: MARKER_SIZE / 2,
    backgroundColor: shellPalette.contrastText,
    borderWidth: 3,
    borderColor: 'rgba(23,34,51,0.55)',
  },
  scaleEnds: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  scoreEnd: {
    flex: 1,
    color: 'rgba(245,248,251,0.78)',
    fontSize: 12.5,
    fontWeight: '600',
  },
  scaleEndRight: {
    textAlign: 'right',
  },
  percentile: {
    gap: 6,
  },
  percentileTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: shellPalette.panelSoft,
    overflow: 'hidden',
  },
  percentileFill: {
    height: 8,
    borderRadius: 4,
    backgroundColor: shellPalette.accent,
  },
  percentileText: {
    color: shellPalette.textSoft,
    fontSize: 13,
    lineHeight: 18,
  },
});
