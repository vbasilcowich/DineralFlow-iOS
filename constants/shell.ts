export const shellPalette = {
  bg: '#F4F1EB',
  panel: '#FFFFFF',
  panelSoft: '#EEF2F0',
  panelMuted: '#F7F8FA',
  border: 'rgba(28, 41, 56, 0.09)',
  text: '#172233',
  textSoft: '#58667B',
  textMuted: '#8592A3',
  accent: '#3E9D78',
  accentStrong: '#2D7E61',
  accentSoft: '#D9F0E5',
  success: '#34A56F',
  warning: '#E7A34B',
  danger: '#D56468',
  info: '#5A88E5',
  contrast: '#1F2A3A',
  contrastSoft: '#2D3A4D',
  contrastText: '#F5F8FB',
  shadow: 'rgba(20, 31, 46, 0.10)',
} as const;

// One colour per market regime, dark enough for white text on top.
export const regimePalette = {
  risk_on: '#276F55',
  mixed: '#1F2A3A',
  risk_off: '#8C3A44',
} as const;

// From this window width up (an iPad, or a large phone on its side) screens
// lay their content out in two columns.
export const WIDE_LAYOUT_MIN_WIDTH = 700;
export const NARROW_CONTENT_MAX_WIDTH = 560;
export const WIDE_CONTENT_MAX_WIDTH = 1080;

// The bar at the bottom has a fixed width for each label, like a tab bar of
// the system. Its text grows with the reader's text size only this far, so it
// never ends up cut to "Rea…".
export const DOCK_MAX_FONT_SCALE = 1.2;
