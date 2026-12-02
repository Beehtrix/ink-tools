import { fromBase64, toBase64 } from '../src';

describe('toBase64 (#535)', () => {
  test.each([0, 1, 2, 3, 4, 5, 300, 6144, 6145, 80001])('matches Node for %i bytes of a Uint8Array', length => {
    const bytes = Uint8Array.from({ length }, (_, i) => (i * 37 + 11) & 0xff);
    expect(toBase64(bytes)).toBe(Buffer.from(bytes).toString('base64'));
  });

  test('reads a list of octets the same as their Uint8Array', () => {
    const octets = [0, 255, 128, 64, 1];
    expect(toBase64(octets)).toBe(Buffer.from(octets).toString('base64'));
  });
});

describe('fromBase64 (#680)', () => {
  test.each([0, 1, 2, 3, 4, 5, 300, 6145])('reads back what toBase64 wrote for %i bytes', length => {
    const bytes = Uint8Array.from({ length }, (_, i) => (i * 37 + 11) & 0xff);
    expect([...fromBase64(toBase64(bytes))]).toEqual([...bytes]);
  });

  test('refuses text of a wrong length or outside the alphabet', () => {
    expect(() => fromBase64('abc')).toThrow(RangeError);
    expect(() => fromBase64('ab*d')).toThrow(RangeError);
    expect(() => fromBase64('a=bc')).toThrow(RangeError);
    expect(() => fromBase64('abcé')).toThrow(RangeError);
  });
});
