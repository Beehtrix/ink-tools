/** The renders cut a Text at its numberOfLines, as the tablet does (#774). */
import {lineClamp} from '../renders/html';

test('a Text with numberOfLines is cut at that many lines', () => {
  expect(lineClamp(1)).toContain('-webkit-line-clamp: 1');
  expect(lineClamp(2)).toContain('-webkit-line-clamp: 2');
});

test('a Text without numberOfLines wraps freely', () => {
  expect(lineClamp(undefined)).toBe('');
  expect(lineClamp(0)).toBe('');
});
