/**
 * The native list row (#273): a title, an optional subtitle under it, a leading slot for the ✓
 * of a chosen item, an optional value at the trailing edge, «English ›» (the native Value row,
 * #779), and a trailing slot for its control (Chevron, Switch, Radio, an IconButton). A
 * row with `onPress` is one button, or one radio or switch with `control`; without it, only its
 * control acts. It has the native row's fixed
 * height and draws no line: `RowGroup` draws the line after each row (#272, #275).
 */
import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {metrics} from './metrics';
import {shared} from './styles';

/** The `nativeID` of every list row, which the render rules find rows by (#411). */
export const LIST_ROW_ID = 'list-row';

export type ListRowProps = {
  title: string;
  subtitle?: string;
  /** The current value, drawn before `trailing`, `markGap` from it, and spoken after the title (#779). */
  value?: string;
  leading?: React.ReactNode;
  trailing?: React.ReactNode;
  onPress?: () => void;
  /**
   * A pressable row that is one radio choice or one on/off setting (#554): it speaks as that
   * control, by this label, checked or not, and its trailing `Radio` or `Switch` only shows the
   * state. A disabled one does not act, and its title and subtitle take the disabled grey, as
   * its control does.
   */
  control?: {role: 'radio' | 'switch'; label: string; checked: boolean; disabled?: boolean};
};

export function ListRow({title, subtitle, value, leading, trailing, onPress, control}: ListRowProps): React.JSX.Element {
  const content = (
    <>
      {leading}
      <View style={[styles.texts, value !== undefined && styles.textsBesideValue]}>
        <Text style={[shared.text, control?.disabled && shared.disabledText]}>{title}</Text>
        {subtitle !== undefined && <Text style={[shared.subtitle, control?.disabled && shared.disabledText]}>{subtitle}</Text>}
      </View>
      {value === undefined ? (
        trailing
      ) : (
        <View style={styles.end}>
          <Text numberOfLines={1} style={[shared.subtitle, styles.value, control?.disabled && shared.disabledText]}>
            {value}
          </Text>
          {trailing}
        </View>
      )}
    </>
  );
  if (!onPress) {
    return (
      <View nativeID={LIST_ROW_ID} style={styles.row}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole={control?.role ?? 'button'}
      accessibilityLabel={control?.label ?? [title, value, subtitle].filter(text => text !== undefined).join(', ')}
      // The row's label hides the texts inside it, so a control row says its subtitle as the hint.
      accessibilityHint={control ? subtitle : undefined}
      accessibilityState={control ? {checked: control.checked, disabled: control.disabled} : undefined}
      disabled={control?.disabled}
      nativeID={LIST_ROW_ID}
      style={[styles.row, styles.target]}
      onPress={onPress}>
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: metrics.controlGap,
    // The native fixed height holds the touch target and two lines (#272). The padding sits inside
    // it, so it adds height only to a row of three lines or more, which then keeps its space above
    // the line under it, as a two-line row does (#790).
    minHeight: metrics.rowHeight,
    paddingVertical: metrics.rowPadding,
  },
  target: {minWidth: metrics.touchTarget},
  texts: {flex: 1},
  // A long value, such as an account's address, is cut at its end on one line and never takes the
  // title's room: the title keeps 40% of the row, wrapping inside it (#779).
  textsBesideValue: {minWidth: '40%'},
  value: {flexShrink: 1},
  // The native value sits 26 px before its › (packages/ui-kit/native-catalog.md › Value row).
  end: {flexDirection: 'row', alignItems: 'center', gap: metrics.markGap, flexShrink: 1},
});
