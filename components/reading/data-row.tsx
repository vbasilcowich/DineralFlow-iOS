import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { shellPalette } from '@/constants/shell';

type DataRowProps = {
  label: string;
  value: string;
  // A second, quieter figure next to the value (a change, for example).
  detail?: string;
  // A line under the label.
  note?: string | null;
  children?: ReactNode;
  testID?: string;
};

// One labelled figure in a list. Read by VoiceOver as a single sentence.
export function DataRow({ label, value, detail, note, children, testID }: DataRowProps) {
  return (
    <View style={styles.row} testID={testID}>
      <View
        accessible
        accessibilityLabel={[label, value, detail, note].filter(Boolean).join(', ')}
        style={styles.line}>
        <View style={styles.labelBlock}>
          <Text style={styles.label}>{label}</Text>
          {note ? <Text style={styles.note}>{note}</Text> : null}
        </View>
        <View style={styles.valueBlock}>
          <Text style={styles.value}>{value}</Text>
          {detail ? <Text style={styles.detail}>{detail}</Text> : null}
        </View>
      </View>
      {children}
    </View>
  );
}

export function RowGroup({ title, note, children }: { title?: string; note?: string; children: ReactNode }) {
  return (
    <View style={styles.group}>
      {title ? <Text style={styles.groupTitle}>{title}</Text> : null}
      {note ? <Text style={styles.groupNote}>{note}</Text> : null}
      <View>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingVertical: 11,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: shellPalette.border,
    gap: 8,
  },
  line: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  labelBlock: {
    flex: 1,
    gap: 2,
  },
  label: {
    color: shellPalette.text,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '600',
  },
  note: {
    color: shellPalette.textSoft,
    fontSize: 13,
    lineHeight: 18,
  },
  valueBlock: {
    alignItems: 'flex-end',
    gap: 2,
  },
  value: {
    color: shellPalette.text,
    fontSize: 16,
    lineHeight: 20,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  detail: {
    color: shellPalette.textSoft,
    fontSize: 13,
    lineHeight: 18,
    fontVariant: ['tabular-nums'],
  },
  group: {
    gap: 4,
  },
  groupTitle: {
    color: shellPalette.text,
    fontSize: 15,
    fontWeight: '800',
    paddingTop: 6,
  },
  groupNote: {
    color: shellPalette.textSoft,
    fontSize: 13,
    lineHeight: 18,
    paddingBottom: 4,
  },
});
