import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { IconSymbol } from '@/components/ui/icon-symbol';
import { Text } from '@/components/ui/text';
import { shellPalette } from '@/constants/shell';
import type { Tone } from '@/lib/reading-format';

// The small set of building blocks every screen is made of.

const TONES: Record<Tone, { backgroundColor: string; borderColor: string; textColor: string }> = {
  accent: {
    backgroundColor: shellPalette.accentSoft,
    borderColor: 'rgba(62,157,120,0.18)',
    textColor: shellPalette.accentStrong,
  },
  info: {
    backgroundColor: 'rgba(90,136,229,0.12)',
    borderColor: 'rgba(90,136,229,0.18)',
    textColor: '#3D68C4',
  },
  success: {
    backgroundColor: 'rgba(52,165,111,0.12)',
    borderColor: 'rgba(52,165,111,0.18)',
    textColor: shellPalette.accentStrong,
  },
  warning: {
    backgroundColor: 'rgba(231,163,75,0.16)',
    borderColor: 'rgba(231,163,75,0.24)',
    textColor: '#9A6418',
  },
  danger: {
    backgroundColor: 'rgba(213,100,104,0.14)',
    borderColor: 'rgba(213,100,104,0.20)',
    textColor: '#A9444A',
  },
  soft: {
    backgroundColor: shellPalette.panelMuted,
    borderColor: shellPalette.border,
    textColor: shellPalette.textSoft,
  },
};

type PillProps = {
  label: string;
  tone?: Tone;
  // For pills drawn on a dark card.
  onDark?: boolean;
};

export function Pill({ label, tone = 'soft', onDark = false }: PillProps) {
  const toneStyle = TONES[tone];

  return (
    <View
      style={[
        styles.pill,
        onDark
          ? styles.pillOnDark
          : { backgroundColor: toneStyle.backgroundColor, borderColor: toneStyle.borderColor },
      ]}>
      <Text style={[styles.pillText, { color: onDark ? shellPalette.contrastText : toneStyle.textColor }]}>
        {label}
      </Text>
    </View>
  );
}

type SectionCardProps = {
  eyebrow?: string;
  title?: string;
  body?: string;
  children?: ReactNode;
  testID?: string;
};

export function SectionCard({ eyebrow, title, body, children, testID }: SectionCardProps) {
  return (
    <View style={styles.sectionCard} testID={testID}>
      {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
      {title ? (
        <Text accessibilityRole="header" style={styles.sectionTitle}>
          {title}
        </Text>
      ) : null}
      {body ? <Text style={styles.sectionBody}>{body}</Text> : null}
      {children}
    </View>
  );
}

type ActionButtonProps = {
  label: string;
  onPress: () => void;
  icon?: 'arrow.right' | 'arrow.clockwise' | 'chevron.left' | 'lock.fill' | 'arrow.up.right';
  variant?: 'primary' | 'secondary';
  disabled?: boolean;
  // Makes the button as wide as its container.
  stretch?: boolean;
  accessibilityHint?: string;
  testID?: string;
};

export function ActionButton({
  label,
  onPress,
  icon,
  variant = 'secondary',
  disabled = false,
  stretch = false,
  accessibilityHint,
  testID,
}: ActionButtonProps) {
  const isPrimary = variant === 'primary';
  const color = isPrimary ? shellPalette.contrastText : shellPalette.text;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.actionButton,
        isPrimary ? styles.actionPrimary : styles.actionSecondary,
        stretch && styles.actionStretch,
        disabled && styles.actionDisabled,
        pressed && !disabled && styles.actionPressed,
      ]}>
      {icon ? <IconSymbol name={icon} size={17} color={color} /> : null}
      <Text style={[styles.actionLabel, { color }]}>{label}</Text>
    </Pressable>
  );
}

type NoticeProps = {
  title?: string;
  body: string;
  tone?: 'info' | 'warning' | 'danger' | 'success';
  children?: ReactNode;
  testID?: string;
};

