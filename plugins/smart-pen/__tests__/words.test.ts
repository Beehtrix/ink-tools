/** Every Smart Pen name follows the Words rule of packages/ui-kit/README.md (#529, owner D99 A). */
import {namesBreakingRule} from '@ink-tools/ui-kit/wordsTest';
import {copy} from '../src/copy';
import {copy as gestures} from '../src/modules/gestures/copy';
import {copy as shapes} from '../src/modules/shapes/copy';
import {copy as text} from '../src/modules/text/copy';

/** The keys whose value is a name: a title, a caption, a row's title, a value or a button. */
const pick = (strings: Record<string, unknown>, keys: RegExp) =>
  Object.fromEntries(
    Object.entries(strings).filter(
      (entry): entry is [string, string] => keys.test(entry[0]) && typeof entry[1] === 'string',
    ),
  );

test('names take title case and no closing mark', () => {
  const names = {
    ...pick(copy, /^(title|settings\.modules|module\.(text|shapes|gestures)|storage\.[A-Za-z]+)$/),
    ...pick(gestures, /^(settings\.gestures|gesture\.|action\.)/),
    ...pick(shapes, /^(settings\.(minSize|shapes)$|shape\.)/),
    ...pick(text, /^(button\.|settings\.(start|spacing|wait|font)$|value\.)/),
  };
  expect(Object.keys(names).length).toBeGreaterThan(30);
  expect(namesBreakingRule(names)).toEqual([]);
});
