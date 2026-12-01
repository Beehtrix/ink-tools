/** The space Puzzles' files use, one line at the foot of the game list (#541, owner D113 A). */
import React from 'react';
import {Text} from 'react-native';
import renderer, {act, ReactTestRenderer} from 'react-test-renderer';
import {shownTexts} from '@ink-tools/ui-kit/problemTest';
import {THROWN_CODE} from '@ink-tools/sn-adapter/official';
import {copy} from '../src/copy';
import type {Game} from '../src/games';
import {PuzzlesView, type PageReader} from '../src/PuzzlesView';
import {PAGE_FILE_MODULE} from '../src/play/pages';
import {deviceSpace, PUZZLES_FOLDER, spaceText, type SpaceReader} from '../src/play/space';
import {HERE} from '../testing/gameView';

const NO_PAGE: PageReader = {
  here: async () => ({ok: true, value: HERE}),
  codeOf: async () => ({ok: true, value: null}),
  log: () => {},
};

const GAME: Game = {
  id: 'test-game',
  title: 'Test game',
  subtitle: 'A synthetic game',
  category: 'logic',
  View: () => <Text>Playing</Text>,
};

async function list(space: SpaceReader, games: readonly Game[] = [GAME]) {
  let tree!: ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(<PuzzlesView pages={NO_PAGE} games={games} space={space} close={() => {}} />);
  });
  return tree;
}

describe('the size text', () => {
  test('kilobytes, rounded up, below 1 MB; megabytes with one decimal from it', () => {
    expect(spaceText(0)).toBe('0 KB');
    expect(spaceText(1)).toBe('1 KB');
    expect(spaceText(9 * 1024 + 200)).toBe('10 KB');
    expect(spaceText(1023 * 1024)).toBe('1023 KB');
    expect(spaceText(1024 * 1024)).toBe('1 MB');
    expect(spaceText(56 * 1024 * 1024 + 300 * 1024)).toBe('56.3 MB');
  });
});

describe('the device reader', () => {
  test('asks the page file module for the bytes under Puzzles\' folder', async () => {
    const asked: string[] = [];
    const read = deviceSpace({[PAGE_FILE_MODULE]: {usedBytes: async (folder: string) => {
      asked.push(folder);
      return 9216;
    }}});
    expect(await read()).toEqual({ok: true, value: 9216});
    expect(asked).toEqual([PUZZLES_FOLDER]);
  });

  test('a missing module, a throw or no number is a failure, never zero', async () => {
    expect((await deviceSpace({})()).ok).toBe(false);
    const throwing = deviceSpace({[PAGE_FILE_MODULE]: {usedBytes: async () => {throw new Error('denied');}}});
    expect(await throwing()).toMatchObject({ok: false, message: expect.stringContaining('denied')});
    const odd = deviceSpace({[PAGE_FILE_MODULE]: {usedBytes: async () => 'many'}});
    expect((await odd()).ok).toBe(false);
  });
});

describe('the game list foot', () => {
  test('shows the space Puzzles\' files use', async () => {
    const tree = await list(async () => ({ok: true, value: 9 * 1024}));
    expect(shownTexts(tree.root)).toContain(copy['space.used']('9 KB'));
  });

  test('says so when the space cannot be measured', async () => {
    const tree = await list(async () => ({ok: false, code: THROWN_CODE, message: 'not loaded'}));
    expect(shownTexts(tree.root)).toContain(copy['space.failed']);
    expect(shownTexts(tree.root).some(text => String(text).includes(' KB'))).toBe(false);
  });

  test('shows under the no-games line too', async () => {
    const tree = await list(async () => ({ok: true, value: 0}), []);
    expect(shownTexts(tree.root)).toEqual(expect.arrayContaining([copy['games.none'], copy['space.used']('0 KB')]));
  });
});
