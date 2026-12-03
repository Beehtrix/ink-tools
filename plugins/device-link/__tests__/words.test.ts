/**
 * Every Device Link name follows the Words rule of packages/ui-kit/README.md (#529, owner D99 A).
 * The text field's placeholder is a hint and the toasts are sentences, so they are left out; the
 * permission names are the tablet's own words.
 */
import {namesBreakingRule} from '@ink-tools/ui-kit/wordsTest';
import {copy} from '../src/copy';

const NAMES =
  /^(title|storage[A-Z]\w*|send(Page|Selection|Text|Note)(Button)?|receive(Button|InBackground)?|asImage|devices|otherDevices|listedFirst|savedHeading|searchHeading|searchAgain|stop|send)$/;

test('names take title case and no closing mark', () => {
  const names = Object.fromEntries(
    Object.entries(copy).filter((entry): entry is [string, string] => NAMES.test(entry[0]) && typeof entry[1] === 'string'),
  );
  expect(Object.keys(names).length).toBeGreaterThan(20);
  expect(namesBreakingRule(names)).toEqual([]);
});
