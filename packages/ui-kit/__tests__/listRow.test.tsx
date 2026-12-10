/** The native Value row, «English ›» (#779): a value at the row's trailing edge, before its control. */
import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import renderer, {act, ReactTestRenderer} from 'react-test-renderer';
import {Chevron, ListRow, metrics, shared} from '../src';
import {screenBreaks} from '../src/screenBreaks';

function render(element: React.JSX.Element): ReactTestRenderer {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = renderer.create(element);
  });
  return tree;
}

test('a row keeps rowPadding above and below its texts, inside its fixed height (#790)', () => {
  const tree = render(<ListRow title="Verify Sync" subtitle="A result of three lines or more" onPress={() => {}} />);
  const row = tree.root.findAll(n => n.props.accessibilityRole === 'button' && typeof n.props.onPress === 'function')[0];
  expect(StyleSheet.flatten(row.props.style)).toMatchObject({minHeight: metrics.rowHeight});
  expect(StyleSheet.flatten(row.props.style).paddingVertical).toBeUndefined();
  const texts = tree.root.find(n => n.type === View && StyleSheet.flatten(n.props.style)?.paddingVertical === metrics.rowPadding);
  expect(texts.findAllByType(Text).map(t => t.props.children)).toContain('A result of three lines or more');
});

describe('ListRow with a value (#779)', () => {
  it('draws the value before the control, markGap from it, in the subtitle size, and reads it after the title', () => {
    const onPress = jest.fn();
    const tree = render(<ListRow title="Language" value="English" trailing={<Chevron />} onPress={onPress} />);
    const value = tree.root.findAllByType(Text).find(t => t.props.children === 'English')!;
    expect(value.props.style).toEqual(expect.arrayContaining([shared.subtitle]));
    // The value and the › share one box whose gap is the native 26 px, the value first.
    const box = tree.root.find(n => n.type === View && n.props.style?.gap === metrics.markGap);
    expect(React.Children.toArray(box.props.children).map(child => (child as React.ReactElement).type)).toEqual([Text, Chevron]);
    expect(box.findAllByType(Text)).toContain(value);
    const button = tree.root.findAll(n => n.props.accessibilityRole === 'button' && typeof n.props.onPress === 'function')[0];
    expect(button.props.accessibilityLabel).toBe('Language, English');
    expect(screenBreaks(tree.root)).toEqual([]);
  });

  it('keeps the subtitle under the title, and says it after the value', () => {
    const tree = render(<ListRow title="Todoist" subtitle="The sign-in did not read" value="Connected" onPress={() => {}} />);
    const button = tree.root.findAll(n => n.props.accessibilityRole === 'button' && typeof n.props.onPress === 'function')[0];
    expect(button.props.accessibilityLabel).toBe('Todoist, Connected, The sign-in did not read');
  });

  it('cuts a long value on one line and keeps the title its room (#779)', () => {
    const address = `sample.tester.with.a.long.address@example.com`;
    const tree = render(<ListRow title="Todoist" value={address} onPress={() => {}} />);
    const value = tree.root.findAllByType(Text).find(t => t.props.children === address)!;
    expect(value.props.numberOfLines).toBe(1);
    expect(StyleSheet.flatten(value.props.style).flexShrink).toBe(1);
    const title = tree.root.findAllByType(Text).find(t => t.props.children === 'Todoist')!;
    expect(StyleSheet.flatten(title.parent!.props.style).minWidth).toBe('40%');
  });
});
