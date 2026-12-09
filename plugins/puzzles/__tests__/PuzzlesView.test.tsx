/** The Puzzles view's states (#453): the game list, and Loading, Needs and Error when a game opens. */
import {BACK_LABEL} from '@ink-tools/ui-kit/controlsCopy';
import React from 'react';
import {Text} from 'react-native';
import renderer, {act, ReactTestRenderer} from 'react-test-renderer';
import {screenBreaks} from '@ink-tools/ui-kit/screenBreaks';
import {catchBackKey, fakeBackKeyModule} from '@ink-tools/ui-kit/backKeyTest';
import {pressables, shownTexts} from '@ink-tools/ui-kit/problemTest';
import {expectDeveloperToolsSwitch, memoryDeveloperTools} from '@ink-tools/ui-kit/developerToolsTest';
import {mockMantaWindow} from '@ink-tools/ui-kit/splitSettingsTest';
import {CLOSE_TEXT, RETRY_TEXT} from '@ink-tools/ui-kit';
import {PluginManager} from 'sn-plugin-lib';
import {startButtonQueue, THROWN_CODE} from '@ink-tools/sn-adapter/official';
import {PAGE_LAYOUT, placedPageCode, puzzleCode, type Game as CoreGame} from '@ink-tools/puzzle-core';
import App from '../App';
import {copy} from '../src/copy';
import {GAMES, PUZZLE_GAMES, type Game} from '../src/games';
import {gameOfPage, type PageReader} from '../src/PuzzlesView';
import {HERE} from '../testing/gameView';
import type {RequirementPorts} from '../src/requirements';
import {STILL_WORKS, WATCH} from '../src/firmware';
import {onToolbarPress, PUZZLES_ID} from '../src/toolbar';
import {deviceMyLanguages} from '../src/PuzzlesSettings';

const READ = 'plugin.permission.FILE:READ';
const WRITE = 'plugin.permission.FILE:WRITE';
const DELETE = 'plugin.permission.FILE:DELETE';
const GAME_LABEL = 'Test game, A synthetic game';

/** Ports whose host grants what `granted` holds; `request` grants unless `refuse` is set. */
function fakePorts(granted: Set<string>, {failing = false, refuse = false} = {}) {
  const ports: RequirementPorts & {asked: string[]} = {
    asked: [],
    has: async permission =>
      failing
        ? {ok: false, code: 118, message: 'The handwriting app is not open'}
        : {ok: true, value: granted.has(permission)},
    request: async permission => {
      ports.asked.push(permission);
      if (refuse) {
        return {ok: true, value: 0};
      }
      granted.add(permission);
      return {ok: true, value: 1};
    },
    log: () => {},
  };
  return ports;
}

const game = (requires: Game['requires'] = undefined): Game => ({
  id: 'test-game',
  title: 'Test game',
  subtitle: 'A synthetic game',
  category: 'logic',
  requires,
  View: ({onBack}) => <Text onPress={onBack}>Playing</Text>,
});

/** The host views with `testID`: one per screen shown, never the components around them. */
const state = (tree: ReactTestRenderer, testID: string) =>
  tree.root.findAll(node => typeof node.type === 'string' && node.props.testID === testID);

/** A page whose background is `name`, or none; `fail` makes the page unreadable. */
function pageWith(name: string | null, {fail = false} = {}): PageReader {
  return {
    here: async () => (fail ? {ok: false, code: THROWN_CODE, message: 'The handwriting app is not open'} : {ok: true, value: HERE}),
    codeOf: async () => ({ok: true, value: name}),
    log: () => {},
  };
}

async function mount(props: React.ComponentProps<typeof App>) {
  let tree!: ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(<App pages={pageWith(null)} {...props} />);
  });
  return tree;
}

const press = (tree: ReactTestRenderer, label: string) =>
  act(async () => pressables(tree.root, label)[0].props.onPress());

