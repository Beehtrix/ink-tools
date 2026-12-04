/**
 * A view's one status line (#719, the Image Editing design's version 6.5): after every action it
 * says what happened and how to take it back, such as «Rotated. Undo puts it back.», in the row
 * title's size and ink. It keeps `STATUS_LINES` lines of room, empty or not, so a message never
 * moves the controls under it on the e-ink screen; the screen reader reads each new message as a
 * polite live region. A message is one short sentence or two, which fits that room on the Nomad.
 */
import React from 'react';
import {Text} from 'react-native';
import {shared} from './styles';

export type StatusLineProps = {
  /** The message, or nothing before the first action: the room stays either way. */
  text?: string;
};

/** The `nativeID` of the line, which tests and the render rules find it by. */
export const STATUS_LINE_ID = 'status-line';

export function StatusLine({text}: StatusLineProps): React.JSX.Element {
  return (
    <Text nativeID={STATUS_LINE_ID} accessibilityLiveRegion="polite" style={[shared.text, shared.statusLine]}>
      {text ?? ''}
    </Text>
  );
}
