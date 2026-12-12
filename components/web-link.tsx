import { Pressable, StyleSheet } from 'react-native';

import { IconSymbol } from '@/components/ui/icon-symbol';
import { Text } from '@/components/ui/text';
import { shellPalette } from '@/constants/shell';
import { useCopy } from '@/lib/copy';
import { openWebPage } from '@/lib/links';

type WebLinkProps = {
  label: string;
  url: string;
  testID?: string;
};

// A text link to a page that opens in the browser, outside the app.
export function WebLink({ label, url, testID }: WebLinkProps) {
  const copy = useCopy();

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={label}
      accessibilityHint={copy.common.opensBrowser}
      onPress={() => openWebPage(url)}
      hitSlop={8}
      style={({ pressed }) => [styles.link, pressed && styles.pressed]}
      testID={testID}>
      <Text style={styles.text}>{label}</Text>
      <IconSymbol name="arrow.up.right" size={13} color={shellPalette.accentStrong} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  link: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
  },
  pressed: {
    opacity: 0.6,
  },
  text: {
    flexShrink: 1,
    color: shellPalette.accentStrong,
    fontSize: 14,
    fontWeight: '700',
  },
});