test('with no game, the view says so, asks for nothing and closes', async () => {
  const ports = fakePorts(new Set());
  const tree = await mount({ports, games: []});
  expect(screenBreaks(tree.root)).toEqual([]);
  expect(tree.root.findAllByProps({accessibilityRole: 'header'})[0].props.children).toBe('Puzzles');
  expect(shownTexts(tree.root)).toContain(copy['games.none']);
  expect(ports.asked).toEqual([]);
  expect(pressables(tree.root)).not.toHaveLength(0);
});

test('opening a game with a permission not granted shows Needs naming it, and Allow opens the game', async () => {
  const ports = fakePorts(new Set([READ, DELETE]));
  const tree = await mount({ports, games: [game()]});
  await press(tree, GAME_LABEL);
  expect(state(tree, 'needs')).toHaveLength(1);
  expect(shownTexts(tree.root)).toContain('Puzzles needs File write');
  await press(tree, copy['needs.allow']);
  expect(ports.asked).toEqual([WRITE]);
  expect(shownTexts(tree.root)).toContain('Playing');
});

test('a refused Allow shows the steps in Settings, never the same Needs again', async () => {
  const ports = fakePorts(new Set(), {refuse: true});
  const tree = await mount({ports, games: [game()]});
  await press(tree, GAME_LABEL);
  expect(shownTexts(tree.root)).toContain('Puzzles needs File read, File write and File delete');
  await press(tree, copy['needs.allow']);
  expect(state(tree, 'problem-steps')).toHaveLength(1);
  expect(shownTexts(tree.root)).toContain('2. Allow File read, File write and File delete.');
  expect(pressables(tree.root, copy['needs.allow'])).toHaveLength(0);
});

test('a check the host cannot answer shows Error with Retry, and Retry checks again', async () => {
  const granted = new Set([READ, WRITE, DELETE]);
  const ports = fakePorts(granted, {failing: true});
  const tree = await mount({ports, games: [game()]});
  await press(tree, GAME_LABEL);
  expect(state(tree, 'error-view')).toHaveLength(1);
  expect(shownTexts(tree.root)).toContain(copy['error.checkHint']);
  expect(pressables(tree.root)).not.toHaveLength(0);
  ports.has = async permission => ({ok: true, value: granted.has(permission)});
  await press(tree, RETRY_TEXT);
  expect(shownTexts(tree.root)).toContain('Playing');
});

test('the Error of a failed check has ‹, which returns to the game list (#543)', async () => {
  const tree = await mount({ports: fakePorts(new Set([READ, WRITE]), {failing: true}), games: [game()]});
  await press(tree, GAME_LABEL);
  expect(state(tree, 'error-view')).toHaveLength(1);
  await press(tree, BACK_LABEL);
  expect(state(tree, 'error-view')).toHaveLength(0);
  expect(shownTexts(tree.root)).toContain(copy.categories.logic);
});

test('while the check runs, the view shows Loading with Close', async () => {
  const ports = fakePorts(new Set());
  ports.has = () => new Promise(() => {});
  const tree = await mount({ports, games: [game()]});
  await press(tree, GAME_LABEL);
  expect(state(tree, 'loading-view')).toHaveLength(1);
  expect(pressables(tree.root)).not.toHaveLength(0);
});

test("a game's own requirement is checked with the plugin's before its view opens", async () => {
  const ports = fakePorts(new Set([READ, WRITE, DELETE]));
  const extra = 'plugin.permission.INTERNET';
  const tree = await mount({ports, games: [game([{kind: 'permission', permission: extra}])]});
  await press(tree, GAME_LABEL);
  expect(state(tree, 'needs')).toHaveLength(1);
  await press(tree, copy['needs.allow']);
  expect(ports.asked).toEqual([extra]);
  expect(shownTexts(tree.root)).toContain('Playing');
});

test("a game's Back returns to the list without checking again", async () => {
  const ports = fakePorts(new Set([READ, WRITE, DELETE]));
  const has = jest.spyOn(ports, 'has');
  const tree = await mount({ports, games: [game()]});
  await press(tree, GAME_LABEL);
  const checks = has.mock.calls.length;
  await act(async () => tree.root.findByType(Text).props.onPress());
  expect(shownTexts(tree.root)).toContain('Test game');
  expect(has.mock.calls.length).toBe(checks);
});

