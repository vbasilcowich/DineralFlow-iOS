import AsyncStorage from '@react-native-async-storage/async-storage';
import { render } from '@testing-library/react-native';
import { act, fireEvent, renderRouter, screen, within } from 'expo-router/testing-library';
import { ScrollView, StyleSheet, Text as NativeText } from 'react-native';
import * as SafeArea from 'react-native-safe-area-context';

import { Screen } from '@/components/screen';
import { Text, TEXT_ROOM } from '@/components/ui/text';
import { DOCK_MAX_FONT_SCALE } from '@/constants/shell';
import { COPY } from '@/lib/copy';
import { WELCOME_STORAGE_KEY } from '@/lib/welcome';

import { API_BASE_URL, mockApi, READING_EN, setEnv } from './support/harness';

// Things that were only found by running the app on a device: what VoiceOver
// says, what a large text size does to the fixed bar, and where the screen
// starts and ends up. They run the real router over the real `app/` folder.

// Every icon becomes a plain view that keeps the props the app gave it.
jest.mock('expo-symbols', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { SymbolView: (props: object) => createElement(View, { ...props, testID: 'icon' }) };
});

type Element = ReturnType<typeof screen.getByTestId>;

async function openApp(initialUrl = '/', { firstLaunch = false } = {}) {
  if (!firstLaunch) {
    await AsyncStorage.setItem(WELCOME_STORAGE_KEY, '2026-12-01T09:00:00.000Z');
  }
  mockApi();
  const app = renderRouter('./app', { initialUrl });
  await act(async () => {});
  return app;
}

async function press(element: Element) {
  fireEvent.press(element);
  await act(async () => {});
}

const allIcons = () => screen.queryAllByTestId('icon', { includeHiddenElements: true });

// iOS builds the spoken name of a button from everything inside it, the name
// of an SF Symbol included ("questionmark.circle, What does this mean?"), and
// reads an icon that stands alone as an image. So every icon must be hidden,
// and whatever is pressed around it must say its own name.
function iconProblems(): string[] {
  const problems: string[] = [];

  for (const icon of allIcons()) {
    if (icon.props.accessibilityElementsHidden !== true || icon.props.importantForAccessibility !== 'no-hide-descendants') {
      problems.push(`the icon ${icon.props.name} is not hidden from VoiceOver`);
    }
    for (let node = icon.parent; node; node = node.parent) {
      if (typeof node.type === 'string' && node.props.accessible === true) {
        const name: unknown = node.props.accessibilityLabel;
        if (typeof name !== 'string' || name.trim() === '') {
          problems.push(`${node.props.testID ?? node.props.accessibilityRole} holds the icon ${icon.props.name} and has no name of its own`);
        }
        break;
      }
    }
  }

  return problems;
}

