/**
 * The destructive row action (#296, #670): the host's dialog asks first, and when it cannot show,
 * the row asks itself with Cancel beside the action, so the action is never done unasked nor lost.
 */
import React from 'react';
import renderer, {act, ReactTestRenderer} from 'react-test-renderer';
import {ConfirmedRow} from '../src';
import type {ConfirmAsk} from '../src';
import {CANCEL_TEXT} from '../src/controlsCopy';

function render(ask: ConfirmAsk, onConfirm: () => void, onAskFailed?: (detail: string) => void) {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      <ConfirmedRow
        title="Mac"
        label="Remove"
        accessibilityLabel="Remove Mac"
        question="Remove Mac?"
        yes="Remove"
        onConfirm={onConfirm}
        ask={ask}
        onAskFailed={onAskFailed}
      />,
    );
  });
  return tree;
}

const press = async (tree: ReactTestRenderer, label: string) => {
  const found = tree.root.findAll(
    node => node.props.accessibilityLabel === label && typeof node.props.onPress === 'function',
  );
  await act(async () => found[0].props.onPress());
};

test('the action runs only once the dialog answers yes', async () => {
  const onConfirm = jest.fn();
  const no = render(async () => ({ok: true, value: false}), onConfirm);
  await press(no, 'Remove Mac');
  expect(onConfirm).not.toHaveBeenCalled();
  const yes = render(async () => ({ok: true, value: true}), onConfirm);
  await press(yes, 'Remove Mac');
  expect(onConfirm).toHaveBeenCalledTimes(1);
});

test('a dialog that cannot show asks in the row, with Cancel, and reports why', async () => {
  const onConfirm = jest.fn();
  const failed = jest.fn();
  const tree = render(async () => ({ok: false, code: -1, message: 'no window'}), onConfirm, failed);
  await press(tree, 'Remove Mac');
  expect(failed).toHaveBeenCalledWith('-1 no window');
  expect(onConfirm).not.toHaveBeenCalled();
  await press(tree, CANCEL_TEXT);
  expect(onConfirm).not.toHaveBeenCalled();
  await press(tree, 'Remove Mac');
  // The in-row action keeps the accessibility label of the row's own button.
  await press(tree, 'Remove Mac');
  expect(onConfirm).toHaveBeenCalledTimes(1);
});
