/** A view's status line (#719): a message after an action, its two lines of room kept, read as a live region. */
import React from 'react';
import {StyleSheet, Text} from 'react-native';
import renderer, {act, ReactTestRenderer} from 'react-test-renderer';
import {metrics, STATUS_LINES, StatusLine} from '../src';

function line(text?: string) {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = renderer.create(<StatusLine text={text} />);
  });
  return tree.root.findByType(Text);
}

describe('StatusLine (#719)', () => {
  it('shows the message after an action, read as a polite live region', () => {
    const shown = line('Rotated. Undo puts it back.');
    expect(shown.props.children).toBe('Rotated. Undo puts it back.');
    expect(shown.props.accessibilityLiveRegion).toBe('polite');
  });

  it('keeps its room before the first action, so nothing under it moves', () => {
    const empty = StyleSheet.flatten(line().props.style);
    const shown = StyleSheet.flatten(line('Rotated.').props.style);
    expect(line().props.children).toBe('');
    // Two lines of room, as the owner chose (D174 B, #719).
    expect(STATUS_LINES).toBe(2);
    expect(empty.minHeight).toBe(metrics.statusLineHeight * STATUS_LINES);
    expect(empty.lineHeight).toBe(metrics.statusLineHeight);
    expect(shown.minHeight).toBe(empty.minHeight);
  });

  it('never cuts a message', () => {
    expect(line('Rotated.').props.numberOfLines).toBeUndefined();
  });
});
