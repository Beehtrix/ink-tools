/**
 * Bytes as base64 (RFC 4648, with padding), the one encoder the shared packages call (#535): a
 * Puzzles page PNG crosses React Native's bridge in it (#386), and Account Sync's CalDAV Basic
 * credentials are written in it (#30). React Native's `btoa` takes a string of characters, so a page
 * would first become a 50 kB string, and the tablet's runtime may lack it; this reads the bytes
 * directly, with no platform global.
 */
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
/** Each alphabet letter's character code, written straight into the output. */
const CODES = Uint8Array.from(ALPHABET, letter => letter.charCodeAt(0));
const PAD = '='.charCodeAt(0);
/** Bytes per group of four characters. */
const GROUP = 3;
const CHARS_PER_GROUP = 4;

/** Bits per base64 character, and the mask of one character's bits. */
const CHAR_BITS = 6;
const CHAR_MASK = (1 << CHAR_BITS) - 1;
const BYTE_BITS = 8;
/** The shift that brings a group's first character to the lowest bits: 18. */
const FIRST_SHIFT = GROUP * BYTE_BITS - CHAR_BITS;
/**
 * Groups turned into a string per call: `String.fromCharCode` takes their characters as arguments,
 * and a runtime caps how many one call may take.
 */
const GROUPS_PER_STRING = 2048;
const STRING_CHUNK = GROUPS_PER_STRING * CHARS_PER_GROUP;

/**
 * Each value is one byte, 0 to 255: a `Uint8Array`, or a list of octets. The characters go into one
 * typed array, then into strings a chunk at a time: a page PNG of 80 kB took 12.3 ms with an array
 * per group and 5.7 ms this way under `node --jitless`, the runtime nearest the tablet's (#602).
 */
export function toBase64(bytes: ArrayLike<number>): string {
  const length = bytes.length;
  const chars = new Uint8Array(Math.ceil(length / GROUP) * CHARS_PER_GROUP);
  let at = 0;
  for (let i = 0; i < length; i += GROUP) {
    const a = bytes[i];
    const b = i + 1 < length ? bytes[i + 1] : 0;
    const c = i + 2 < length ? bytes[i + 2] : 0;
    const word = (((a << BYTE_BITS) | b) << BYTE_BITS) | c;
    // A last group of one or two bytes ends in one or two `=` in place of its empty characters.
    const left = length - i;
    chars[at++] = CODES[(word >> FIRST_SHIFT) & CHAR_MASK];
    chars[at++] = CODES[(word >> (FIRST_SHIFT - CHAR_BITS)) & CHAR_MASK];
    chars[at++] = left > 1 ? CODES[(word >> CHAR_BITS) & CHAR_MASK] : PAD;
    chars[at++] = left >= GROUP ? CODES[word & CHAR_MASK] : PAD;
  }
  let text = '';
  for (let i = 0; i < chars.length; i += STRING_CHUNK) {
    // `apply` takes the typed array as it is; a spread would copy each chunk into a list first.
    text += String.fromCharCode.apply(null, chars.subarray(i, i + STRING_CHUNK) as unknown as number[]);
  }
  return text;
}

/** Each character code's alphabet value, -1 for a character outside the alphabet. */
const VALUES = (() => {
  const values = new Int8Array(128).fill(-1);
  CODES.forEach((code, value) => (values[code] = value));
  return values;
})();
const BYTE_MASK = (1 << BYTE_BITS) - 1;

/**
 * The bytes of base64 text (RFC 4648, with padding), such as a tablet column's value (#680). Text
 * whose length is not a multiple of four, or that holds a character outside the alphabet, is refused
 * with a RangeError, never read as some other bytes.
 */
export function fromBase64(text: string): Uint8Array {
  if (text.length % CHARS_PER_GROUP !== 0) throw new RangeError(`base64 text has ${text.length} characters, not a multiple of ${CHARS_PER_GROUP}`);
  const padding = text.endsWith('==') ? 2 : text.endsWith('=') ? 1 : 0;
  const bytes = new Uint8Array((text.length / CHARS_PER_GROUP) * GROUP - padding);
  let at = 0;
  for (let i = 0; i < text.length; i += CHARS_PER_GROUP) {
    let word = 0;
    for (let k = 0; k < CHARS_PER_GROUP; k++) {
      const code = text.charCodeAt(i + k);
      const pad = code === PAD && i + k >= text.length - padding;
      const value = pad ? 0 : code < VALUES.length ? VALUES[code] : -1;
      if (value < 0) throw new RangeError(`«${text[i + k]}» at ${i + k} is not base64`);
      word = (word << CHAR_BITS) | value;
    }
    for (let shift = (GROUP - 1) * BYTE_BITS; shift >= 0 && at < bytes.length; shift -= BYTE_BITS) bytes[at++] = (word >> shift) & BYTE_MASK;
  }
  return bytes;
}
