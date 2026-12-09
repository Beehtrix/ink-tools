/**
 * A module's own row (#774, packages/ui-kit/README.md › Layout): its on/off switch, a status line
 * that says its state in one plain sentence, and a thin progress bar while a pass has a count, all
 * inside one row of the native fixed `rowHeight`. The row keeps that height in every state (off, on
 * and idle, running, failed, needing something), so a pass never moves the page, and its switch
 * always shows. It replaces the Settings footer: a module's state is said in its own row.
 *
 * As a `SwitchRow`, a press anywhere on the row turns it, and the row speaks as the switch, by its
 * title (#554). The status line is a polite live region, so a new state is read without moving the
 * focus; the count is the row's value, and the words carry it too, so the bar is never the only cue.
 */
import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {LIST_ROW_ID} from './ListRow';
import {metrics} from './metrics';
import {ProgressTrack} from './ProgressBar';
import {shared} from './styles';
import {Switch} from './Switch';

/** The `testID` of every module row and of its bar, which tests find them by (#774). */
export const MODULE_ROW_ID = 'module-row';
export const MODULE_BAR_ID = 'module-bar';

export type ModuleRowProps = {
  /** The module's switch, such as «Sync To-Do». */
  title: string;
  value: boolean;
  onChange: (value: boolean) => void;
  /**
   * The module's state in one plain sentence, such as «On, but not running: no internet
   * connection.»; at most two lines, as the native row's text, cut at the end of the second, so the
   * row keeps its height. A longer reason opens the module's page or goes to the log.
   */
  status: string;
  /** A running pass's count; the bar shows only while the count has a total. */
  progress?: {done: number; total?: number};
  disabled?: boolean;
};

export function ModuleRow({title, value, onChange, status, progress, disabled = false}: ModuleRowProps): React.JSX.Element {
  const total = progress?.total;
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={title}
      accessibilityHint={status}
      accessibilityState={{checked: value, disabled}}
      accessibilityValue={progress && total !== undefined ? {min: 0, max: total, now: Math.min(progress.done, total)} : undefined}
      disabled={disabled}
      nativeID={LIST_ROW_ID}
      testID={MODULE_ROW_ID}
      style={styles.row}
      onPress={() => onChange(!value)}>
      <View style={styles.texts}>
        <Text style={[shared.text, disabled && shared.disabledText]} numberOfLines={1}>
          {title}
        </Text>
        <Text accessibilityLiveRegion="polite" style={[shared.hint, styles.status]} numberOfLines={2}>
          {status}
        </Text>
        {progress && total !== undefined && (
          <View style={styles.bar}>
            <ProgressTrack done={progress.done} total={total} thin testID={MODULE_BAR_ID} />
          </View>
        )}
      </View>
      <Switch value={value} disabled={disabled} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: metrics.controlGap,
    // One height in every state: the native row's, never more (#272, #774).
    height: metrics.rowHeight,
    minWidth: metrics.touchTarget,
  },
  // The full row's height, the title and status centred in it as a ListRow's.
  texts: {flex: 1, alignSelf: 'stretch', justifyContent: 'center'},
  // The line's room is kept while it is empty, so an idle row and a failed one centre alike.
  status: {minHeight: metrics.statusLineHeight},
  // The bar takes room only while it shows, so an idle row centres as a ListRow (#774); the row's
  // fixed height holds the title, two status lines and the bar (render rule «module row»).
  bar: {marginTop: metrics.controlGap / 2},
});
