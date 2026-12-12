import { StyleSheet, Text as NativeText, type TextProps } from 'react-native';

// Under every text, a sliver of room that is not a whole number of pixels on
// any iPhone or iPad, so its frame is always rounded up.
export const TEXT_ROOM = 0.4;

// The text of the whole app: React Native's `Text` with that room under it.
//
// React Native (0.81, new architecture) measures a text, rounds its frame to
// whole pixels and then lays the text out again inside that frame to draw it.
// Its layout engine keeps sizes in single precision, so far down a long screen
// a frame that should be exactly as tall as its lines can come out a
// ten-thousandth of a point short. iOS then finds that the last line does not
// fit and, instead of wrapping, clips what is left onto the line before: a
// sentence stops in the middle of a word, with an empty line under it. Which
// text it hits depends on the device, the language and the figures of the day.
//
// With the room, every frame has at least a tenth of a point to spare.
export function Text({ style, ...props }: TextProps) {
  const flat = StyleSheet.flatten(style);
  // Whatever padding the text asks for itself stays, with the room on top.
  const own = flat?.paddingBottom ?? flat?.paddingVertical ?? flat?.padding;
  const paddingBottom = (typeof own === 'number' ? own : 0) + TEXT_ROOM;

  return <NativeText {...props} style={[style, { paddingBottom }]} />;
}
