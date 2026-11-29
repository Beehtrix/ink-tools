/** One setHeading takes at most LIMITS.elements numbers, and its refusal names the way past it (#607). */
import {LIMITS, NOTES_FOLDER, parseRequest} from '../src/editor/operations';

const heading = (count: number) => ({
  path: `${NOTES_FOLDER}Heading.note`,
  ops: [{op: 'setHeading', page: 0, nums: Array.from({length: count}, (_, index) => index + 1), level: 1}],
});

test('a setHeading of one number past the limit is refused with the limit and the way past it', () => {
  expect(() => parseRequest(heading(LIMITS.elements + 1))).toThrow(
    new RegExp(`1 to ${LIMITS.elements} element numbers.*name only the strokes at its edges`),
  );
});

test('a setHeading at the limit is taken', () => {
  expect(parseRequest(heading(LIMITS.elements)).ops[0]).toMatchObject({op: 'setHeading', level: 1});
});
