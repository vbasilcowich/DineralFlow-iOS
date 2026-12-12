import { StyleSheet, View } from 'react-native';

import { ActionButton } from '@/components/shell';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Text } from '@/components/ui/text';
import { shellPalette } from '@/constants/shell';
import { useCopy } from '@/lib/copy';
import type { PremiumFeature } from '@/lib/monetization';

type PremiumLockProps = {
  feature: PremiumFeature;
  onOpenPaywall: (feature: PremiumFeature) => void;
};

// Says plainly what Premium adds at this point of the screen, once.
export function PremiumLock({ feature, onOpenPaywall }: PremiumLockProps) {
  const copy = useCopy();
  const text = copy.locked[feature];

  return (
    <View style={styles.card} testID={`premium-lock-${feature}`}>
      <View style={styles.header}>
        <IconSymbol name="lock.fill" size={16} color={shellPalette.accentStrong} />
        <Text style={styles.eyebrow}>{copy.common.premium}</Text>
      </View>
      <Text style={styles.title}>{text.title}</Text>
      <Text style={styles.body}>{text.body}</Text>
      <ActionButton
        label={copy.locked.cta}
        icon="arrow.right"
        variant="primary"
        onPress={() => onOpenPaywall(feature)}
        testID={`premium-lock-${feature}-cta`}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 24,
    backgroundColor: shellPalette.accentSoft,
    borderWidth: 1,
    borderColor: 'rgba(62,157,120,0.22)',
    padding: 20,
    gap: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  eyebrow: {
    color: shellPalette.accentStrong,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  title: {
    color: shellPalette.text,
    fontSize: 19,
    lineHeight: 24,
    fontWeight: '800',
  },
  body: {
    color: shellPalette.text,
    fontSize: 15,
    lineHeight: 22,
  },
});
