import type { ReactElement, ReactNode } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View, type RefreshControlProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  NARROW_CONTENT_MAX_WIDTH,
  shellPalette,
  WIDE_CONTENT_MAX_WIDTH,
  WIDE_LAYOUT_MIN_WIDTH,
} from '@/constants/shell';

// True on an iPad (also in landscape and in the wider Split View sizes).
export function useWideLayout(): boolean {
  return useWindowDimensions().width >= WIDE_LAYOUT_MIN_WIDTH;
}

type ScreenProps = {
  children: ReactNode;
  refreshControl?: ReactElement<RefreshControlProps>;
  // Keeps a text screen at reading width even on an iPad.
  readingWidth?: boolean;
};

// The scrolling frame every screen shares: it clears the status bar and the
// sensor housing, centres the content and caps its width.
export function Screen({ children, refreshControl, readingWidth = false }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const isWide = useWideLayout();
  const maxWidth = isWide && !readingWidth ? WIDE_CONTENT_MAX_WIDTH : isWide ? 720 : NARROW_CONTENT_MAX_WIDTH;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        {
          maxWidth,
          paddingTop: insets.top + 16,
          paddingLeft: Math.max(insets.left, isWide ? 24 : 18),
          paddingRight: Math.max(insets.right, isWide ? 24 : 18),
        },
      ]}
      showsVerticalScrollIndicator={false}
      refreshControl={refreshControl}>
      {children}
    </ScrollView>
  );
}

type ColumnsProps = {
  primary: ReactNode;
  secondary: ReactNode;
};

// Two columns side by side on a wide window, one after the other on a phone.
export function Columns({ primary, secondary }: ColumnsProps) {
  const isWide = useWideLayout();

  if (!isWide) {
    return (
      <View style={styles.stack}>
        {primary}
        {secondary}
      </View>
    );
  }

  return (
    <View style={styles.columns}>
      <View style={styles.column}>{primary}</View>
      <View style={styles.column}>{secondary}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: shellPalette.bg,
  },
  content: {
    width: '100%',
    alignSelf: 'center',
    paddingBottom: 28,
    gap: 18,
  },
  stack: {
    gap: 18,
  },
  columns: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 18,
  },
  column: {
    flex: 1,
    minWidth: 0,
    gap: 18,
  },
});
