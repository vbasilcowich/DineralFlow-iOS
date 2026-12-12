import { ActivityIndicator, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';

import { HistoryPanel } from '@/components/history-panel';
import { BriefCard } from '@/components/reading/brief-card';
import { ChangeCard } from '@/components/reading/change-card';
import { FlowsCard } from '@/components/reading/flows-card';
import { PremiumLock } from '@/components/reading/premium-lock';
import { RatesCard } from '@/components/reading/rates-card';
import { RegimeHero } from '@/components/reading/regime-hero';
import { SignalsCard } from '@/components/reading/signals-card';
import { SourcesCard } from '@/components/reading/sources-card';
import { StressCard } from '@/components/reading/stress-card';
import { Columns, Screen } from '@/components/screen';
import { ActionButton, Notice } from '@/components/shell';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Text } from '@/components/ui/text';
import { WebLink } from '@/components/web-link';
import { shellPalette } from '@/constants/shell';
import { useMonetization } from '@/hooks/use-monetization';
import { useReading } from '@/hooks/use-reading';
import { useReviewPrompt } from '@/hooks/use-review-prompt';
import { messageForCode, useCopy } from '@/lib/copy';
import { useLanguage } from '@/lib/language';
import { supportUrl } from '@/lib/links';
import type { PremiumFeature } from '@/lib/monetization';
import { daysSince, formatClockTime, formatLocalDate, formatLongDate } from '@/lib/reading-format';
import { shareReading } from '@/lib/share';

// Editions come out on most working days. One older than this means the
// publishing job has stopped, and the reader should know.
const OLD_EDITION_DAYS = 5;