test('Close and Back both close the view, and Back is armed on the native module', async () => {
  const back = catchBackKey();
  const module = fakeBackKeyModule('PuzzlesBack');
  const close = jest.fn();
  const tree = await mount({close, ports: fakePorts(new Set()), games: []});
  expect(back.press()).toBe(true);
  act(() => pressables(tree.root)[0].props.onPress());
  expect(close).toHaveBeenCalledTimes(2);
  expect(module.listen).toHaveBeenCalledTimes(1);
  module.restore();
  back.restore();
});

test('a new press of the toolbar button starts at the game list, never where the last one ended (#386, #539)', async () => {
  // The device path: sn-plugin-lib's button listener, sn-adapter's queue and the view's own listener.
  const show = jest.fn();
  startButtonQueue(id => onToolbarPress(id, show));
  const listener = (PluginManager.registerButtonListener as jest.Mock).mock.calls.at(-1)[0];
  const tree = await mount({ports: fakePorts(new Set([READ, WRITE, DELETE])), games: [game()]});
  await press(tree, GAME_LABEL);
  expect(shownTexts(tree.root)).toContain('Playing');
  await act(async () => listener.onButtonPress({id: PUZZLES_ID}));
  expect(show).toHaveBeenCalledTimes(1);
  expect(shownTexts(tree.root)).toContain('Test game');
  expect(shownTexts(tree.root)).not.toContain('Playing');
});

/** A code of `game`, at a size every game's size token accepts. */
const codeOf = (id: string) => puzzleCode({game: id as CoreGame, size: '9', difficulty: 'easy', seed: '7K2Q9X'});

describe('a page that holds a puzzle opens on its game (#601)', () => {
  // Every puzzle game: a board (no `open`) has no code of puzzle-core, so no page names it.
  const puzzles = PUZZLE_GAMES.filter(entry => entry.open);

  test.each(puzzles.map(entry => entry.id))('%s, by the name of the current page layout and the bare code of layout 1', id => {
    expect(gameOfPage(placedPageCode(codeOf(id), PAGE_LAYOUT), GAMES)?.id).toBe(id);
    expect(gameOfPage(codeOf(id), GAMES)?.id).toBe(id);
  });

  test('a background no game made, or a game not in the list, names none', () => {
    expect(gameOfPage('style_white', GAMES)).toBeNull();
    expect(gameOfPage(codeOf('sudoku'), [game()])).toBeNull();
  });

  const sudoku: Game = {...game(), id: 'sudoku', title: 'Sudoku'};

  test('the view opens the game with no tap, after its requirements', async () => {
    const ports = fakePorts(new Set([READ, WRITE, DELETE]));
    const tree = await mount({ports, games: [game(), sudoku], pages: pageWith(placedPageCode(codeOf('sudoku'), PAGE_LAYOUT))});
    expect(shownTexts(tree.root)).toContain('Playing');
    expect(ports.asked).toEqual([]);
    // Its Back leads to the game list, for a new puzzle.
    await act(async () => tree.root.findByType(Text).props.onPress());
    expect(shownTexts(tree.root)).toContain(copy.categories.logic);
  });

  test('a page with none, or a page that cannot be read, shows the game list', async () => {
    for (const pages of [pageWith(null), pageWith('style_white'), pageWith(codeOf('sudoku'), {fail: true})]) {
      const tree = await mount({ports: fakePorts(new Set([READ, WRITE, DELETE])), games: [sudoku], pages});
      expect(shownTexts(tree.root)).toContain(copy.categories.logic);
      expect(shownTexts(tree.root)).not.toContain('Playing');
    }
  });

  test('a new press of the toolbar button reads the page again', async () => {
    startButtonQueue(id => onToolbarPress(id, () => {}));
    const listener = (PluginManager.registerButtonListener as jest.Mock).mock.calls.at(-1)[0];
    let name: string | null = null;
    const pages: PageReader = {...pageWith(null), codeOf: async () => ({ok: true, value: name})};
    const tree = await mount({ports: fakePorts(new Set([READ, WRITE, DELETE])), games: [sudoku], pages});
    expect(shownTexts(tree.root)).not.toContain('Playing');
    name = codeOf('sudoku');
    await act(async () => listener.onButtonPress({id: PUZZLES_ID}));
    expect(shownTexts(tree.root)).toContain('Playing');
  });
});