describe('what the app is like to use, beyond what it shows', () => {
  const original = {
    api: process.env.EXPO_PUBLIC_API_BASE_URL,
    billing: process.env.EXPO_PUBLIC_BILLING_PROVIDER,
  };

  beforeEach(async () => {
    setEnv('EXPO_PUBLIC_API_BASE_URL', API_BASE_URL);
    // The development driver: a reader who can subscribe without being charged.
    setEnv('EXPO_PUBLIC_BILLING_PROVIDER', 'mock');
    jest.clearAllMocks();
    await AsyncStorage.clear();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    setEnv('EXPO_PUBLIC_API_BASE_URL', original.api);
    setEnv('EXPO_PUBLIC_BILLING_PROVIDER', original.billing);
  });

  it('never lets VoiceOver read the name of an icon, on any screen', async () => {
    await openApp('/', { firstLaunch: true });

    // The three pages of the introduction.
    for (const page of COPY.en.welcome.pages) {
      expect(screen.getByRole('header', { name: page.title })).toBeOnTheScreen();
      expect(allIcons().length).toBeGreaterThan(0);
      expect(iconProblems()).toEqual([]);
      await press(screen.getByTestId('welcome-next'));
    }

    // The reading of someone who has not subscribed, with a note open.
    expect(await screen.findByTestId('regime-hero')).toBeOnTheScreen();
    await press(screen.getByTestId('explain-hero'));
    expect(screen.getByTestId('explain-hero')).toBeExpanded();
    expect(allIcons().length).toBeGreaterThan(8);
    expect(iconProblems()).toEqual([]);

    // The Premium screen, before and after subscribing.
    await press(screen.getByTestId('dock-premium-button'));
    expect(await screen.findByTestId('paywall-buy-monthly')).toBeOnTheScreen();
    expect(iconProblems()).toEqual([]);
    await press(screen.getByTestId('paywall-buy-monthly'));
    expect(await screen.findByTestId('paywall-active')).toBeOnTheScreen();
    expect(iconProblems()).toEqual([]);

    // The reading with every detail open, and the two text screens.
    await press(screen.getByTestId('dock-home-button'));
    expect(await screen.findByTestId('signals-card')).toBeOnTheScreen();
    expect(iconProblems()).toEqual([]);
    await press(screen.getByTestId('dock-method-button'));
    expect(screen.getByTestId('back-button')).toBeOnTheScreen();
    expect(iconProblems()).toEqual([]);
    await press(screen.getByTestId('dock-premium-button'));
    await press(screen.getByTestId('paywall-open-terms'));
    expect(screen.getByRole('header', { name: COPY.en.legal.terms.title })).toBeOnTheScreen();
    expect(iconProblems()).toEqual([]);
  });

  it('names the button that opens a note with its own words', async () => {
    await openApp();
    const toggle = await screen.findByTestId('explain-hero');

    expect(toggle.props.accessibilityLabel).toBe(COPY.en.explain.show);
    await press(toggle);
    expect(screen.getByTestId('explain-hero').props.accessibilityLabel).toBe(COPY.en.explain.hide);
  });

  it('says everything a source row shows, since the whole row is one link', async () => {
    await openApp();
    expect(await screen.findByTestId('sources-card')).toBeOnTheScreen();

    for (const source of READING_EN.sources) {
      const row = screen.getByTestId(`source-${source.key}`);
      const name: string = row.props.accessibilityLabel;
      const shown = within(row)
        .getAllByText(/./)
        .map((node) => String(node.props.children));

      // The name, who publishes it, how often and the date of its latest data.
      expect(shown.length).toBeGreaterThanOrEqual(4);
      for (const text of shown) {
        expect(name).toContain(text);
      }
      // "U.S. Treasury" followed by a second full stop is read as a stutter.
      expect(name).not.toContain('..');
    }
  });

  it('keeps the labels of the bottom bar from outgrowing it at large text sizes', async () => {
    await openApp();
    await screen.findByTestId('regime-hero');
    const { dock } = COPY.en;

    for (const [testID, label] of [
      ['dock-home-button', dock.home],
      ['dock-method-button', dock.method],
      ['dock-premium-button', dock.premium],
      ['language-es', 'ES'],
      ['language-en', 'EN'],
    ] as const) {
      const text = within(screen.getByTestId(testID)).getByText(label);

      expect(text.props.maxFontSizeMultiplier).toBe(DOCK_MAX_FONT_SCALE);
      expect(text.props.numberOfLines).toBe(1);
    }
    // Everything else follows the reader's text size without a limit.
    expect(screen.getByRole('header', { name: COPY.en.home.title }).props.maxFontSizeMultiplier).toBeUndefined();
  });

  it('keeps the last page of the introduction where the others were, with nothing left to skip', async () => {
    await openApp('/', { firstLaunch: true });
    await press(screen.getByTestId('welcome-next'));
    expect(screen.getByRole('button', { name: COPY.en.welcome.skip })).toBeEnabled();
    await press(screen.getByTestId('welcome-next'));

    // The button still takes up its place, so the text above does not jump,
    // but it can be neither seen, nor heard, nor pressed.
    expect(screen.queryByRole('button', { name: COPY.en.welcome.skip })).toBeNull();
    const skip = screen.getByTestId('welcome-skip', { includeHiddenElements: true });
    expect(skip).toBeDisabled();
    await press(skip);
    expect(screen.getByTestId('welcome')).toBeOnTheScreen();
    expect(await AsyncStorage.getItem(WELCOME_STORAGE_KEY)).toBeNull();
  });

  it('gives every text on the screen room for its last line', async () => {
    await openApp();
    expect(await screen.findByTestId('sources-card')).toBeOnTheScreen();
    await press(screen.getByTestId('explain-hero'));

    // On an iPhone 17 Pro Max, in Spanish, one sentence of "Keep in mind" lost
    // its last word: its frame was 59.99988 points tall and needed 60.
    const texts = screen.UNSAFE_getAllByType(NativeText);
    expect(texts.length).toBeGreaterThan(60);
    for (const text of texts) {
      const padding = Number(StyleSheet.flatten(text.props.style)?.paddingBottom ?? 0);

      expect(padding % 1).toBeCloseTo(TEXT_ROOM);
    }
  });

  it('goes back to the top of the Premium screen when there is news about a purchase', async () => {
    const scrollTo = jest.spyOn(ScrollView.prototype, 'scrollTo').mockImplementation(() => {});
    await openApp('/paywall');
    expect(await screen.findByTestId('paywall-buy-monthly')).toBeOnTheScreen();
    // Opening the screen moves nothing.
    expect(scrollTo).not.toHaveBeenCalled();

    // The plans are at the bottom and the message appears at the top.
    await press(screen.getByTestId('paywall-buy-monthly'));

    expect(await screen.findByTestId('paywall-notice')).toBeOnTheScreen();
    expect(scrollTo).toHaveBeenCalledWith({ y: 0, animated: true });
  });
});

describe('the frame every screen shares', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('starts below the status bar, so nothing scrolls under the clock', () => {
    jest.spyOn(SafeArea, 'useSafeAreaInsets').mockReturnValue({ top: 59, bottom: 34, left: 0, right: 0 });
    render(
      <Screen>
        <Text>content</Text>
      </Screen>,
    );

    const scroll = screen.UNSAFE_getByType(ScrollView);
    const frame = screen.getByTestId('screen-frame');

    // The inset belongs to the frame. Inside it, the content only keeps its
    // own margin, whatever the device.
    expect(StyleSheet.flatten(frame.props.style).paddingTop).toBe(59);
    expect(StyleSheet.flatten(scroll.props.contentContainerStyle).paddingTop).toBe(16);
  });
});
