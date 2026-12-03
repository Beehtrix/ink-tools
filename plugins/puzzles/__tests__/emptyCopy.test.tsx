/** An empty page the tablet gave an earlier puzzle page's background, offered as «Make Blank» (#663). */
import {pressables, shownTexts} from '@ink-tools/ui-kit/problemTest';
import {RETRY_TEXT} from '@ink-tools/ui-kit';
import {generateMaze, mazePageSize, puzzleCode} from '@ink-tools/puzzle-core';
import {MAZE} from '../src/games/maze';
import {playCopy} from '../src/play/copy';
import {fakePages, mount, press, SEED} from '../testing/gameView';

const CODE = puzzleCode(generateMaze(SEED, mazePageSize('rectangle', 'easy', 'portrait'), 'easy').id);

describe('an empty copy of a puzzle page (#663)', () => {
  test('offers «Make Blank», naming the page the puzzle came from, counted from 1', async () => {
    const fake = fakePages({code: CODE, copyOf: 1});
    const tree = await mount(MAZE, fake.pages);
    expect(shownTexts(tree.root)).toEqual(expect.arrayContaining([playCopy['copy.title'](2), playCopy['copy.subtitle'](2)]));
    expect(pressables(tree.root, playCopy['copy.blank']).length).toBeGreaterThan(0);
  });

  test('is not offered on a page that is no copy, or holds ink', async () => {
    const tree = await mount(MAZE, fakePages({code: CODE, copyOf: null}).pages);
    expect(pressables(tree.root, playCopy['copy.blank'])).toHaveLength(0);
  });

  test('is not asked on a page with no puzzle of this game', async () => {
    const fake = fakePages({code: null, copyOf: 1});
    const tree = await mount(MAZE, fake.pages);
    expect(fake.calls).not.toContain('copyOf');
    expect(pressables(tree.root, playCopy['copy.blank'])).toHaveLength(0);
  });

  test('a copy that cannot be read offers nothing and still shows the puzzle', async () => {
    const fake = fakePages({code: CODE, copyOf: 'fail'});
    const tree = await mount(MAZE, fake.pages);
    expect(pressables(tree.root, playCopy['copy.blank'])).toHaveLength(0);
    expect(pressables(tree.root, playCopy['here.check']).length).toBeGreaterThan(0);
    expect(fake.lines.some(line => line.includes('not read as a copy'))).toBe(true);
  });

  test('«Make Blank» closes the view, makes the page on screen blank and goes back', async () => {
    const fake = fakePages({code: CODE, copyOf: 1});
    let back = 0;
    const tree = await mount(MAZE, fake.pages, () => {
      back += 1;
    });
    await press(tree, playCopy['copy.blank']);
    expect(fake.blanked).toEqual([2]);
    expect(fake.calls.indexOf('hide')).toBeLessThan(fake.calls.indexOf('blank'));
    expect(back).toBe(1);
  });

  test('a page no longer an empty copy shows the Error with Retry, which reads the page again', async () => {
    const fake = fakePages({code: CODE, copyOf: 1, failBlank: true});
    const tree = await mount(MAZE, fake.pages);
    await press(tree, playCopy['copy.blank']);
    expect(shownTexts(tree.root)).toEqual(expect.arrayContaining([playCopy['error.blank'], playCopy['error.blankHint']]));
    expect(fake.calls).toContain('show');
    const reads = fake.calls.filter(call => call === 'copyOf').length;
    await press(tree, RETRY_TEXT);
    expect(fake.calls.filter(call => call === 'copyOf').length).toBe(reads + 1);
  });
});
