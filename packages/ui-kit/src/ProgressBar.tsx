/**
 * A long task's step and how far it got (#675): the step in words, such as «Sending to Google,
 * 12 of 40», and, when the count has a total, a bar: an ink outline filled with ink up to the share
 * done. The words carry the count, so the bar is never the only cue, and the screen reader reads the
 * label and the value. Static: it redraws only when its caller passes a new count.
 * shortcut: the bar takes the switch track's height and stroke, the one filled shape native Settings
 * shows, until a device round measures a native progress bar.
 */
import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {metrics} from './metrics';
import {shared} from './styles';

export type ProgressBarProps = {
  /** The step and its count in words; also the label the screen reader reads. */
  label: string;
  done: number;
  /** Absent while the step does not know its size: the words show alone, with no bar. */
  total?: number;
};

/** The share done, from 0 to 1; a step of no items is done. */
export const shareDone = (done: number, total: number) =>
  total > 0 ? Math.min(1, Math.max(0, done / total)) : 1;

export function ProgressBar({label, done, total}: ProgressBarProps): React.JSX.Element {
  const known = total !== undefined;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={known ? {min: 0, max: total, now: Math.min(done, total)} : {text: label}}
      accessibilityLiveRegion="polite"
      style={styles.box}
      testID="progress-bar">
      <Text style={shared.text}>{label}</Text>
      {known && (
        <View style={styles.track} testID="progress-track">
          <View style={[styles.fill, {width: `${shareDone(done, total) * 100}%`}]} testID="progress-fill" />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {gap: metrics.controlGap},
  track: {
    height: metrics.switchHeight,
    borderWidth: metrics.markStroke,
    borderColor: metrics.ink,
    backgroundColor: metrics.paper,
  },
  fill: {height: '100%', backgroundColor: metrics.ink},
});
