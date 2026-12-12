import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { ActionButton, Pill, SectionCard, StatTile } from '@/components/shell';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Text } from '@/components/ui/text';
import { regimePalette, shellPalette } from '@/constants/shell';
import { useReadingHistory } from '@/hooks/use-reading-history';
import { messageForCode, useCopy } from '@/lib/copy';
import { useLanguage } from '@/lib/language';
import type { PremiumFeature } from '@/lib/monetization';
import type { HistoryPoint, HistoryWindow, RegimeKey } from '@/lib/reading-api';
import { formatScore, formatShortDate } from '@/lib/reading-format';

const WINDOWS: HistoryWindow[] = ['7d', '30d', '90d'];
// Editions listed before "show all" is pressed.
const COLLAPSED_ROWS = 5;
const REGIME_ORDER: RegimeKey[] = ['risk_on', 'mixed', 'risk_off'];
// From this many editions on, the timeline is drawn without gaps so each one
// keeps a visible width on a phone.
const DENSE_STRIP_POINTS = 40;

type HistoryPanelProps = {
  // Date of the reading on screen, so the archive reloads when it changes.
  latestEdition: string;
  allowedWindows: HistoryWindow[];
  onOpenPaywall: (feature: PremiumFeature) => void;
};

// Past editions, read from the same archive the latest reading comes from.
export function HistoryPanel({ latestEdition, allowedWindows, onOpenPaywall }: HistoryPanelProps) {
  const copy = useCopy();
  const { language } = useLanguage();
  const [requestedWindow, setRequestedWindow] = useState<HistoryWindow>('7d');
  const [showAll, setShowAll] = useState(false);
  // A longer window stops being available when a subscription ends.
  const selectedWindow = allowedWindows.includes(requestedWindow) ? requestedWindow : '7d';
  const history = useReadingHistory(selectedWindow, latestEdition);
  const data = history.history;
  // Newest first.
  const points = data ? [...data.points].reverse() : [];
  const visiblePoints = showAll ? points : points.slice(0, COLLAPSED_ROWS);
  const regimeLabels = new Map<RegimeKey, string>(points.map((point) => [point.regime_key, point.regime_label]));

  return (
    <SectionCard eyebrow={copy.history.eyebrow} title={copy.history.title} testID="history-panel">
      <View accessibilityRole="tablist" style={styles.windows}>
        {WINDOWS.map((window) => {
          const locked = !allowedWindows.includes(window);
          const active = window === selectedWindow;

          return (
            <Pressable
              key={window}
              accessibilityRole="tab"
              accessibilityLabel={
                locked ? `${copy.history.windows[window]}, ${copy.common.premium}` : copy.history.windows[window]
              }
              accessibilityHint={locked ? copy.history.lockedHint : copy.history.windowHint}
              accessibilityState={{ selected: active }}
              onPress={() => {
                if (locked) {
                  onOpenPaywall('full_archive');
                  return;
                }
                setShowAll(false);
                setRequestedWindow(window);
              }}
              style={({ pressed }) => [styles.window, active && styles.windowActive, pressed && styles.pressed]}
              testID={`history-window-${window}`}>
              {locked ? <IconSymbol name="lock.fill" size={12} color={shellPalette.textMuted} /> : null}
              <Text style={[styles.windowLabel, active && styles.windowLabelActive]}>
                {copy.history.windows[window]}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {history.status === 'loading' ? (
        <View style={styles.status}>
          <ActivityIndicator color={shellPalette.accentStrong} />
          <Text style={styles.statusText}>{copy.history.loading}</Text>
        </View>
      ) : null}

      {history.status === 'error' ? (
        <View style={styles.status} testID="history-error">
          <Text style={styles.statusText}>
            {copy.history.error} {messageForCode(copy.loadErrors, history.errorCode)}
          </Text>
          <ActionButton label={copy.common.retry} icon="arrow.clockwise" onPress={history.retry} />
        </View>
      ) : null}

      {data && points.length === 0 ? <Text style={styles.statusText}>{copy.history.empty}</Text> : null}

      {data && points.length > 0 ? (
        <>
          <View style={styles.tiles}>
            <StatTile label={copy.history.editions} value={String(data.stats.editions)} testID="history-editions" />
            <StatTile
              label={copy.history.regimeChanges}
              value={String(data.stats.regime_changes)}
              testID="history-changes"
            />
          </View>

          <View
            accessible
            accessibilityRole="image"
            accessibilityLabel={REGIME_ORDER.filter((key) => regimeLabels.has(key))
              .map((key) => `${regimeLabels.get(key)}: ${data.stats.editions_by_regime[key]}`)
              .join('. ')}
            style={styles.timeline}>
            <View style={[styles.strip, data.points.length > DENSE_STRIP_POINTS && styles.stripDense]}>
              {data.points.map((point) => (
                <View
                  key={point.edition_date}
                  style={[styles.stripCell, { backgroundColor: regimePalette[point.regime_key] }]}
                />
              ))}
            </View>
            <View style={styles.legend}>
              {REGIME_ORDER.filter((key) => regimeLabels.has(key)).map((key) => (
                <View key={key} style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: regimePalette[key] }]} />
                  <Text style={styles.legendText}>
                    {regimeLabels.get(key)} · {data.stats.editions_by_regime[key]}
                  </Text>
                </View>
              ))}
            </View>
          </View>

          <View>
            {visiblePoints.map((point) => (
              <EditionRow
                key={point.edition_date}
                point={point}
                date={formatShortDate(point.edition_date, language)}
                score={formatScore(point.score, language)}
                changedLabel={copy.history.changed}
                reconstructedLabel={copy.history.reconstructed}
                scoreLabel={copy.history.score}
              />
            ))}
          </View>

          {points.length > COLLAPSED_ROWS ? (
            <ActionButton
              label={showAll ? copy.history.showFewer : copy.history.showAll(points.length)}
              onPress={() => setShowAll((previous) => !previous)}
              testID="history-toggle"
            />
          ) : null}

          {data.stats.reconstructed > 0 ? (
            <Text style={styles.note}>{copy.history.reconstructedNote(data.stats.reconstructed)}</Text>
          ) : null}
        </>
      ) : null}
    </SectionCard>
  );
}

type EditionRowProps = {
  point: HistoryPoint;
  date: string;
  score: string;
  changedLabel: string;
  reconstructedLabel: string;
  scoreLabel: string;
};

function EditionRow({ point, date, score, changedLabel, reconstructedLabel, scoreLabel }: EditionRowProps) {
  return (
    <View
      accessible
      accessibilityLabel={[
        date,
        point.regime_label,
        point.headline,
        `${scoreLabel} ${score}`,
        point.changed ? changedLabel : null,
        point.origin === 'reconstructed' ? reconstructedLabel : null,
      ]
        .filter(Boolean)
        .join('. ')}
      style={styles.edition}
      testID={`history-edition-${point.edition_date}`}>
      <View style={[styles.editionMark, { backgroundColor: regimePalette[point.regime_key] }]} />
      <View style={styles.editionText}>
        <Text style={styles.editionDate}>{date}</Text>
        <Text style={styles.editionRegime}>{point.regime_label}</Text>
        <Text style={styles.editionHeadline}>{point.headline}</Text>
        {point.changed || point.origin === 'reconstructed' ? (
          <View style={styles.editionPills}>
            {point.changed ? <Pill label={changedLabel} tone="info" /> : null}
            {point.origin === 'reconstructed' ? <Pill label={reconstructedLabel} tone="soft" /> : null}
          </View>
        ) : null}
      </View>
      <Text style={styles.editionScore}>{score}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  windows: {
    flexDirection: 'row',
    gap: 6,
    padding: 4,
    borderRadius: 16,
    backgroundColor: shellPalette.panelSoft,
  },
  window: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderRadius: 12,
    paddingHorizontal: 6,
  },
  windowActive: {
    backgroundColor: shellPalette.panel,
    shadowColor: shellPalette.shadow,
    shadowOpacity: 1,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  pressed: {
    opacity: 0.8,
  },
  windowLabel: {
    color: shellPalette.textSoft,
    fontSize: 14,
    fontWeight: '700',
  },
  windowLabelActive: {
    color: shellPalette.text,
  },
  status: {
    alignItems: 'flex-start',
    gap: 10,
  },
  statusText: {
    color: shellPalette.textSoft,
    fontSize: 14.5,
    lineHeight: 21,
  },
  tiles: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  timeline: {
    gap: 10,
  },
  strip: {
    flexDirection: 'row',
    gap: 2,
    height: 18,
    borderRadius: 6,
    overflow: 'hidden',
  },
  stripDense: {
    gap: 0,
  },
  stripCell: {
    flex: 1,
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendText: {
    color: shellPalette.textSoft,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  edition: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: shellPalette.border,
  },
  editionMark: {
    width: 4,
    alignSelf: 'stretch',
    borderRadius: 2,
  },
  editionText: {
    flex: 1,
    gap: 2,
  },
  editionDate: {
    color: shellPalette.textSoft,
    fontSize: 13,
    fontWeight: '700',
  },
  editionRegime: {
    color: shellPalette.text,
    fontSize: 15.5,
    lineHeight: 21,
    fontWeight: '700',
  },
  editionHeadline: {
    color: shellPalette.textSoft,
    fontSize: 14,
    lineHeight: 20,
  },
  editionPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingTop: 4,
  },
  editionScore: {
    color: shellPalette.text,
    fontSize: 17,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  note: {
    color: shellPalette.textSoft,
    fontSize: 13,
    lineHeight: 18,
  },
});
