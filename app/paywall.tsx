import { useEffect } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';

import { BackButton } from '@/components/back-button';
import { Screen } from '@/components/screen';
import { ActionButton, Notice, Pill, SectionCard } from '@/components/shell';
import { Text } from '@/components/ui/text';
import { WebLink } from '@/components/web-link';
import { shellPalette } from '@/constants/shell';
import { useMonetization, type MonetizationNotice } from '@/hooks/use-monetization';
import { messageForCode, useCopy, type AppCopy } from '@/lib/copy';
import { useLanguage } from '@/lib/language';
import { supportUrl } from '@/lib/links';
import {
  isPremiumFeature,
  PREMIUM_FEATURES,
  type Entitlements,
  type PlanOffer,
  type PremiumFeature,
} from '@/lib/monetization';
import { formatLocalDate } from '@/lib/reading-format';

function noticeText(notice: MonetizationNotice, copy: AppCopy): string {
  return notice.kind === 'error'
    ? messageForCode(copy.paywall.errors, notice.code)
    : copy.paywall.notices[notice.kind];
}

export default function PaywallScreen() {
  const copy = useCopy();
  const { language } = useLanguage();
  const monetization = useMonetization();
  const params = useLocalSearchParams<{ feature?: string | string[] }>();
  const requested = Array.isArray(params.feature) ? params.feature[0] : params.feature;
  // The feature the reader was looking at when they came here goes first.
  const focused: PremiumFeature | null = isPremiumFeature(requested) ? requested : null;
  const features = focused
    ? [focused, ...PREMIUM_FEATURES.filter((feature) => feature !== focused)]
    : PREMIUM_FEATURES;
  const { loadOffers, clearNotice, canPurchase, isPremium, isReady, notice } = monetization;

  // Prices are asked for once the store has said this is not a subscriber.
  useEffect(() => {
    if (isReady && canPurchase && !isPremium) {
      loadOffers();
    }
  }, [canPurchase, isPremium, isReady, loadOffers]);

  // A message about a purchase belongs to this visit only.
  useEffect(() => clearNotice, [clearNotice]);

  return (
    <Screen readingWidth messageAtTop={notice}>
      <BackButton />
      <View style={styles.header}>
        <Text accessibilityRole="header" style={styles.title}>
          {copy.paywall.title}
        </Text>
        <Text style={styles.subtitle}>{copy.paywall.subtitle}</Text>
      </View>

      {notice ? (
        <Notice
          body={noticeText(notice, copy)}
          tone={notice.kind === 'error' ? 'danger' : notice.kind === 'nothing_to_restore' ? 'info' : 'success'}
          testID="paywall-notice"
        />
      ) : null}

      {isPremium ? <ActiveSubscription entitlements={monetization.entitlements} /> : null}

      <SectionCard eyebrow={copy.paywall.includes} testID="paywall-features">
        {features.map((feature) => (
          <View key={feature} style={styles.feature}>
            <Text style={styles.featureTitle}>{copy.locked[feature].title}</Text>
            <Text style={styles.featureBody}>{copy.locked[feature].body}</Text>
          </View>
        ))}
        <Text style={styles.stillFree}>{copy.paywall.stillFree}</Text>
      </SectionCard>

      {isReady && !isPremium ? <Plans /> : null}

      <SectionCard eyebrow={copy.paywall.legal}>
        <View style={styles.links}>
          <LegalLink label={copy.paywall.terms} href="/legal/terms" testID="paywall-open-terms" />
          <LegalLink label={copy.paywall.privacy} href="/legal/privacy" testID="paywall-open-privacy" />
          <WebLink label={copy.common.support} url={supportUrl(language)} testID="paywall-support" />
        </View>
      </SectionCard>
    </Screen>
  );
}

function ActiveSubscription({ entitlements }: { entitlements: Entitlements }) {
  const copy = useCopy();
  const { language } = useLanguage();
  const monetization = useMonetization();
  const { manageSubscription, resetToFree } = monetization;
  const endDate = entitlements.expiresAt
    ? formatLocalDate(entitlements.expiresAt, language, { withYear: true })
    : null;

  return (
    <SectionCard eyebrow={copy.common.premium} title={copy.paywall.activeTitle} testID="paywall-active">
      <View style={styles.pills}>
        {entitlements.plan ? <Pill label={copy.paywall.activePlan(entitlements.plan)} tone="accent" /> : null}
        {entitlements.source === 'mock' ? <Pill label={copy.paywall.mockActive} tone="warning" /> : null}
      </View>
      {endDate ? (
        <Text style={styles.statusLine} testID="paywall-renewal">
          {entitlements.inTrial
            ? copy.paywall.trialUntil(endDate)
            : entitlements.willRenew === false
              ? copy.paywall.endsOn(endDate)
              : copy.paywall.renewsOn(endDate)}
        </Text>
      ) : null}
      <View style={styles.buttons}>
        {manageSubscription ? (
          <ActionButton
            label={copy.paywall.manage}
            icon="arrow.up.right"
            onPress={() => void manageSubscription().catch(() => {})}
            testID="paywall-manage"
          />
        ) : null}
        {resetToFree ? (
          <ActionButton
            label={copy.paywall.resetToFree}
            onPress={() => void resetToFree()}
            testID="paywall-reset-free"
          />
        ) : null}
      </View>
    </SectionCard>
  );
}

