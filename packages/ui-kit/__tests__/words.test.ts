/** The Words rule's checker (#529, owner D99 A). */
import {isTitleCase, namesBreakingRule} from '../src/wordsTest';

test('title case keeps small words lower inside a name, never first', () => {
  expect(isTitleCase('Heading Size')).toBe(true);
  expect(isTitleCase('Start with Real-Time Text')).toBe(true);
  expect(isTitleCase('Unable to Read the PDF')).toBe(true);
  expect(isTitleCase('Pen 1')).toBe(true);
  expect(isTitleCase('4 x 4')).toBe(true);
  expect(isTitleCase('Word spacing')).toBe(false);
  expect(isTitleCase('Two-finger Tap')).toBe(false);
  expect(isTitleCase('the Shapes')).toBe(false);
});

test('a name breaks the rule in sentence case or with a closing mark', () => {
  expect(
    namesBreakingRule({ok: 'Full Width', lower: 'Smallest shape', mark: 'Full Width.'}),
  ).toEqual(['lower: Smallest shape', 'mark: Full Width.']);
});
