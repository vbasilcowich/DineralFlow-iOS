import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/shell';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Text } from '@/components/ui/text';
import { NARROW_CONTENT_MAX_WIDTH, shellPalette } from '@/constants/shell';
import { useCopy } from '@/lib/copy';
import { useWelcome } from '@/lib/welcome';

const PAGE_ICONS = ['chart.bar.fill', 'questionmark.circle', 'hand.raised.fill'] as const;

// The introduction, drawn over the whole app the first time it is opened.
export function WelcomeOverlay() {
  const { isPending, isVisible } = useWelcome();

  // Until the device has answered, the app stays covered, so a new reader
  // never sees the reading flash before the introduction.
  if (isPending) {
    return <View style={styles.cover} testID="welcome-pending" />;
  }
  // The pages are mounted afresh each time, so they always start at the first.
  return isVisible ? <WelcomePages /> : null;
}

function WelcomePages() {
  const copy = useCopy();
  const insets = useSafeAreaInsets();
  const { close } = useWelcome();
  const [index, setIndex] = useState(0);
  const { pages } = copy.welcome;
  const page = pages[index];
  const isLast = index === pages.length - 1;

  return (
    <View accessibilityViewIsModal style={styles.cover} testID="welcome">
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 32, paddingBottom: insets.bottom + 24 },
        ]}
        showsVerticalScrollIndicator={false}>
        <View style={styles.page}>
          <View style={styles.icon}>
            <IconSymbol name={PAGE_ICONS[index] ?? PAGE_ICONS[0]} size={34} color={shellPalette.accentStrong} />
          </View>
          <Text accessibilityRole="header" style={styles.title} testID="welcome-title">
            {page.title}
          </Text>
          <Text style={styles.body}>{page.body}</Text>
        </View>

        <View style={styles.footer}>
          <View
            accessible
            accessibilityLabel={copy.welcome.step(index + 1, pages.length)}
            style={styles.dots}
            testID="welcome-step">
            {pages.map((item, position) => (
              <View key={item.title} style={[styles.dot, position === index && styles.dotActive]} />
            ))}
          </View>
          <ActionButton
            label={isLast ? copy.welcome.start : copy.welcome.next}
            icon="arrow.right"
            variant="primary"
            stretch
            onPress={() => (isLast ? close() : setIndex(index + 1))}
            testID="welcome-next"
          />
          {/* On the last page the button stays, unseen, so the text above does not jump. */}
          <View
            accessibilityElementsHidden={isLast}
            importantForAccessibility={isLast ? 'no-hide-descendants' : 'auto'}
            style={isLast && styles.unseen}>
            <ActionButton
              label={copy.welcome.skip}
              stretch
              disabled={isLast}
              onPress={close}
              testID="welcome-skip"
            />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  cover: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: shellPalette.bg,
  },
  content: {
    flexGrow: 1,
    width: '100%',
    maxWidth: NARROW_CONTENT_MAX_WIDTH,
    alignSelf: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    gap: 32,
  },
  page: {
    flexGrow: 1,
    justifyContent: 'center',
    gap: 16,
  },
  icon: {
    width: 68,
    height: 68,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: shellPalette.accentSoft,
  },
  title: {
    color: shellPalette.text,
    fontSize: 32,
    lineHeight: 38,
    fontWeight: '900',
  },
  body: {
    color: shellPalette.text,
    fontSize: 18,
    lineHeight: 27,
  },
  footer: {
    gap: 12,
  },
  unseen: {
    opacity: 0,
  },
  dots: {
    flexDirection: 'row',
    alignSelf: 'center',
    gap: 8,
    paddingBottom: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: shellPalette.border,
  },
  dotActive: {
    width: 22,
    backgroundColor: shellPalette.accentStrong,
  },
});