function Plans() {
  const copy = useCopy();
  const monetization = useMonetization();
  const { offers, offersStatus } = monetization;

  if (!monetization.canPurchase) {
    return (
      <Notice
        body={
          monetization.billingStatus === 'requires_native_build'
            ? copy.paywall.requiresNativeBuild
            : copy.paywall.unavailable
        }
        tone="info"
        testID="paywall-unavailable"
      />
    );
  }

  return (
    <SectionCard eyebrow={copy.paywall.plans} testID="paywall-plans">
      {offersStatus === 'idle' || offersStatus === 'loading' ? (
        <View style={styles.loading} testID="paywall-offers-loading">
          <ActivityIndicator color={shellPalette.accentStrong} />
          <Text style={styles.muted}>{copy.paywall.loadingOffers}</Text>
        </View>
      ) : null}

      {offersStatus === 'error' ? (
        <View style={styles.loading} testID="paywall-offers-error">
          <Text style={styles.muted}>
            {copy.paywall.offersError} {messageForCode(copy.paywall.errors, monetization.offersErrorCode)}
          </Text>
          <ActionButton
            label={copy.common.retry}
            icon="arrow.clockwise"
            onPress={monetization.loadOffers}
            testID="paywall-offers-retry"
          />
        </View>
      ) : null}

      {offersStatus === 'ready' ? (
        <>
          {offers.some((offer) => offer.isSample) ? (
            <Notice body={copy.paywall.sampleNotice} tone="warning" testID="paywall-sample-notice" />
          ) : null}
          {offers.map((offer) => (
            <PlanCard key={offer.plan} offer={offer} />
          ))}
          <Text style={styles.terms}>
            {copy.paywall.renewal}
            {offers.some((offer) => offer.trial) ? ` ${copy.paywall.trialTerms}` : ''}
          </Text>
        </>
      ) : null}

      <ActionButton
        label={copy.paywall.restore}
        icon="arrow.clockwise"
        accessibilityHint={copy.paywall.restoreHint}
        disabled={monetization.isProcessing}
        onPress={() => void monetization.restore()}
        testID="paywall-restore-purchases"
      />
    </SectionCard>
  );
}

function PlanCard({ offer }: { offer: PlanOffer }) {
  const copy = useCopy();
  const monetization = useMonetization();
  const price = copy.paywall.price(offer.plan, offer.priceString);

  return (
    <View style={styles.plan} testID={`paywall-plan-${offer.plan}`}>
      <Text style={styles.planName}>{copy.paywall.planNames[offer.plan]}</Text>
      {/* The amount that is charged is the largest text of the card. */}
      <Text style={styles.planPrice} testID={`paywall-price-${offer.plan}`}>
        {price}
      </Text>
      {offer.pricePerMonthString ? (
        <Text style={styles.muted}>{copy.paywall.perMonth(offer.pricePerMonthString)}</Text>
      ) : null}
      {offer.trial ? (
        <View style={styles.trial}>
          <Pill label={copy.paywall.trial(offer.trial.count, offer.trial.unit)} tone="accent" />
          <Text style={styles.muted}>{copy.paywall.thenPrice(offer.plan, offer.priceString)}</Text>
        </View>
      ) : null}
      <ActionButton
        label={offer.trial ? copy.paywall.startTrial : copy.paywall.subscribe}
        variant="primary"
        stretch
        accessibilityHint={copy.paywall.purchaseHint}
        disabled={monetization.isProcessing}
        onPress={() => void monetization.purchase(offer.plan)}
        testID={`paywall-buy-${offer.plan}`}
      />
    </View>
  );
}

function LegalLink({ label, href, testID }: { label: string; href: Href; testID: string }) {
  const router = useRouter();

  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => router.push(href)}
      hitSlop={8}
      style={({ pressed }) => [styles.link, pressed && styles.linkPressed]}
      testID={testID}>
      <Text style={styles.linkText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: 8,
  },
  title: {
    color: shellPalette.text,
    fontSize: 30,
    lineHeight: 35,
    fontWeight: '900',
  },
  subtitle: {
    color: shellPalette.text,
    fontSize: 16.5,
    lineHeight: 24,
  },
  feature: {
    gap: 4,
  },
  featureTitle: {
    color: shellPalette.text,
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '800',
  },
  featureBody: {
    color: shellPalette.textSoft,
    fontSize: 15,
    lineHeight: 22,
  },
  stillFree: {
    color: shellPalette.textSoft,
    fontSize: 14,
    lineHeight: 20,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: shellPalette.border,
  },
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  statusLine: {
    color: shellPalette.text,
    fontSize: 15.5,
    lineHeight: 22,
  },
  buttons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  loading: {
    alignItems: 'flex-start',
    gap: 10,
  },
  muted: {
    color: shellPalette.textSoft,
    fontSize: 14,
    lineHeight: 20,
  },
  plan: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: shellPalette.border,
    backgroundColor: shellPalette.panelMuted,
    padding: 16,
    gap: 8,
  },
  planName: {
    color: shellPalette.textSoft,
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  planPrice: {
    color: shellPalette.text,
    fontSize: 24,
    lineHeight: 29,
    fontWeight: '900',
  },
  trial: {
    gap: 6,
    paddingTop: 2,
  },
  terms: {
    color: shellPalette.textSoft,
    fontSize: 13,
    lineHeight: 19,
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
    fontSize: 15,
    fontWeight: '700',
  },
});
