/**
 * Every Account Sync name follows the Words rule of packages/ui-kit/README.md (#529, owner D99 A):
 * the buttons, captions, row titles and field names. The notes, the status lines and the
 * questions are sentences, so they are left out. A placeholder takes a sample name, and «iCloud» is
 * Apple's own spelling.
 */
import {namesBreakingRule, namesByKey} from '@ink-tools/ui-kit/wordsTest';
import {copy} from '../src/copy';

const NAMES =
  /^(title|settings\.error|storage\.(?!removed)[a-z]+|app\.[a-z]+|module\.(todo|calendar|digest|switch)|provider\.(?!icloud)[a-z]+|sync\.button|remove\.title|account\.title|connect\.(button|label|title|save|todoist\.token|icloud\.appleId|icloud\.appSpecific)|signOut\.(button|yes)|sendTabletOnly\.button|test\.(mode|send\.(todo|calendar)|fill|fill\.button|clear|clear\.button|clear\.yes|forget|forget\.button|forget\.yes|last|last\.test)|defaultCalendar\.title|ics\.(caption|add)|titles\.(title|discard\.yes|preview|priority|repeat|comments|attachments|labels|time|timeFormat|parent|parent\.min|parent\.max|show\.[a-z]+|count\.[a-z]+|field\.[a-zA-Z]+|restore|restore\.button))$/;

test('names take title case and no closing mark', () => {
  const names = Object.fromEntries(
    Object.entries(namesByKey(copy, NAMES)).map(([key, name]) => [key, name.replace(/\{\w+\}/g, 'Todoist')]),
  );
  expect(Object.keys(names).length).toBeGreaterThan(45);
  expect(namesBreakingRule(names)).toEqual([]);
});
