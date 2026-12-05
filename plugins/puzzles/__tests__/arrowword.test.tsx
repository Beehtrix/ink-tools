/** Arrowword in the Puzzles view (#401): a language and a band, «Check» of the written letters and «Show Solution». */
import {pressables, shownTexts} from '@ink-tools/ui-kit/problemTest';
import {arrowwordAnswers, arrowwordFromCode, drawArrowwordPage, generateArrowword, newArrowword, puzzleCode, WORD_LANGUAGE_NAMES} from '@ink-tools/puzzle-core';
import {arrowwordClueBanks} from '@ink-tools/puzzle-core/word-lists';
import {GAMES} from '../src/games';
import {ARROWWORD, arrowwordCopy} from '../src/games/arrowword';
import {playCopy} from '../src/play/copy';
import {offered} from '../src/play/puzzle';
import {expectAdded, expectSolved, fakePages, HERE, mount, press, readDigits, SEED, writtenCells} from '../testing/gameView';

const BANKS = arrowwordClueBanks();
const PUZZLE = generateArrowword(SEED, 'easy', BANKS.en);
const CODE = puzzleCode(PUZZLE.id);
const TEXT = {game: arrowwordCopy.title, difficulty: playCopy.bands.easy, rule: arrowwordCopy.rule};
const GRID = drawArrowwordPage(PUZZLE, {orientation: HERE.orientation, hand: 'right'}, TEXT).layout.grid;
const OPEN = [...arrowwordAnswers(PUZZLE)];
const written = (change?: (cell: number, letter: string) => string) => writtenCells(GRID, OPEN, change);

describe('the arrowword game (#401)', () => {
  test('is in the game list under the Words tab, right after the crossword', () => {
    const at = GAMES.findIndex(game => game.id === 'arrowword');
    expect([GAMES[at - 1]?.id, GAMES[at]?.category]).toEqual(['crossword', 'words']);
  });

  test('offers every language with a clue bank and the three bands', () => {
    const language = ARROWWORD.options.find(option => option.id === 'language')!;
    expect(offered(language, {}).filter(choice => !choice.unavailable).map(choice => choice.value).sort()).toEqual(Object.keys(BANKS).sort());
    const band = ARROWWORD.options.find(option => option.id === 'band')!;
    expect(offered(band, {}).map(choice => choice.value)).toEqual(['easy', 'medium', 'hard']);
  });

  test('its page fits either orientation and hand at the hardest band', () => {
    for (const orientation of ['portrait', 'landscape'] as const) {
      for (const hand of ['right', 'left'] as const) {
        expect(() => ARROWWORD.create({language: 'de', band: 'hard'}, SEED, {orientation, hand})).not.toThrow();
      }
    }
  });

  test('«Add Page» puts the puzzle of the language and band picked on a new page, from the bank when it is slow', async () => {
    const fake = fakePages();
    const tree = await mount(ARROWWORD, fake.pages);
    await press(tree, `${playCopy.language}: ${WORD_LANGUAGE_NAMES.de}`);
    await press(tree, `${playCopy.difficulty}: ${playCopy.bands.medium}`);
    const code = puzzleCode(newArrowword(SEED, 'medium', BANKS.de).id);
    await expectAdded(tree, fake, ARROWWORD, code, {language: 'de', band: 'medium'});
  });

  test('a page with another game offers only a new one', async () => {
    const tree = await mount(ARROWWORD, fakePages({code: 'FI-EN-E-7K2Q9X'}).pages);
    expect(shownTexts(tree.root)).toContain('This page has no Arrowword. Open an Arrowword page to check it or see its solution.');
    expect(pressables(tree.root, playCopy['here.check'])).toHaveLength(0);
  });

  test('«Check» circles the one wrong letter, names an unread one, and a page filled right is solved', async () => {
    expect(arrowwordFromCode(CODE, BANKS)).toEqual(PUZZLE);
    const [[first], [second]] = OPEN;
    const marked = written((cell, letter) => (cell === first ? (letter === 'A' ? 'B' : 'A') : cell === second ? 'x' : letter));
    const tree = await mount(ARROWWORD, fakePages({code: CODE, ink: marked, read: readDigits}).pages);
    await press(tree, playCopy['here.check']);
    expect(shownTexts(tree.root)).toContain(`${playCopy['verdict.wrong'](1)} ${playCopy['verdict.unread'](1)}`);
    await expectSolved(ARROWWORD, CODE, written());
  });

  test('«Show Solution» writes nothing to the note', async () => {
    const {pages, calls} = fakePages({code: CODE});
    const tree = await mount(ARROWWORD, pages);
    await press(tree, playCopy['here.answer']);
    expect(shownTexts(tree.root)).toContain(playCopy['answer.note']);
    expect(calls).toEqual(['clear', 'here', 'codeOf', 'copyOf', 'here', 'codeOf']);
  });
});
