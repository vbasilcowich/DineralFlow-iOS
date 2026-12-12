import { useEffect, useRef, type ReactElement, type ReactNode } from 'react';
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
  // A message shown at the top about something the reader has just done lower
  // down. When one appears, the screen goes back up to it.
  messageAtTop?: unknown;
};

// The scrolling frame every screen shares: it centres the content and caps its
// width. The frame itself starts below the status bar and the sensor housing,
// so what scrolls up is cut off there instead of passing under the clock.
export function Screen({ children, refreshControl, readingWidth = false, messageAtTop }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const isWide = useWideLayout();
  const maxWidth = isWide && !readingWidth ? WIDE_CONTENT_MAX_WIDTH : isWide ? 720 : NARROW_CONTENT_MAX_WIDTH;
  const scroll = useRef<ScrollView>(null);

  useEffect(() => {
    if (messageAtTop) {
      scroll.current?.scrollTo({ y: 0, animated: true });
    }
  }, [messageAtTop]);

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]} testID="screen-frame">
      <ScrollView
        ref={scroll}
        contentContainerStyle={[
          styles.content,
          {
            maxWidth,
            paddingLeft: Math.max(insets.left, isWide ? 24 : 18),
            paddingRight: Math.max(insets.right, isWide ? 24 : 18),
          },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={refreshControl}>
        {children}
      </ScrollView>
    </View>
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
    paddingTop: 16,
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
