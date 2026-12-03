/** Every Ink Tools Probe name follows the Words rule of packages/ui-kit/README.md (#529, owner D99 A). */
import {namesBreakingRule} from '@ink-tools/ui-kit/wordsTest';
import {copy} from '../src/copy';

test('names take title case and no closing mark', () => {
  const {title, run, failed, output} = copy;
  expect(namesBreakingRule({title, run, failed, output})).toEqual([]);
});
