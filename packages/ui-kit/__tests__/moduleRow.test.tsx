/** A module's own row (#774): switch, status line and thin bar in one fixed-height row. */
import React from 'react';
import {StyleSheet, Text} from 'react-native';
import renderer, {act, ReactTestRenderer} from 'react-test-renderer';
import {metrics, MODULE_BAR_ID, MODULE_ROW_ID, ModuleRow} from '../src';
import type {ModuleRowProps} from '../src';
import {screenBreaks} from '../src/screenBreaks';

const LONG = 'On, but not running: the calendar service refused the sign-in again, so nothing was sent or read since the last pass.';

const STATES: Record<string, Omit<ModuleRowProps, 'onChange' | 'title'>> = {
  off: {value: false, status: 'Syncs your Todoist tasks with the tablet.'},
  idle: {value: true, status: 'Synced today at 14:02, no changes.'},
  running: {value: true, status: 'Sending 12 of 40 tasks to Todoist.', progress: {done: 12, total: 40}},
  counting: {value: true, status: 'Reading tasks from Todoist.', progress: {done: 3}},
  failed: {value: true, status: LONG},
  needs: {value: true, status: 'On, but not running: no internet connection.'},
  empty: {value: true, status: ''},
  disabled: {value: false, status: 'Loading…', disabled: true},
};

function mount(props: Omit<ModuleRowProps, 'onChange' | 'title'>, onChange = jest.fn()): ReactTestRenderer {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = renderer.create(<ModuleRow title="Sync To-Do" onChange={onChange} {...props} />);
  });
  return tree;
}

const rowOf = (tree: ReactTestRenderer) => tree.root.find(node => node.props.testID === MODULE_ROW_ID && node.props.accessibilityRole === 'switch');

describe('ModuleRow (#774)', () => {
  it.each(Object.keys(STATES))('keeps the native row height in the %s state, its switch shown', name => {
    const tree = mount(STATES[name]);
    const row = rowOf(tree);
    expect(StyleSheet.flatten(row.props.style).height).toBe(metrics.rowHeight);
    expect(tree.root.findAll(node => node.props.testID === 'switch-knob')).not.toHaveLength(0);
    expect(screenBreaks(tree.root)).toEqual([]);
  });

  it('speaks as the switch by its title, checked or not, with its status as the hint', () => {
    const row = rowOf(mount(STATES.needs));
    expect(row.props.accessibilityLabel).toBe('Sync To-Do');
    expect(row.props.accessibilityState).toEqual({checked: true, disabled: false});
    expect(row.props.accessibilityHint).toBe('On, but not running: no internet connection.');
    expect(rowOf(mount(STATES.off)).props.accessibilityState).toEqual({checked: false, disabled: false});
  });

  it('says its state in at most two lines, a polite live region, cut at their end when long', () => {
    const status = mount(STATES.failed).root.findAllByType(Text)[1];
    expect(status.props.children).toBe(LONG);
    expect(status.props.accessibilityLiveRegion).toBe('polite');
    expect(status.props.numberOfLines).toBe(2);
  });

  it('shows the bar only while the count has a total, and reads the count as the row value', () => {
    const running = mount(STATES.running);
    expect(running.root.findAll(node => node.props.testID === MODULE_BAR_ID && typeof node.type === 'string')).toHaveLength(1);
    expect(rowOf(running).props.accessibilityValue).toEqual({min: 0, max: 40, now: 12});
    for (const name of ['idle', 'counting', 'failed', 'off']) {
      const tree = mount(STATES[name]);
      expect(tree.root.findAll(node => node.props.testID === MODULE_BAR_ID)).toHaveLength(0);
      expect(rowOf(tree).props.accessibilityValue).toBeUndefined();
    }
  });

  it('fills the bar by the share done, never past the end', () => {
    const fill = (done: number, total: number) => {
      const bar = mount({value: true, status: 'Sending.', progress: {done, total}}).root.find(
        node => node.props.testID === MODULE_BAR_ID && typeof node.type === 'string',
      );
      return StyleSheet.flatten(bar.children[0] && typeof bar.children[0] !== 'string' ? bar.children[0].props.style : {}).width;
    };
    expect(fill(12, 40)).toBe('30%');
    expect(fill(50, 40)).toBe('100%');
    expect(fill(0, 0)).toBe('100%');
  });

  it('turns on a press anywhere on the row, and not while disabled', () => {
    const onChange = jest.fn();
    const off = rowOf(mount(STATES.off, onChange));
    act(() => off.props.onPress());
    expect(onChange).toHaveBeenCalledWith(true);
    const disabled = rowOf(mount(STATES.disabled));
    expect(disabled.props.disabled).toBe(true);
    expect(disabled.props.accessibilityState).toEqual({checked: false, disabled: true});
  });

  it('keeps the status line room while it is empty', () => {
    const status = mount(STATES.empty).root.findAllByType(Text)[1];
    expect(StyleSheet.flatten(status.props.style).minHeight).toBe(metrics.statusLineHeight);
  });
});
