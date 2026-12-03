/** Codeword in the Puzzles view (#399): a language and a band, «Check» of the written letters and «Show Solution». */
import {pressables, shownTexts} from '@ink-tools/ui-kit/problemTest';
import {codewordAnswers, codewordFromCode, drawCodewordPage, generateCodeword, puzzleCode, WORD_LANGUAGE_NAMES} from '@ink-tools/puzzle-core';
import {WORD_LISTS} from '@ink-tools/puzzle-core/word-lists';
import {GAMES} from '../src/games';
import {CODEWORD, CODEWORD_SIDE, codewordCopy} from '../src/games/codeword';
import {playCopy} from '../src/play/copy';
import {expectAdded, expectSolved, fakePages, HERE, mount, press, readDigits, SEED, writtenCells} from '../testing/gameView';

const PUZZLE = generateCodeword(SEED, CODEWORD_SIDE, 'easy', WORD_LISTS.en);
const CODE = puzzleCode(PUZZLE.id);
const GRID = drawCodewordPage(PUZZLE, {orientation: HERE.orientation, hand: 'right'}).layout.grid;
const OPEN = [...codewordAnswers(PUZZLE)];
const written = (change?: (cell: number, letter: string) => string) => writtenCells(GRID, OPEN, change);

describe('the codeword game (#399)', () => {
  test('is in the game list under the Words tab, after the fill-in', () => {
    const ids = GAMES.map(game => game.id);
    expect(ids.indexOf('codeword')).toBe(ids.indexOf('fill-in') + 1);
    expect(GAMES.find(game => game.id === 'codeword')?.category).toBe('words');
  });

  test('its page fits either orientation and hand at the hardest band', () => {
    for (const orientation of ['portrait', 'landscape'] as const) {
      for (const hand of ['right', 'left'] as const) {
        expect(() => CODEWORD.create({language: 'en', band: 'hard'}, SEED, {orientation, hand})).not.toThrow();
      }
    }
  });

  test('«Add Page» puts the puzzle of the language and band picked on a new page', async () => {
    const fake = fakePages();
    const tree = await mount(CODEWORD, fake.pages);
    await press(tree, `${playCopy.language}: ${WORD_LANGUAGE_NAMES.pt}`);
    await press(tree, `${playCopy.difficulty}: ${playCopy.bands.medium}`);
    const code = puzzleCode(generateCodeword(SEED, CODEWORD_SIDE, 'medium', WORD_LISTS.pt).id);
    await expectAdded(tree, fake, CODEWORD, code, {language: 'pt', band: 'medium'});
  });

  test('a page with another game offers only a new one', async () => {
    const tree = await mount(CODEWORD, fakePages({code: 'FI-EN-E-7K2Q9X'}).pages);
    expect(shownTexts(tree.root)).toContain(playCopy['here.none'](codewordCopy.title));
    expect(pressables(tree.root, playCopy['here.check'])).toHaveLength(0);
  });

  test('«Check» circles the one wrong letter, names an unread one, and a page filled right is solved', async () => {
    expect(codewordFromCode(CODE, WORD_LISTS)).toEqual(PUZZLE);
    const [[first], [second]] = OPEN;
    const marked = written((cell, letter) => (cell === first ? (letter === 'A' ? 'B' : 'A') : cell === second ? 'x' : letter));
    const tree = await mount(CODEWORD, fakePages({code: CODE, ink: marked, read: readDigits}).pages);
    await press(tree, playCopy['here.check']);
    expect(shownTexts(tree.root)).toContain(`${playCopy['verdict.wrong'](1)} ${playCopy['verdict.unread'](1)}`);
    await expectSolved(CODEWORD, CODE, written());
  });

  test('«Show Solution» writes nothing to the note', async () => {
    const {pages, calls} = fakePages({code: CODE});
    const tree = await mount(CODEWORD, pages);
    await press(tree, playCopy['here.answer']);
    expect(shownTexts(tree.root)).toContain(playCopy['answer.note']);
    expect(calls).toEqual(['clear', 'here', 'codeOf', 'copyOf', 'here', 'codeOf']);
  });
});
