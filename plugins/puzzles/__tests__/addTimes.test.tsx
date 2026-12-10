/**
 * «Add Page» logs its generate, draw and encode times apart (#379, #803), for every game, so a device
 * round reads drawing and encoding without the generator.
 */
import {PUZZLE_GAMES} from '../src/games';
import {playCopy} from '../src/play/copy';
import {drawn} from '../src/play/puzzle';
import {fakePages, mount, press} from '../testing/gameView';

// Every game of the list, so a game added later logs its drawing apart too; the word games and Light Up
// logged generation and drawing as one time until #803.
const GAMES = PUZZLE_GAMES;

describe('«Add Page» logs its times (#379)', () => {
  test.each(GAMES.map(game => [game.id, game] as const))('%s: one line with generate, draw and encode apart', async (_id, game) => {
    const fake = fakePages();
    const tree = await mount(game, fake.pages);
    await press(tree, playCopy['new.add']);
    const [code] = fake.inserted.map(page => page.code);
    const timed = fake.lines.filter(line => line.startsWith(`${game.id}: timed `));
    expect(timed).toHaveLength(1);
    expect(timed[0]).toMatch(new RegExp(`^${game.id}: timed ${code}: generate \\d+ ms, draw \\d+ ms, encode \\d+ ms$`));
  });

  test('drawn times only the drawing, never the making before it', () => {
    let clock = 0;
    const spy = jest.spyOn(Date, 'now').mockImplementation(() => clock);
    const perf = globalThis.performance;
    // @ts-expect-error: the Date clock, so the test sets the time.
    delete globalThis.performance;
    try {
      clock = 100;
      const page = drawn('made', () => {
        clock = 140;
        return {code: 'X', page: {width: 1, height: 1, pixels: new Uint8Array(1)}};
      });
      expect(page.drawMs).toBe(40);
    } finally {
      globalThis.performance = perf;
      spy.mockRestore();
    }
  });
});