// A short message about the state of what is on screen.
export function Notice({ title, body, tone = 'info', children, testID }: NoticeProps) {
  const toneStyle = TONES[tone];

  return (
    <View
      accessibilityRole="alert"
      testID={testID}
      style={[styles.notice, { backgroundColor: toneStyle.backgroundColor, borderColor: toneStyle.borderColor }]}>
      {title ? <Text style={[styles.noticeTitle, { color: toneStyle.textColor }]}>{title}</Text> : null}
      <Text style={styles.noticeBody}>{body}</Text>
      {children}
    </View>
  );
}

type StatTileProps = {
  label: string;
  value: string;
  detail?: string;
  testID?: string;
};

// A figure with its label, used in rows of two or three.
export function StatTile({ label, value, detail, testID }: StatTileProps) {
  return (
    <View style={styles.statTile} testID={testID}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
      {detail ? <Text style={styles.statDetail}>{detail}</Text> : null}
    </View>
  );
}

export function BulletList({ items, muted = false }: { items: string[]; muted?: boolean }) {
  return (
    <View style={styles.bulletList}>
      {items.map((item, index) => (
        // Two sentences can be identical, so the position is part of the key.
        <View key={`${index}-${item}`} style={styles.bulletRow}>
          <View style={[styles.bulletDot, muted && styles.bulletDotMuted]} />
          <Text style={[styles.bulletText, muted && styles.bulletTextMuted]}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderWidth: 1,
    alignSelf: 'flex-start',
    maxWidth: '100%',
  },
  pillOnDark: {
    backgroundColor: 'rgba(245,248,251,0.14)',
    borderColor: 'rgba(245,248,251,0.20)',
  },
  pillText: {
    fontSize: 12,
    fontWeight: '700',
    flexShrink: 1,
  },
  sectionCard: {
    borderRadius: 24,
    backgroundColor: shellPalette.panel,
    borderWidth: 1,
    borderColor: shellPalette.border,
    padding: 20,
    gap: 12,
    shadowColor: shellPalette.shadow,
    shadowOpacity: 1,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 5 },
  },
  eyebrow: {
    color: shellPalette.accentStrong,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  sectionTitle: {
    color: shellPalette.text,
    fontSize: 21,
    lineHeight: 26,
    fontWeight: '800',
  },
  sectionBody: {
    color: shellPalette.textSoft,
    fontSize: 15,
    lineHeight: 22,
  },
  actionButton: {
    minHeight: 48,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 16,
    borderWidth: 1,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    maxWidth: '100%',
  },
  actionStretch: {
    alignSelf: 'stretch',
  },
  actionPrimary: {
    backgroundColor: shellPalette.accentStrong,
    borderColor: 'rgba(45,126,97,0.24)',
  },
  actionSecondary: {
    backgroundColor: shellPalette.panelMuted,
    borderColor: shellPalette.border,
  },
  actionPressed: {
    opacity: 0.86,
    transform: [{ scale: 0.98 }],
  },
  actionDisabled: {
    opacity: 0.5,
  },
  actionLabel: {
    fontSize: 15,
    fontWeight: '700',
    flexShrink: 1,
    textAlign: 'center',
  },
  notice: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 8,
  },
  noticeTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  noticeBody: {
    color: shellPalette.text,
    fontSize: 14.5,
    lineHeight: 21,
  },
  statTile: {
    flex: 1,
    minWidth: 120,
    padding: 14,
    borderRadius: 16,
    backgroundColor: shellPalette.panelMuted,
    borderWidth: 1,
    borderColor: shellPalette.border,
    gap: 4,
  },
  statLabel: {
    color: shellPalette.textSoft,
    fontSize: 12.5,
    fontWeight: '700',
  },
  statValue: {
    color: shellPalette.text,
    fontSize: 22,
    lineHeight: 27,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  statDetail: {
    color: shellPalette.textSoft,
    fontSize: 12.5,
    lineHeight: 17,
  },
  bulletList: {
    gap: 10,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  bulletDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 8,
    backgroundColor: shellPalette.accent,
  },
  bulletDotMuted: {
    backgroundColor: shellPalette.textMuted,
  },
  bulletText: {
    flex: 1,
    color: shellPalette.text,
    fontSize: 15,
    lineHeight: 22,
  },
  bulletTextMuted: {
    color: shellPalette.textSoft,
    fontSize: 14,
    lineHeight: 20,
  },
});