export default function HomeScreen() {
  const router = useRouter();
  const copy = useCopy();
  const { language } = useLanguage();
  const state = useReading();
  const monetization = useMonetization();
  const { reading } = state;
  const showDetail = monetization.isPremium;
  // Until the store has answered, nobody is told that something is locked.
  const showLocks = monetization.isReady && !monetization.isPremium;
  const editionAge = reading ? daysSince(reading.edition_date) : null;
  const openPaywall = (feature: PremiumFeature) => {
    router.push({ pathname: '/paywall', params: { feature } });
  };
  useReviewPrompt(reading ? state.receivedAt : null);

  return (
    <Screen
      refreshControl={
        <RefreshControl
          refreshing={state.isRefreshing}
          onRefresh={state.refresh}
          tintColor={shellPalette.accentStrong}
        />
      }>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Text accessibilityRole="header" style={styles.title}>
            {copy.home.title}
          </Text>
          {reading ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={copy.share.label}
              accessibilityHint={copy.share.hint}
              onPress={() => void shareReading(reading, copy, language)}
              hitSlop={8}
              style={({ pressed }) => [styles.share, pressed && styles.linkPressed]}
              testID="home-share">
              <IconSymbol name="square.and.arrow.up" size={20} color={shellPalette.accentStrong} />
            </Pressable>
          ) : null}
        </View>
        {reading ? (
          <Text style={styles.subtitle} testID="home-edition">
            {copy.home.edition(formatLongDate(reading.edition_date, language))} ·{' '}
            {copy.home.dataThrough(formatLongDate(reading.as_of, language))}
          </Text>
        ) : null}
      </View>

      {state.status === 'loading' ? (
        <View style={styles.centered} testID="home-loading">
          <ActivityIndicator color={shellPalette.accentStrong} />
          <Text style={styles.centeredText}>{copy.home.loading}</Text>
        </View>
      ) : null}

      {state.status === 'error' ? (
        <Notice
          title={copy.home.errorTitle}
          body={messageForCode(copy.loadErrors, state.errorCode)}
          tone={state.errorCode === 'reading_not_available' ? 'info' : 'danger'}
          testID="home-error">
          {state.errorCode ? <Text style={styles.code}>{copy.common.errorCode(state.errorCode)}</Text> : null}
          <ActionButton
            label={copy.common.retry}
            icon="arrow.clockwise"
            onPress={state.refresh}
            testID="home-retry"
          />
        </Notice>
      ) : null}

      {reading && state.errorCode ? (
        <Notice
          title={copy.home.offlineTitle}
          body={`${messageForCode(copy.loadErrors, state.errorCode)} ${copy.home.offlineBody(
            formatLocalDate(state.receivedAt, language),
          )}`}
          tone="warning"
          testID="home-offline"
        />
      ) : null}

      {reading && editionAge !== null && editionAge > OLD_EDITION_DAYS ? (
        <Notice
          title={copy.home.oldEditionTitle}
          body={copy.home.oldEditionBody(formatLongDate(reading.edition_date, language))}
          tone="warning"
          testID="home-old-edition"
        />
      ) : null}

      {reading ? (
        <Columns
          primary={
            <>
              <RegimeHero reading={reading} />
              <ChangeCard reading={reading} />
              <BriefCard reading={reading} />
              <HistoryPanel
                latestEdition={reading.edition_date}
                allowedWindows={monetization.allowedHistoryWindows}
                onOpenPaywall={openPaywall}
              />
            </>
          }
          secondary={
            <>
              {/* The stress detail is open to everyone, as a sample of Premium. */}
              <StressCard stress={reading.stress} sample={showLocks} />
              <RatesCard rates={reading.rates} showDetail={showDetail} />
              <FlowsCard reading={reading} showDetail={showDetail} />
              {showDetail ? <SignalsCard reading={reading} /> : null}
              {showLocks ? <PremiumLock feature="indicator_detail" onOpenPaywall={openPaywall} /> : null}
              <SourcesCard reading={reading} />
            </>
          }
        />
      ) : null}

      <View style={styles.footer}>
        {reading ? <Text style={styles.disclaimer}>{reading.disclaimer}</Text> : null}
        {reading && state.origin === 'network' && state.receivedAt ? (
          <Text style={styles.checked}>{copy.home.updatedAt(formatClockTime(state.receivedAt, language))}</Text>
        ) : null}
        <View style={styles.links}>
          <FooterLink label={copy.home.methodLink} href="/method" />
          <FooterLink label={copy.home.legalSources} href="/legal/sources" />
          <FooterLink label={copy.home.legalDisclaimer} href="/legal/disclaimer" />
          <FooterLink label={copy.home.legalTerms} href="/legal/terms" />
          <FooterLink label={copy.home.legalPrivacy} href="/legal/privacy" />
          <WebLink label={copy.common.support} url={supportUrl(language)} testID="home-support" />
        </View>
      </View>
    </Screen>
  );
}

function FooterLink({ label, href }: { label: string; href: Href }) {
  const router = useRouter();

  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => router.push(href)}
      hitSlop={8}
      style={({ pressed }) => [styles.link, pressed && styles.linkPressed]}>
      <Text style={styles.linkText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: 4,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  title: {
    flex: 1,
    color: shellPalette.text,
    fontSize: 30,
    lineHeight: 35,
    fontWeight: '900',
  },
  share: {
    width: 44,
    height: 44,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: shellPalette.panel,
    borderWidth: 1,
    borderColor: shellPalette.border,
  },
  subtitle: {
    color: shellPalette.textSoft,
    fontSize: 14.5,
    lineHeight: 20,
  },
  centered: {
    alignItems: 'center',
    gap: 12,
    paddingVertical: 48,
  },
  centeredText: {
    color: shellPalette.textSoft,
    fontSize: 15,
  },
  code: {
    color: shellPalette.textSoft,
    fontSize: 12.5,
  },
  footer: {
    gap: 12,
    paddingTop: 4,
  },
  disclaimer: {
    color: shellPalette.textSoft,
    fontSize: 13.5,
    lineHeight: 19,
  },
  checked: {
    color: shellPalette.textMuted,
    fontSize: 12.5,
  },
  links: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 18,
    rowGap: 4,
  },
  link: {
    minHeight: 36,
    justifyContent: 'center',
  },
  linkPressed: {
    opacity: 0.6,
  },
  linkText: {
    color: shellPalette.accentStrong,
    fontSize: 14,
    fontWeight: '700',
  },
});
