/**
 * Every Lasso Actions name follows the Words rule of packages/ui-kit/README.md (#529, owner D99 A).
 * The search field's placeholder is a hint, not a name, so it is left out.
 */
import {namesBreakingRule} from '@ink-tools/ui-kit/wordsTest';
import {copy} from '../src/copy';

const NAMES =
  /^(title|settings\.(modules|general|storage|about|modes|translate|sources|headingSize|headingOwn|headingFull|dataSaver|pictures)|module\.(lookup|headings|collection)|button\.[A-Za-z]+|collection\.(title|keep)|storage\.(?!removed)[A-Za-z]+|source\.[a-z]+|choose\.(illustration|photo|searchButton)|needs\.allow)$/;

test('names take title case and no closing mark', () => {
  const names = Object.fromEntries(
    Object.entries(copy).filter((entry): entry is [string, string] => NAMES.test(entry[0]) && typeof entry[1] === 'string'),
  );
  expect(Object.keys(names).length).toBeGreaterThan(40);
  expect(namesBreakingRule(names)).toEqual([]);
});
