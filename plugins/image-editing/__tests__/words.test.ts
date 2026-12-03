/**
 * Every Image Editing name follows the Words rule of packages/ui-kit/README.md (#529, owner D99 A):
 * the title, the buttons, the edits, the styles and the Settings rows. The editor's notes, the
 * toasts and the reasons are sentences, so they are left out.
 */
import {namesBreakingRule} from '@ink-tools/ui-kit/wordsTest';
import {copy} from '../src/copy';

const NAMES =
  /^(title|button|settings\.[a-zA-Z]+|storage\.[a-z]+|editor\.(failed|edits|pen|back|page|clear|cancel|done|undoStroke)|edit\.(?!cropNoBox|eraseNoMarks)[a-z_]+|style\.[a-z_]+|styles\.(transparent|thick|failed)|page\.failedTitle)$/;

test('names take title case and no closing mark', () => {
  const names = Object.fromEntries(
    Object.entries(copy).filter((entry): entry is [string, string] => NAMES.test(entry[0]) && typeof entry[1] === 'string'),
  );
  expect(Object.keys(names).length).toBeGreaterThan(40);
  expect(namesBreakingRule(names)).toEqual([]);
});
