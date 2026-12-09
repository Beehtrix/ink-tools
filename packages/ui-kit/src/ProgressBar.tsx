/**
 * A long task's step and how far it got (#675): the step in words, such as «Sending to Google,
 * 12 of 40», and, when the count has a total, a bar: an ink outline filled with ink up to the share
 * done. The words carry the count, so the bar is never the only cue. The screen reader reads the
 * step words as the label and the count as the value, and is not told of each new count: a live
 * region on a label that changes every second would talk over the reader (#675). A `ProgressSlot`
 * holds the bar's place while no pass runs, so the surface never resizes. Static: it redraws only
 * when its caller passes a new count.
 * shortcut: the bar takes the switch track's height and stroke, the one filled shape native Settings
 * shows, until a device round measures a native progress bar.
 */
import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {metrics} from './metrics';
import {shared} from './styles';

export type ProgressBarProps = {
  /** The step and its count in words, as shown. */
  label: string;
  /** The step in words with no count, which the screen reader reads as the label; defaults to `label`. */
  step?: string;
  done: number;
  /** Absent while the step does not know its size: the words show alone, with no bar. */
  total?: number;
};

/** The share done, from 0 to 1; a step of no items is done. */
export const shareDone = (done: number, total: number) =>
  total > 0 ? Math.min(1, Math.max(0, done / total)) : 1;

export function ProgressBar({label, step, done, total}: ProgressBarProps): React.JSX.Element {
  const known = total !== undefined;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={step ?? label}
      accessibilityValue={known ? {min: 0, max: total, now: Math.min(done, total)} : {text: label}}
      style={styles.box}
      testID="progress-bar">
      <Text style={shared.text}>{label}</Text>
      {known && <ProgressTrack done={done} total={total} testID="progress-track" />}
    </View>
  );
}

/**
 * The bar alone: an ink outline filled with ink up to the share done. `thin` is the bar inside a
 * module's row, `moduleBar` high (#774); otherwise the switch track's height.
 */
export function ProgressTrack({done, total, thin = false, testID}: {done: number; total: number; thin?: boolean; testID?: string}): React.JSX.Element {
  return (
    <View style={[styles.track, thin && styles.thin]} testID={testID}>
      <View style={[styles.fill, {width: `${shareDone(done, total) * 100}%`}]} testID="progress-fill" />
    </View>
  );
}

/**
 * The progress area's fixed place: as tall as the words and the bar, present while no pass runs, so
 * a paged form below it never moves between the pages of a pass (#675).
 */
export function ProgressSlot({progress}: {progress?: ProgressBarProps}): React.JSX.Element {
  return (
    <View style={styles.slot} testID="progress-slot">
      {progress && <ProgressBar {...progress} />}
    </View>
  );
}

const styles = StyleSheet.create({
  slot: {height: metrics.statusLineHeight + metrics.controlGap + metrics.switchHeight},
  box: {gap: metrics.controlGap},
  track: {
    height: metrics.switchHeight,
    borderWidth: metrics.markStroke,
    borderColor: metrics.ink,
    backgroundColor: metrics.paper,
  },
  thin: {height: metrics.moduleBar, borderWidth: metrics.border},
  fill: {height: '100%', backgroundColor: metrics.ink},
});
