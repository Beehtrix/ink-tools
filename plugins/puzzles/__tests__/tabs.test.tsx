/** The game list's tabs (#665): each game under one tab, each tab with exactly its games, the last tab kept. */
import React from 'react';
import type {ReactTestInstance} from 'react-test-renderer';
import renderer, {act, ReactTestRenderer} from 'react-test-renderer';
import {ListRow, metrics} from '@ink-tools/ui-kit';
import {pressables} from '@ink-tools/ui-kit/problemTest';
import {THROWN_CODE} from '@ink-tools/sn-adapter/official';
import {copy} from '../src/copy';
import {GAMES} from '../src/games';
import {LIST_KEY, type KeptChoices} from '../src/play/kept';
import {CATEGORIES, type Category} from '../src/play/puzzle';
import {PuzzlesView, type PageReader} from '../src/PuzzlesView';
import {fakeKept, HERE} from '../testing/gameView';

const NO_PAGE: PageReader = {
  here: async () => ({ok: true, value: HERE}),
  codeOf: async () => ({ok: true, value: null}),
  log: () => {},
};
const GRANTED = {has: async () => ({ok: true as const, value: true}), request: async () => ({ok: true as const, value: 1}), log: () => {}};
const SPACE = async () => ({ok: true as const, value: 1024});

/** The owner's grouping (#665, Clarify): every game of the list by its tab, in the list's order. */
const EXPECTED: Record<Category, readonly string[]> = {
  logic: ['Jigsaw Sudoku', 'Sudoku', 'Killer Sudoku', 'Calcudoku', 'Futoshiki', 'Kakuro', 'Slitherlink', 'Bridges', 'Nonogram', 'Star Battle', 'Binairo', 'Hitori', 'Light Up'],
  words: ['Word Search', 'Fill-in', 'Codeword', 'Crossword', 'Arrowword'],
  mazes: ['Maze'],
  'two-players': ['Dots and Boxes', 'Gomoku', 'Ultimate Tic-Tac-Toe'],
};

async function mount(kept: KeptChoices) {
  let tree!: ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(<PuzzlesView close={() => {}} ports={GRANTED} pages={NO_PAGE} space={SPACE} kept={kept} />);
  });
  return tree;
}

const rows = (tree: ReactTestRenderer) => tree.root.findAllByType(ListRow).map(row => row.props.title);
const selectedTab = (tree: ReactTestRenderer) =>
  CATEGORIES.filter(category => pressables(tree.root, copy.categories[category])[0].props.accessibilityState.selected);
const pressTab = (tree: ReactTestRenderer, category: Category) =>
  act(async () => pressables(tree.root, copy.categories[category])[0].props.onPress());

test('every game of the list is under one of the four tabs', () => {
  for (const game of GAMES) {
    expect(CATEGORIES).toContain(game.category);
  }
  expect(CATEGORIES.map(category => copy.categories[category])).toEqual(['Logic', 'Words', 'Mazes', 'Two players']);
});

test('each tab shows exactly its games, in the list order', async () => {
  const tree = await mount(fakeKept());
  expect(selectedTab(tree)).toEqual(['logic']);
  for (const category of CATEGORIES) {
    await pressTab(tree, category);
    expect(selectedTab(tree)).toEqual([category]);
    expect(rows(tree)).toEqual(EXPECTED[category]);
  }
});

test('the list opens on the tab last chosen, kept across a restart', async () => {
  const kept = fakeKept();
  const first = await mount(kept);
  await pressTab(first, 'words');
  expect(kept.file[LIST_KEY]).toEqual({tab: 'words'});
  const again = await mount(kept);
  expect(selectedTab(again)).toEqual(['words']);
  expect(rows(again)).toEqual(EXPECTED.words);
});

test('a tab no longer offered, or a file that cannot be read, opens on Logic', async () => {
  expect(selectedTab(await mount(fakeKept({[LIST_KEY]: {tab: 'cards'}})))).toEqual(['logic']);
  const log = jest.spyOn(console, 'log').mockImplementation(() => {});
  const unreadable: KeptChoices = {
    recall: async () => ({ok: false, code: THROWN_CODE, message: 'choices.json is not JSON'}),
    keep: async () => ({ok: true, value: true}),
  };
  expect(selectedTab(await mount(unreadable))).toEqual(['logic']);
  expect(log).toHaveBeenCalledWith(expect.stringContaining('the last tab was not read'));
  log.mockRestore();
});

test('a tab with no game says so, under the tabs', async () => {
  const tree = await mount(fakeKept({[LIST_KEY]: {tab: 'mazes'}}));
  expect(rows(tree)).toEqual(['Maze']);
  let empty!: ReactTestRenderer;
  await act(async () => {
    empty = renderer.create(
      <PuzzlesView close={() => {}} ports={GRANTED} pages={NO_PAGE} space={SPACE} kept={fakeKept()} games={GAMES.filter(game => game.category !== 'logic')} />,
    );
  });
  expect(rows(empty)).toEqual([]);
  expect(empty.root.findAll(node => node.props.children === copy['games.noneInTab'])).not.toHaveLength(0);
});

/** Gives every view with an onLayout the height `heightOf` names, as the device's layout would. */
async function layOut(tree: ReactTestRenderer, heightOf: (node: ReactTestInstance) => number) {
  for (let round = 0; round < 4; round++) {
    const hosts = tree.root.findAll(node => typeof node.type === 'string' && typeof node.props.onLayout === 'function');
    await act(async () => {
      hosts.forEach(host => host.props.onLayout({nativeEvent: {layout: {x: 0, y: 0, width: 500, height: heightOf(host)}}}));
    });
  }
}

test('a tab change opens the list on page 1, never the page the last tab was on (#665)', async () => {
  const tree = await mount(fakeKept());
  const heightOf = (node: ReactTestInstance) =>
    node.props.testID === 'paged-list' ? 3 * 100 + metrics.touchTarget + 5 : node.props.children?.type === ListRow ? 100 : 100 * 13;
  await layOut(tree, heightOf);
  expect(rows(tree)).toEqual(EXPECTED.logic.slice(0, 3));
  await act(async () => tree.root.find(node => node.props.accessibilityLabel === 'Next Page' && node.props.onPress).props.onPress());
  expect(rows(tree)).toEqual(EXPECTED.logic.slice(3, 6));
  await pressTab(tree, 'words');
  await pressTab(tree, 'logic');
  await layOut(tree, heightOf);
  expect(rows(tree)).toEqual(EXPECTED.logic.slice(0, 3));
});
