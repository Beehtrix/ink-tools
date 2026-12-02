/**
 * The Storage group of a plugin's Settings (#645): each place's size, a place that could not be read
 * never shown as 0 KB, and the Free row only for rebuildable space, asked first, then measured again.
 */
import React from 'react';
import renderer, {act, ReactTestRenderer} from 'react-test-renderer';
import {Text} from 'react-native';
import {sizeText, StorageGroup} from '../src';
import type {ConfirmAsk, StorageFree, StorageMeasure, StorageShownItem} from '../src';

const yes: ConfirmAsk = async () => ({ok: true, value: true});

async function render(measure: StorageMeasure, free: StorageFree, log = jest.fn()) {
  let tree!: ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(<StorageGroup tool="Sample Tool" measure={measure} free={free} ask={yes} log={log} />);
  });
  return tree;
}

const texts = (tree: ReactTestRenderer) =>
  tree.root.findAllByType(Text).map(node => [node.props.children].flat().join(''));

const freeButton = (tree: ReactTestRenderer) =>
  tree.root.findAll(node => String(node.props.accessibilityLabel ?? '').startsWith('Free ') && typeof node.props.onPress === 'function');

test('sizes read as kilobytes below 1 MB and megabytes with one decimal from it', () => {
  expect(sizeText(0)).toBe('0 KB');
  expect(sizeText(9 * 1024 + 200)).toBe('10 KB');
  expect(sizeText(56 * 1024 * 1024 + 300 * 1024)).toBe('56.3 MB');
});

test('each place shows its size and the total; an unread place says so, never 0 KB, and logs why', async () => {
  const log = jest.fn();
  const items: StorageShownItem[] = [
    {label: 'Settings', rebuildable: false, bytes: 2048},
    {label: 'Downloads', rebuildable: true, failure: 'IO: denied'},
  ];
  const tree = await render(async () => ({items}), async () => ({ok: true, value: {freedBytes: 0}}), log);
  const shown = texts(tree);
  expect(shown).toEqual(expect.arrayContaining(['Settings', '2 KB', 'Downloads', 'Not measured; the reason is in the log', 'Sample Tool keeps at least 2 KB on the tablet; one place was not measured.']));
  expect(shown).not.toContain('0 KB');
  expect(log).toHaveBeenCalledWith('storage: Downloads: IO: denied');
  // Nothing rebuildable was measured, so there is nothing to free.
  expect(freeButton(tree)).toHaveLength(0);
});

test('Free asks, frees only through its action, then measures again', async () => {
  let cache = 3 * 1024;
  const measure = jest.fn(async () => ({
    items: [
      {label: 'Settings', rebuildable: false, bytes: 1024},
      {label: 'Cache', rebuildable: true, bytes: cache},
    ] as StorageShownItem[],
  }));
  const free = jest.fn(async () => {
    cache = 0;
    return {ok: true as const, value: {freedBytes: 3 * 1024}};
  });
  const tree = await render(measure, free);
  expect(texts(tree)).toContain('3 KB, made again when needed. Keeps settings.');
  await act(async () => freeButton(tree)[0].props.onPress());
  expect(free).toHaveBeenCalledTimes(1);
  expect(measure).toHaveBeenCalledTimes(2);
  expect(texts(tree)).toContain('Sample Tool keeps 1 KB on the tablet.');
  expect(freeButton(tree)).toHaveLength(0);
});

test('a failed free says so under the group and logs the reason', async () => {
  const log = jest.fn();
  const items: StorageShownItem[] = [{label: 'Cache', rebuildable: true, bytes: 4096}];
  const tree = await render(async () => ({items}), async () => ({ok: false, message: 'IO: busy'}), log);
  await act(async () => freeButton(tree)[0].props.onPress());
  expect(texts(tree)).toContain('Some space was not freed; the reason is in the log.');
  expect(log).toHaveBeenCalledWith('storage: free failed: IO: busy');
});

test('the Free row names every kept place in one list', async () => {
  const items: StorageShownItem[] = [
    {label: 'Settings', rebuildable: false, bytes: 1024},
    {label: 'Collection', rebuildable: false, bytes: 1024},
    {label: 'Stickers', rebuildable: false, bytes: 1024},
    {label: 'Thumbnails', rebuildable: true, bytes: 2048},
  ];
  const tree = await render(async () => ({items}), async () => ({ok: true, value: {freedBytes: 0}}));
  expect(texts(tree)).toContain('2 KB, made again when needed. Keeps settings, collection and stickers.');
});
