import { render, screen } from '@testing-library/react-native';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { StyleSheet, type TextStyle } from 'react-native';

import { Text, TEXT_ROOM } from '@/components/ui/text';

const root = join(__dirname, '..');

function bottomPadding(style: TextStyle): number {
  render(<Text style={style}>text</Text>);
  const padding = StyleSheet.flatten(screen.getByText('text').props.style).paddingBottom;
  screen.unmount();
  return padding as number;
}

describe('the text of the app', () => {
  it('leaves room under every text, so iOS never clips its last line', () => {
    // React Native can make the frame of a text a ten-thousandth of a point too
    // short. A padding that is not a whole number of pixels makes it round up.
    expect(bottomPadding({ fontSize: 14, lineHeight: 20 })).toBeCloseTo(TEXT_ROOM);

    // Not a whole pixel at 2x (iPad) nor at 3x (iPhone), or it would do nothing.
    expect(Number.isInteger(TEXT_ROOM * 2)).toBe(false);
    expect(Number.isInteger(TEXT_ROOM * 3)).toBe(false);
  });

  it('adds the room to the padding a text asks for itself, however it asks', () => {
    expect(bottomPadding({ paddingBottom: 4 })).toBeCloseTo(4 + TEXT_ROOM);
    expect(bottomPadding({ paddingVertical: 6 })).toBeCloseTo(6 + TEXT_ROOM);
    expect(bottomPadding({ padding: 8 })).toBeCloseTo(8 + TEXT_ROOM);
    // The most specific one is the one iOS would have used.
    expect(bottomPadding({ padding: 8, paddingVertical: 6, paddingBottom: 4 })).toBeCloseTo(4 + TEXT_ROOM);
  });

  it('is otherwise the text of React Native: same style, same props', () => {
    render(
      <Text accessibilityRole="header" numberOfLines={2} style={[{ color: '#123456' }, { fontSize: 20 }]} testID="title">
        Title
      </Text>,
    );
    const title = screen.getByRole('header', { name: 'Title' });

    expect(title.props.testID).toBe('title');
    expect(title.props.numberOfLines).toBe(2);
    expect(StyleSheet.flatten(title.props.style)).toMatchObject({ color: '#123456', fontSize: 20 });
  });

  it('is the only text the screens and components use', () => {
    const offenders: string[] = [];

    for (const folder of ['app', 'components']) {
      for (const entry of readdirSync(join(root, folder), { recursive: true }).map(String)) {
        const file = join(folder, entry);
        if (!file.endsWith('.tsx') || file === join('components', 'ui', 'text.tsx')) {
          continue;
        }
        const source = readFileSync(join(root, file), 'utf8');
        const fromReactNative = /import\s*(?:type\s*)?\{([^}]*)\}\s*from\s*'react-native'/g;
        for (const match of source.matchAll(fromReactNative)) {
          const names = match[1].split(',').map((name) => name.trim().split(/\s+as\s+/)[0]);
          if (names.includes('Text')) {
            offenders.push(file);
          }
        }
      }
    }

    expect(offenders).toEqual([]);
  });
});
