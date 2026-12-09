/**
 * The Storage group of a plugin's Settings (#645): each place's size, a place that could not be read
 * never shown as 0 KB, its rows held while it measures, and the Free row, grey with nothing to free,
 * asked first in the plugin's words, then measured again.
 */
import React from 'react';
import renderer, {act, ReactTestRenderer} from 'react-test-renderer';
import {Text} from 'react-native';
import {sizeText, StorageGroup, useStorageGroup, useStorageSection} from '../src';
import {partsOf} from '../src/PagedList';
import {freeSpaceSubtitle} from '../src/controlsCopy';
import type {ConfirmAsk, StorageFree, StorageGroupProps, StorageMeasure, StorageSection, StorageShownItem} from '../src';

const yes: ConfirmAsk = async () => ({ok: true, value: true});
const freed: StorageFree = async () => ({ok: true, value: {freedBytes: 0}});

async function render(measure: StorageMeasure, free: StorageFree, log = jest.fn(), more: Partial<StorageGroupProps> = {}) {
  let tree!: ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(<StorageGroup tool="Sample Tool" measure={measure} free={free} ask={yes} log={log} {...more} />);
  });
  return tree;
}

const texts = (tree: ReactTestRenderer) =>
  tree.root.findAllByType(Text).map(node => [node.props.children].flat().join(''));

/** The Free buttons a press reaches: a grey one does not count. */
const freeButton = (tree: ReactTestRenderer) =>
  tree.root.findAll(
    node =>
      String(node.props.accessibilityLabel ?? '').startsWith('Free ') &&
      typeof node.props.onPress === 'function' &&
      node.props.disabled !== true,
  );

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
  const tree = await render(async () => ({items}), freed, log);
  const shown = texts(tree);
  expect(shown).toEqual(expect.arrayContaining(['Settings', '2 KB', 'Downloads', 'Not measured; the reason is in the log', 'Sample Tool keeps at least 2 KB on the tablet; one place was not measured.']));
  expect(shown).not.toContain('0 KB');
  expect(log).toHaveBeenCalledWith('storage: Downloads: IO: denied');
  // Nothing rebuildable was measured, so the Free row is grey.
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
  expect(texts(tree)).toContain('3 KB. It is made again when needed. Keeps settings.');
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

test('a free that throws says so too, never an unhandled rejection', async () => {
  const log = jest.fn();
  const items: StorageShownItem[] = [{label: 'Cache', rebuildable: true, bytes: 4096}];
  const tree = await render(async () => ({items}), () => Promise.reject(new Error('module gone')), log);
  await act(async () => freeButton(tree)[0].props.onPress());
  expect(texts(tree)).toContain('Some space was not freed; the reason is in the log.');
  expect(log).toHaveBeenCalledWith('storage: free failed: module gone');
});

test('the Free row names every kept place in one list', async () => {
  const items: StorageShownItem[] = [
    {label: 'Settings', rebuildable: false, bytes: 1024},
    {label: 'Collection', rebuildable: false, bytes: 1024},
    {label: 'Stickers', rebuildable: false, bytes: 1024},
    {label: 'Thumbnails', rebuildable: true, bytes: 2048},
  ];
  const tree = await render(async () => ({items}), freed);
  expect(texts(tree)).toContain('2 KB. It is made again when needed. Keeps settings, collection and stickers.');
});

test('the plugin says what Free removes, and an unread rebuildable place makes the size «at least»', async () => {
  const ask = jest.fn<ReturnType<ConfirmAsk>, Parameters<ConfirmAsk>>(async () => ({ok: true, value: false}));
  const items: StorageShownItem[] = [
    {label: 'Saved images', rebuildable: true, bytes: 2048},
    {label: 'Thumbnails', rebuildable: true, failure: 'IO: denied'},
  ];
  const removed = 'Saved images and thumbnails are downloaded again when you insert them.';
  const tree = await render(async () => ({items}), freed, jest.fn(), {removed, ask});
  expect(texts(tree)).toContain(`At least 2 KB. ${removed}`);
  await act(async () => freeButton(tree)[0].props.onPress());
  expect(ask.mock.calls[0][0]).toBe(`Free at least 2 KB? ${removed}`);
});

