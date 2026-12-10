/** The renders cut a Text at its numberOfLines, as the tablet does (#774). */
import {lineClamp} from '../renders/html';

test('a Text with numberOfLines is cut at that many lines', () => {
  expect(lineClamp(2)).toContain('-webkit-line-clamp: 2');
});

test('one line is cut at the character that reaches the edge, never at the last whole word (#779)', () => {
  expect(lineClamp(1)).toContain('white-space: nowrap');
  expect(lineClamp(1)).toContain('text-overflow: ellipsis');
  expect(lineClamp(1)).not.toContain('line-clamp');
});

test('a Text without numberOfLines wraps freely', () => {
  expect(lineClamp(undefined)).toBe('');
  expect(lineClamp(0)).toBe('');
});