const itemsWith = (off: string | null) =>
  WATCH.map(entry => ({
    id: entry.item,
    level: 5 as const,
    impact: 'user' as const,
    owner: 'ui-kit',
    probe: null,
    unprobed: 'synthetic',
    active: 'synthetic',
    off,
  }));

test('a feature a Supernote update turned off opens the view on a plain Needs notice (#492)', async () => {
  const tree = await mount({ports: fakePorts(new Set()), games: [game()], items: itemsWith('reviewed until 2026-12-31')});
  expect(state(tree, 'needs')).toHaveLength(1);
  expect(shownTexts(tree.root)).toContain(`${WATCH[0].feature} is turned off`);
  expect(shownTexts(tree.root).join(' ')).toContain(STILL_WORKS);
});

test('the firmware notice\'s × goes on to the game list, never out of the plugin (#492)', async () => {
  const close = jest.fn();
  const tree = await mount({close, ports: fakePorts(new Set()), games: [game()], items: itemsWith('reviewed until 2026-12-31')});
  await press(tree, CLOSE_TEXT);
  expect(close).not.toHaveBeenCalled();
  expect(state(tree, 'needs')).toHaveLength(0);
  expect(shownTexts(tree.root)).toContain('Test game');
});

test('with every item on, the view opens on the game list and shows nothing extra (#492)', async () => {
  const tree = await mount({ports: fakePorts(new Set()), games: [game()], items: itemsWith(null)});
  expect(state(tree, 'needs')).toHaveLength(0);
  expect(shownTexts(tree.root)).toContain('Test game');
});

test("the game list's Settings opens My Languages, and Back returns to the list (#726)", async () => {
  const back = catchBackKey();
  const close = jest.fn();
  const myLanguages = {
    read: async () => ({ok: true as const, value: ['pt-BR']}),
    write: async (languages: readonly string[]) => ({ok: true as const, value: [...languages]}),
    offered: [{value: 'pt-BR', label: 'Português'}],
    nameOf: () => 'Português',
    check: async () => ({ok: true as const, value: null}),
  };
  const tree = await mount({close, ports: fakePorts(new Set([READ, WRITE, DELETE])), games: [game()], myLanguages});
  await press(tree, copy.settings);
  // The test window is the Nomad's width, so the sections show as a list under the plugin's name; My Languages opens from it.
  expect(shownTexts(tree.root)).toEqual(expect.arrayContaining(['Puzzles', 'My Languages', 'About']));
  await press(tree, 'My Languages');
  expect(shownTexts(tree.root)).toContain('Português');
  await act(async () => {
    back.press();
  });
  await act(async () => {
    back.press();
  });
  expect(shownTexts(tree.root)).toContain('Test game');
  expect(close).not.toHaveBeenCalled();
  back.restore();
});

test("Settings' device My Languages binds ink-core's store, as the bundle resolves it (#726)", () => {
  // Jest once mapped `@ink-tools/ink-core/languages` to a file without the store, which Metro does not.
  expect(deviceMyLanguages().offered).toEqual(expect.arrayContaining([{value: 'pt-BR', label: 'Português'}]));
});

test('Settings › About holds the Developer Tools switch, and the section shows only while it is on (#766)', async () => {
  // The Manta's window, so Settings shows its two panes, as the shared check reads them.
  mockMantaWindow();
  try {
    const developer = memoryDeveloperTools();
    const tree = await mount({ports: fakePorts(new Set([READ, WRITE, DELETE])), games: [game()], developer});
    await press(tree, copy.settings);
    await expectDeveloperToolsSwitch(tree, developer);
  } finally {
    jest.restoreAllMocks();
  }
});
