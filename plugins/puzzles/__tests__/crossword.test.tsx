/** Crossword in the Puzzles view (#400): a language, a size and a band, «Check» of the written letters and «Show Solution». */
import {pressables, shownTexts} from '@ink-tools/ui-kit/problemTest';
import {CROSSWORD_PAGE_MAX_SIDE, crosswordAnswers, crosswordFromCode, drawCrosswordPage, generateCrossword, puzzleCode, WORD_LANGUAGE_NAMES} from '@ink-tools/puzzle-core';
import {CLUE_BANKS} from '@ink-tools/puzzle-core/word-lists';
import {GAMES} from '../src/games';
import {CROSSWORD, crosswordCopy} from '../src/games/crossword';
import {playCopy} from '../src/play/copy';
import {offered} from '../src/play/puzzle';
import {expectAdded, expectSolved, fakePages, HERE, mount, press, readDigits, SEED, writtenCells} from '../testing/gameView';

const PUZZLE = generateCrossword(SEED, CROSSWORD_PAGE_MAX_SIDE, 'easy', CLUE_BANKS.en);
const CODE = puzzleCode(PUZZLE.id);
const TEXT = {game: crosswordCopy.title, difficulty: playCopy.bands.easy, rule: crosswordCopy.rule, across: crosswordCopy.across, down: crosswordCopy.down};
const GRID = drawCrosswordPage(PUZZLE, {orientation: HERE.orientation, hand: 'right'}, TEXT).layout.grid;
const OPEN = [...crosswordAnswers(PUZZLE)];
const written = (change?: (cell: number, letter: string) => string) => writtenCells(GRID, OPEN, change);

describe('the crossword game (#400)', () => {
  test('is in the game list under the Words tab, after the codeword', () => {
    const ids = GAMES.map(game => game.id);
    expect(ids.indexOf('crossword')).toBe(ids.indexOf('codeword') + 1);
    expect(GAMES.find(game => game.id === 'crossword')?.category).toBe('words');
  });

  test('offers every side from 5 to the largest whose page fits either orientation', () => {
    const size = CROSSWORD.options.find(option => option.id === 'size')!;
    expect(offered(size, {}).map(choice => choice.value)).toEqual(['5', '6', '7', '8', '9', '10', '11', '12', '13']);
  });

  test('its page fits either orientation and hand at the largest side and the hardest band', () => {
    for (const orientation of ['portrait', 'landscape'] as const) {
      for (const hand of ['right', 'left'] as const) {
        expect(() => CROSSWORD.create({language: 'en', size: String(CROSSWORD_PAGE_MAX_SIDE), band: 'hard'}, SEED, {orientation, hand})).not.toThrow();
      }
    }
  });

  test('«Add Page» puts the puzzle of the language, size and band picked on a new page', async () => {
    const fake = fakePages();
    const tree = await mount(CROSSWORD, fake.pages);
    await press(tree, `${playCopy.language}: ${WORD_LANGUAGE_NAMES.pt}`);
    await press(tree, `${playCopy.size}: ${playCopy.sizeLabel(7)}`);
    await press(tree, `${playCopy.difficulty}: ${playCopy.bands.medium}`);
    const code = puzzleCode(generateCrossword(SEED, 7, 'medium', CLUE_BANKS.pt).id);
    await expectAdded(tree, fake, CROSSWORD, code, {language: 'pt', size: '7', band: 'medium'});
  });

  test('a page with another game offers only a new one', async () => {
    const tree = await mount(CROSSWORD, fakePages({code: 'FI-EN-E-7K2Q9X'}).pages);
    expect(shownTexts(tree.root)).toContain(playCopy['here.none'](crosswordCopy.title));
    expect(pressables(tree.root, playCopy['here.check'])).toHaveLength(0);
  });

  test('«Check» circles the one wrong letter, names an unread one, and a page filled right is solved', async () => {
    expect(crosswordFromCode(CODE, CLUE_BANKS)).toEqual(PUZZLE);
    const [[first], [second]] = OPEN;
    const marked = written((cell, letter) => (cell === first ? (letter === 'A' ? 'B' : 'A') : cell === second ? 'x' : letter));
    const tree = await mount(CROSSWORD, fakePages({code: CODE, ink: marked, read: readDigits}).pages);
    await press(tree, playCopy['here.check']);
    expect(shownTexts(tree.root)).toContain(`${playCopy['verdict.wrong'](1)} ${playCopy['verdict.unread'](1)}`);
    await expectSolved(CROSSWORD, CODE, written());
  });

  test('«Show Solution» writes nothing to the note', async () => {
    const {pages, calls} = fakePages({code: CODE});
    const tree = await mount(CROSSWORD, pages);
    await press(tree, playCopy['here.answer']);
    expect(shownTexts(tree.root)).toContain(playCopy['answer.note']);
    expect(calls).toEqual(['clear', 'here', 'codeOf', 'copyOf', 'here', 'codeOf']);
  });
});
