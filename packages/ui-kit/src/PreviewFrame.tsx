/**
 * The one frame of a Settings preview (#776, packages/ui-kit/README.md › Layout): the native 2 px
 * ink border around what a setting will look like, under a grey «Preview» caption, so a sample never
 * reads as a real item of the page. The plugin draws only the content; a task title is a
 * `TaskPreview`, the To-Do app's ring before its title (native-catalog.md › To-Do list).
 *
 * The frame and its samples do not act: no part is a button, and the caption names the frame for a
 * screen reader.
 */
import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {PREVIEW_TEXT} from './controlsCopy';
import {metrics} from './metrics';
import {shared} from './styles';

/** The `nativeID` of the frame, which tests and the render rules find it by (#776). */
export const PREVIEW_FRAME_ID = 'preview-frame';

export type PreviewFrameProps = {
  /** What the setting will look like, drawn by the plugin. */
  children: React.ReactNode;
};

export function PreviewFrame({children}: PreviewFrameProps): React.JSX.Element {
  return (
    <View nativeID={PREVIEW_FRAME_ID} testID={PREVIEW_FRAME_ID} accessibilityLabel={PREVIEW_TEXT} style={styles.frame}>
      <Text accessibilityRole="header" style={shared.heading}>
        {PREVIEW_TEXT}
      </Text>
      {children}
    </View>
  );
}

/**
 * One sample task as the tablet's To-Do list shows it: the open task's ring, then its title on one
 * line, cut at its end when it is longer than the frame, as the list cuts it.
 */
export function TaskPreview({title}: {title: string}): React.JSX.Element {
  return (
    <View style={styles.task}>
      <View importantForAccessibility="no-hide-descendants" testID="task-ring" style={styles.ring} />
      <Text style={[shared.text, styles.title]} numberOfLines={1}>
        {title}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    ...shared.outline,
    paddingHorizontal: metrics.controlPadding,
    paddingVertical: metrics.controlGap / 2,
    gap: metrics.controlGap / 2,
  },
  task: {flexDirection: 'row', alignItems: 'center', gap: metrics.taskRingGap},
  ring: {
    width: metrics.taskRing,
    height: metrics.taskRing,
    borderRadius: metrics.taskRing / 2,
    borderWidth: metrics.markStroke,
    borderColor: metrics.ink,
  },
  title: {flex: 1},
});
