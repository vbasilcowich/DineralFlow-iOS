import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { usePathname, useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LanguageSwitcher } from '@/components/language-switcher';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Text } from '@/components/ui/text';
import { DOCK_MAX_FONT_SCALE, shellPalette } from '@/constants/shell';
import { useCopy } from '@/lib/copy';

type DockItemProps = {
  label: string;
  hint: string;
  icon: ComponentProps<typeof IconSymbol>['name'];
  active: boolean;
  onPress: () => void;
  testID: string;
};

function DockItem({ label, hint, icon, active, onPress, testID }: DockItemProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [styles.item, active && styles.itemActive, pressed && styles.itemPressed]}>
      <IconSymbol name={icon} size={19} color={active ? shellPalette.accentStrong : shellPalette.textSoft} />
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.85}
        maxFontSizeMultiplier={DOCK_MAX_FONT_SCALE}
        style={[styles.itemLabel, active && styles.itemLabelActive]}>
        {label}
      </Text>
    </Pressable>
  );
}

// The bar at the bottom of every screen: the three places of the app and the
// language switch.
export function FloatingAppDock() {
  const pathname = usePathname();
  const router = useRouter();
  const copy = useCopy();
  const insets = useSafeAreaInsets();
  const onHome = pathname === '/' || pathname === '/index';
  const onMethod = pathname.startsWith('/method');
  const onPremium = pathname.startsWith('/paywall');
  // The reading is always the bottom of the stack, so going to it means
  // going back to it, with whatever was on top removed.
  const goHome = () => {
    if (!onHome) {
      router.dismissTo('/');
    }
  };
  // The other two places open on top of the reading. From anywhere else the
  // reader goes back to the one already open underneath or, when there is
  // none, it takes the place of the screen on top. Either way the stack does
  // not grow with every press and no screen is open twice.
  const open = (href: Href, alreadyThere: boolean) => {
    if (alreadyThere) {
      return;
    }
    if (onHome) {
      router.push(href);
    } else {
      router.dismissTo(href);
    }
  };

  return (
    <View style={[styles.layer, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      <View style={styles.bar}>
        <DockItem
          label={copy.dock.home}
          hint={copy.dock.homeHint}
          icon="chart.bar.fill"
          active={onHome}
          onPress={goHome}
          testID="dock-home-button"
        />
        <DockItem
          label={copy.dock.method}
          hint={copy.dock.methodHint}
          icon="book.fill"
          active={onMethod}
          onPress={() => open('/method', onMethod)}
          testID="dock-method-button"
        />
        <DockItem
          label={copy.dock.premium}
          hint={copy.dock.premiumHint}
          icon="star.fill"
          active={onPremium}
          onPress={() => open('/paywall', onPremium)}
          testID="dock-premium-button"
        />
        <LanguageSwitcher />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: {
    backgroundColor: shellPalette.bg,
    paddingTop: 8,
    paddingHorizontal: 14,
  },
  bar: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 6,
    padding: 6,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: shellPalette.border,
    backgroundColor: shellPalette.panel,
    shadowColor: 'rgba(27,39,61,0.16)',
    shadowOpacity: 1,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
  },
  item: {
    flex: 1,
    minWidth: 0,
    minHeight: 52,
    paddingHorizontal: 4,
    paddingVertical: 6,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  itemActive: {
    backgroundColor: shellPalette.accentSoft,
  },
  itemPressed: {
    opacity: 0.8,
  },
  itemLabel: {
    color: shellPalette.textSoft,
    fontSize: 11.5,
    fontWeight: '700',
  },
  itemLabelActive: {
    color: shellPalette.accentStrong,
  },
});
