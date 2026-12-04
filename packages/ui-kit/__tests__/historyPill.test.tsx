/** An editor's history pill (#719): Revert, Undo and Redo in order, an empty step off. */
import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import renderer, {act, ReactTestRenderer} from 'react-test-renderer';
import {HistoryPill, metrics, shared} from '../src';

function mount(can: {revert: boolean; undo: boolean; redo: boolean}, pressed: string[] = []): ReactTestRenderer {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      <HistoryPill
        onRevert={() => pressed.push('revert')}
        onUndo={() => pressed.push('undo')}
        onRedo={() => pressed.push('redo')}
        canRevert={can.revert}
        canUndo={can.undo}
        canRedo={can.redo}
      />,
    );
  });
  return tree;
}

const steps = (tree: ReactTestRenderer) => tree.root.findAll(node => node.type === Pressable);

describe('HistoryPill (#719)', () => {
  it('shows Revert, Undo and Redo in that order, Revert spoken in full', () => {
    const found = steps(mount({revert: true, undo: true, redo: true}));
    expect(found.map(step => step.findByType(Text).props.children)).toEqual(['Revert', 'Undo', 'Redo']);
    expect(found.map(step => step.props.accessibilityLabel)).toEqual(['Revert to Original', 'Undo', 'Redo']);
    expect(found.every(step => step.props.accessibilityRole === 'button')).toBe(true);
  });

  it('turns an empty step off: grey word, no tap, spoken as disabled', () => {
    const pressed: string[] = [];
    const found = steps(mount({revert: true, undo: true, redo: false}, pressed));
    expect(found.map(step => step.props.disabled)).toEqual([false, false, true]);
    expect(found.map(step => step.props.accessibilityState.disabled)).toEqual([false, false, true]);
    const colours = found.map(step => StyleSheet.flatten(step.findByType(Text).props.style).color);
    expect(colours).toEqual([shared.text.color, shared.text.color, metrics.context]);
    // The off step alone wears the dashed grey outline, so it reads apart from the others at a glance.
    const outlines = found.map(step => step.findAll(node => node.props.testID === 'off-outline' && node.type === View));
    expect(outlines.map(hits => hits.length)).toEqual([0, 0, 1]);
    expect(StyleSheet.flatten(outlines[2][0].props.style)).toMatchObject({borderStyle: 'dashed', borderColor: metrics.context});
    act(() => {
      found[0].props.onPress();
      found[1].props.onPress();
    });
    expect(pressed).toEqual(['revert', 'undo']);
  });

  it('turns every step off with disabled, whatever each step could do (#719)', () => {
    let tree!: ReactTestRenderer;
    act(() => {
      tree = renderer.create(<HistoryPill onRevert={() => {}} onUndo={() => {}} onRedo={() => {}} canRevert canUndo canRedo disabled />);
    });
    expect(steps(tree).map(step => step.props.disabled)).toEqual([true, true, true]);
  });

  it('gives the three steps one width, whatever their words', () => {
    const widths = steps(mount({revert: true, undo: true, redo: true})).map(step => StyleSheet.flatten(step.props.style).width);
    expect(widths).toEqual([metrics.smallButtonWidth, metrics.smallButtonWidth, metrics.smallButtonWidth]);
  });

  it('shares the segmented tabs outline, corners and height', () => {
    const group = StyleSheet.flatten(mount({revert: false, undo: false, redo: false}).root.find(node => node.props.nativeID === 'history-pill').props.style);
    expect(group).toMatchObject({flexDirection: 'row', borderWidth: metrics.border, borderRadius: metrics.selectionRadius, minHeight: metrics.controlHeight, overflow: 'hidden'});
  });
});
