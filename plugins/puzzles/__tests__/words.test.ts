/**
 * Every Puzzles name follows the Words rule of packages/ui-kit/README.md (#529, owner D99 A). The
 * game list's tabs and the permission names keep the tablet's own sentence case, as its tabs and
 * Settings › Apps show them, so they are left out here.
 */
import {namesBreakingRule} from '@ink-tools/ui-kit/wordsTest';
import {copy} from '../src/copy';
import {PUZZLE_GAMES} from '../src/games';
import {playCopy} from '../src/play/copy';
import {recalled} from '../src/play/puzzle';

/** The keys whose value is a name: a title, a caption, a row's title, a value or a button. */
const pick = (strings: Record<string, unknown>, keys: RegExp) =>
  Object.fromEntries(
    Object.entries(strings).filter(
      (entry): entry is [string, string] => keys.test(entry[0]) && typeof entry[1] === 'string',
    ),
  );

test('names take title case and no closing mark', () => {
  const names: Record<string, string> = {
    ...pick(copy, /^(title|button|needs\.allow)$/),
    ...pick(playCopy, /^(difficulty|language|size|new\.(caption|add|addThis)|place\.(title|after|this)|here\.(caption|check|others|answer|hint)|hint\.title|verdict\.title|answer\.title)$/),
    ...Object.fromEntries(Object.entries(playCopy.bands).map(([key, name]) => [`bands.${key}`, name])),
  };
  for (const game of PUZZLE_GAMES) {
    names[`${game.id}.title`] = game.title;
    const choices = recalled(game.options, null);
    for (const option of game.options) {
      names[`${game.id}.${option.id}`] = option.title;
      const values = typeof option.choices === 'function' ? option.choices(choices) : option.choices;
      for (const value of values) {
        names[`${game.id}.${option.id}.${value.value}`] = value.label;
      }
    }
  }
  expect(Object.keys(names).length).toBeGreaterThan(60);
  expect(namesBreakingRule(names)).toEqual([]);
});
