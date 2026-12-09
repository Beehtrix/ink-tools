/**
 * The solved screen (#753, owner D184 A): every game whose «Check» can answer solved shows the one
 * solved screen, from the one `verdict` case of the game view, and no other result shows it.
 */
import {SOLVED_VIEW_ID} from '@ink-tools/ui-kit';
import {PUZZLE_GAMES} from '../src/games';
import {playCopy} from '../src/play/copy';
import type {PuzzleGame, Verdict} from '../src/play/puzzle';
import {settle} from '../src/play/puzzle';
import {expectSolvedView, fakePages, HERE, mount, press, SEED} from '../testing/gameView';

/** `game` with its puzzle's «Check» answering `verdict`, on a page of its own code. */
function answering(game: PuzzleGame, verdict: Omit<Verdict, 'picture'>): {game: PuzzleGame; code: string} {
  const shape = {orientation: HERE.orientation, hand: 'right' as const};
  const page = game.create(settle(game.options, {}), SEED, shape);
  const open = game.open!;
  return {
    code: page.code,
    game: {...game, open: (code, at) => {
      const puzzle = open(code, at);
      return {...puzzle, check: async () => ({...verdict, picture: puzzle.page})};
    }},
  };
}

const CHECKED = PUZZLE_GAMES.filter(game => game.open !== undefined);

test('every game that checks a page is in the list: the boards check nothing', () => {
  expect(CHECKED).toHaveLength(19);
});

test.each(CHECKED.map(game => [game.id, game] as const))('%s: a solved Check shows the solved screen, any other result does not', async (_id, game) => {
  const solved = answering(game, {wrong: 0, unread: 0, solved: true});
  const tree = await mount(solved.game, fakePages({code: solved.code}).pages);
  await press(tree, playCopy['here.check']);
  expectSolvedView(tree);

  const open = answering(game, {wrong: 1, unread: 0, solved: false});
  const other = await mount(open.game, fakePages({code: open.code}).pages);
  await press(other, playCopy['here.check']);
  expect(other.root.findAll(node => node.props.testID === SOLVED_VIEW_ID)).toHaveLength(0);
  expect(other.root.findAll(node => node.props.testID === 'solved-mark')).toHaveLength(0);
});
