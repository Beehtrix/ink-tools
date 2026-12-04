/**
 * An editor's history (#719, the Image Editing design's version 6.5): Revert, Undo and Redo, in that
 * order, as one rounded group with the segmented tabs' outline, corners and height, so it sits on
 * the tab row beside them, each step one width. A step that is empty is off as every ui-kit control
 * that cannot act (#233): its word in the context grey inside a dashed grey outline, the tablet's own
 * dotted Undo that cannot run (docs/research/2026-12-supernote-native-ui.md › Icon style), and no
 * tap; the screen reader hears it as disabled. «Revert» is spoken as «Revert to Original».
 * shortcut: each step is its word alone; the design's glyph over the word waits for drawn undo and
 * redo marks in `marks.tsx`, add them when Image Editing composes the pill (#672).
 */
import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {REDO_TEXT, REVERT_LABEL, REVERT_TEXT, UNDO_TEXT} from './controlsCopy';
import {metrics} from './metrics';
import {segmentGroup} from './segmentGroup';
import {shared} from './styles';

export type HistoryPillProps = {
  onRevert: () => void;
  onUndo: () => void;
  onRedo: () => void;
  /** Whether each step has something to act on; an empty step is off. */
  canRevert: boolean;
  canUndo: boolean;
  canRedo: boolean;
};

/** The `nativeID` of the group, which tests and the render rules find it by. */
export const HISTORY_PILL_ID = 'history-pill';

type Step = {text: string; label: string; onPress: () => void; enabled: boolean};

export function HistoryPill({onRevert, onUndo, onRedo, canRevert, canUndo, canRedo}: HistoryPillProps): React.JSX.Element {
  const steps: Step[] = [
    {text: REVERT_TEXT, label: REVERT_LABEL, onPress: onRevert, enabled: canRevert},
    {text: UNDO_TEXT, label: UNDO_TEXT, onPress: onUndo, enabled: canUndo},
    {text: REDO_TEXT, label: REDO_TEXT, onPress: onRedo, enabled: canRedo},
  ];
  return (
    <View nativeID={HISTORY_PILL_ID} style={segmentGroup.group}>
      {steps.map((step, index) => (
        <Pressable
          key={step.text}
          accessibilityRole="button"
          accessibilityLabel={step.label}
          accessibilityState={{disabled: !step.enabled}}
          disabled={!step.enabled}
          style={[segmentGroup.segment, styles.segment, index > 0 && segmentGroup.divider]}
          onPress={step.onPress}>
          {({pressed}) => (
            <>
              <Text numberOfLines={1} style={[shared.text, segmentGroup.label, !step.enabled && shared.disabledText]}>
                {step.text}
              </Text>
              {!step.enabled && <View testID="off-outline" style={styles.offOutline} />}
              {pressed && <View testID="press-bar" style={segmentGroup.pressBar} />}
            </>
          )}
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  // One width for every step, the small button's, so the tabs beside the pill keep the rest of the row.
  segment: {width: metrics.smallButtonWidth, paddingHorizontal: metrics.controlPadding / 2},
  // The off step's dashed outline, inside the segment so the group's own outline stays whole (#233).
  offOutline: {
    ...StyleSheet.absoluteFillObject,
    margin: metrics.controlPadding / 2,
    borderWidth: metrics.border,
    borderStyle: 'dashed',
    borderColor: metrics.context,
    borderRadius: metrics.selectionRadius,
  },
});
