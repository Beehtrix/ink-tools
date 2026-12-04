/**
 * A view's one status line (#719, the Image Editing design's version 6.5): after every action it
 * says what happened and how to take it back, such as «Rotated. Undo puts it back.», in the row
 * title's size and ink. It keeps one line of room, as #719's Task asks, empty or not, so a message
 * never moves the controls under it on the e-ink screen; the screen reader reads each new message as
 * a polite live region. A message is one short sentence or two that fits one line on the Nomad.
 * The plugins' older status lines keep `shared.statusLine`'s two lines for their failure sentences
 * until the owner chooses one room for both (the card on #719).
 */
import React from 'react';
import {StyleSheet, Text} from 'react-native';
import {metrics} from './metrics';
import {shared} from './styles';

export type StatusLineProps = {
  /** The message, or nothing before the first action: the room stays either way. */
  text?: string;
};

/** The `nativeID` of the line, which tests find it by. */
export const STATUS_LINE_ID = 'status-line';

export function StatusLine({text}: StatusLineProps): React.JSX.Element {
  return (
    <Text nativeID={STATUS_LINE_ID} accessibilityLiveRegion="polite" style={[shared.text, styles.line]}>
      {text ?? ''}
    </Text>
  );
}

const styles = StyleSheet.create({
  line: {lineHeight: metrics.statusLineHeight, minHeight: metrics.statusLineHeight},
});
