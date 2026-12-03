/**
 * The Storage rows of this plugin follow the Words rule of packages/ui-kit/README.md (#529, owner
 * D99 A), as ui-kit's shared rows beside them do; the rest of its names join this test next.
 */
import {namesBreakingRule} from '@ink-tools/ui-kit/wordsTest';
import {copy} from '../src/copy';

test('storage rows take title case and no closing mark', () => {
  const names = Object.fromEntries(
    Object.entries(copy).filter((entry: [string, unknown]): entry is [string, string] => /^storage[A-Z][A-Za-z]+$/.test(entry[0]) && typeof entry[1] === 'string'),
  );
  expect(Object.keys(names).length).toBeGreaterThan(0);
  expect(namesBreakingRule(names)).toEqual([]);
});