test('while it measures, each known place holds its row, so the page does not grow', async () => {
  const places = [
    {label: 'Settings', rebuildable: false},
    {label: 'Thumbnails', rebuildable: true},
  ];
  let tree!: ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <StorageGroup tool="Sample Tool" measure={() => new Promise(() => {})} free={freed} ask={yes} places={places} />,
    );
  });
  const shown = texts(tree);
  expect(shown).toEqual(expect.arrayContaining(['Settings', 'Thumbnails', 'Space That Can Be Freed']));
  expect(shown.filter(text => text === 'Measuring…').length).toBeGreaterThanOrEqual(3);
  expect(freeButton(tree)).toHaveLength(0);
});

test('a measure that throws keeps every known place, not measured, never «keeps 0 KB»', async () => {
  const log = jest.fn();
  const places = [
    {label: 'Settings', rebuildable: false},
    {label: 'Thumbnails', rebuildable: true},
  ];
  const tree = await render(() => Promise.reject(new Error('no module')), freed, log, {places});
  const shown = texts(tree);
  expect(shown.filter(text => text === 'Not measured; the reason is in the log').length).toBe(4);
  expect(shown.join(' ')).not.toContain('0 KB on the tablet');
  expect(log).toHaveBeenCalledWith('storage: not measured: no module');
});

it('gives a PagedColumn one part per row through useStorageGroup, so a long group splits over pages (#645)', async () => {
  const places = ['Settings', 'Downloads', 'Thumbnails'].map((label, i) => ({label, rebuildable: i > 0}));
  let element: React.ReactElement | null = null;
  function Column() {
    element = useStorageGroup({tool: 'Sample Tool', measure: () => new Promise(() => {}), free: freed, ask: yes, places});
    return null;
  }
  await act(async () => {
    renderer.create(<Column />);
  });
  // Three places and the Free row, each its own part; a StorageGroup element stays one part.
  expect(partsOf(element)).toHaveLength(4);
  expect(partsOf(<StorageGroup tool="Sample Tool" measure={() => new Promise(() => {})} free={freed} ask={yes} places={places} />)).toHaveLength(1);
});

it('leaves out its «Storage» caption inside a section that names it (#705)', async () => {
  const shown = async (captioned?: boolean) => {
    let tree!: ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(<StorageGroup tool="Sample Tool" measure={() => new Promise(() => {})} free={freed} ask={yes} captioned={captioned} />);
    });
    return tree.root.findAllByType(Text).filter(node => node.props.accessibilityRole === 'header').map(node => node.props.children);
  };
  expect(await shown()).toEqual(['Storage']);
  expect(await shown(false)).toEqual([]);
});

test("a Storage section's page rows show their places' total, and say so when one place is not read (#715)", async () => {
  let section!: StorageSection;
  function Probe(props: StorageGroupProps) {
    section = useStorageSection(props);
    return null;
  }
  const items: StorageShownItem[] = [
    {label: 'Downloads', rebuildable: true, bytes: 2048},
    {label: 'Thumbnails', rebuildable: true, bytes: 1024},
    {label: 'Settings', rebuildable: false, failure: 'IO: denied'},
  ];
  let measured!: (value: {items: StorageShownItem[]}) => void;
  await act(async () => {
    renderer.create(<Probe tool="Sample Tool" places={items.map(({label, rebuildable}) => ({label, rebuildable}))} measure={() => new Promise(done => (measured = done))} free={freed} ask={yes} log={jest.fn()} />);
  });
  expect(section.pages.map(page => page.value)).toEqual([undefined, undefined]);
  await act(async () => measured({items}));
  expect(section.pages.map(page => [page.key, page.value])).toEqual([
    ['freed', '3 KB'],
    ['kept', 'Not measured; the reason is in the log'],
  ]);
});

test('a kept list whose names hold «and» separates them with semicolons, so each reads as one item (#765)', () => {
  expect(freeSpaceSubtitle('1 KB', ['settings and sign-ins', 'sync state', 'shared files'])).toBe(
    '1 KB. It is made again when needed. Keeps settings and sign-ins; sync state; and shared files.',
  );
  expect(freeSpaceSubtitle('1 KB', ['settings', 'sync state', 'shared files'])).toBe(
    '1 KB. It is made again when needed. Keeps settings, sync state and shared files.',
  );
});
