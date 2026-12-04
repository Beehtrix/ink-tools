/**
 * A page as PNG bytes (#379): the form the page probe chose, a greyscale PNG that a plugin writes
 * to `MyStyle/` and passes by its path to `insertNotePage` (#377).
 *
 * 8-bit greyscale, each row filtered by the row above, in one zlib stream of fixed-Huffman deflate
 * whose only matches repeat the byte before (distance 1). A page is mostly white rows equal to the
 * row above, so it packs to a few tens of kilobytes with no compression library on the tablet.
 * shortcut: no match longer back than one byte; upgrade to a hashed LZ77 search if a page with
 * dense text ever weighs too much.
 */
import { GREY_STEP } from './look';
import { assertNativeGreys, type Raster } from './raster';

const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
const FILTER_NONE = 0;
const FILTER_UP = 2;
/** IHDR: 8 bits per sample, colour type 0 (greyscale), deflate, the standard filters, no interlace. */
const BIT_DEPTH = 8;
const COLOUR_GREY = 0;
/** zlib header: deflate with a 32 K window, no dictionary, the check bits that make it divide by 31. */
const ZLIB_HEADER = [0x78, 0x01];
const ADLER_MOD = 65521;
/** The largest run Adler-32 can sum before its 32-bit halves must be reduced. */
const ADLER_BLOCK = 5552;

const MIN_MATCH = 3;
const MAX_MATCH = 258;
/** RFC 1951 3.2.5: the first length of each length code 257 to 285, and its extra bits. */
const LENGTH_BASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
const LENGTH_EXTRA = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const FIRST_LENGTH_CODE = 257;
/** The symbol just before the length codes ends the block. */
const END_OF_BLOCK = FIRST_LENGTH_CODE - 1;

const BYTE_BITS = 8;

/** RFC 1951 3.2.6: the fixed codes, as ranges of symbols [first, end) with the first code and its bits. */
const FIXED_CODES: readonly (readonly [first: number, end: number, code: number, bits: number])[] = [
  [0, 144, 0x30, 8],
  [144, 256, 0x190, 9],
  [256, 280, 0, 7],
  [280, 288, 0xc0, 8],
];
/** Distance 1 is distance code 0, five bits, no extra bits. */
const DISTANCE_ONE = { code: 0, bits: 5 } as const;

/** A Huffman code, written most significant bit first, as the low bits of a least-first stream. */
function reversed(code: number, bits: number): number {
  let out = 0;
  for (let i = 0; i < bits; i++) out |= ((code >>> i) & 1) << (bits - 1 - i);
  return out;
}

/** Each fixed symbol's code, reversed, and its length in bits. */
const SYMBOL_CODE = new Int32Array(FIXED_CODES[FIXED_CODES.length - 1][1]);
const SYMBOL_BITS = new Uint8Array(SYMBOL_CODE.length);
for (const [first, end, code, bits] of FIXED_CODES) {
  for (let symbol = first; symbol < end; symbol++) {
    SYMBOL_CODE[symbol] = reversed(code + symbol - first, bits);
    SYMBOL_BITS[symbol] = bits;
  }
}

/** Each match length's whole code: the length code, its extra bits and the distance-1 code. */
const MATCH_CODE = new Int32Array(MAX_MATCH + 1);
const MATCH_BITS = new Uint8Array(MAX_MATCH + 1);
for (let length = MIN_MATCH; length <= MAX_MATCH; length++) {
  let code = LENGTH_BASE.length - 1;
  while (LENGTH_BASE[code] > length) code--;
  const symbol = FIRST_LENGTH_CODE + code;
  const extra = LENGTH_EXTRA[code];
  MATCH_CODE[length] =
    SYMBOL_CODE[symbol] | ((length - LENGTH_BASE[code]) << SYMBOL_BITS[symbol]) | (reversed(DISTANCE_ONE.code, DISTANCE_ONE.bits) << (SYMBOL_BITS[symbol] + extra));
  MATCH_BITS[length] = SYMBOL_BITS[symbol] + extra + DISTANCE_ONE.bits;
}

/** True for each byte value that is one of the 16 native greys. */
const NATIVE = (() => {
  const table = new Uint8Array(256);
  for (let v = 0; v < 256; v += GREY_STEP) table[v] = 1;
  return table;
})();

/** Bytes per 32-bit word: rows whose width is a multiple of it are compared a word at a time. */
const WORD = 4;

/**
 * The page's bytes as they grow: the PNG chunks before the image data are written first, then the
 * deflate stream straight after them, so nothing is copied before the page is returned (#602).
 */
/** The first buffer's size: a page of puzzle and footer packs to some tens of kilobytes. */
const FIRST_BUFFER = 1 << 17;

class Out {
  buffer = new Uint8Array(FIRST_BUFFER);
  length = 0;
  /** Makes room for `n` more bytes. */
  room(n: number): void {
    if (this.length + n <= this.buffer.length) return;
    const bigger = new Uint8Array(Math.max(this.buffer.length * 2, this.length + n));
    bigger.set(this.buffer.subarray(0, this.length));
    this.buffer = bigger;
  }
  pushAll(bytes: ArrayLike<number>): void {
    this.room(bytes.length);
    this.buffer.set(bytes, this.length);
    this.length += bytes.length;
  }
}

/** The most bytes one word of the page adds: four literals of at most 9 bits each, and the bits held. */
const WORD_ROOM = 8;
/** The most bytes one match or one literal adds, with the bits held. */
const SYMBOL_ROOM = 4;

/**
 * One pass over the page: checks each grey, filters each row by the row above, deflates the
 * filtered bytes as literals and runs, and sums their Adler-32. A page is 4.9 million pixels and
 * the tablet's engine has no JIT, so pixels equal to the ones above (most of a page) are found a
 * 32-bit word at a time and added as zero runs in closed form; only the rest go byte by byte.
 * Deflate's bits are written least significant first from tables that hold each code already
 * reversed; the bytes that differ from the row above write theirs inline, with no call per byte:
 * round 11 measured 1.9 to 3.6 s of encoding on the tablet when each bit was a call (#379), and
 * a dense page of letters still spent 0.86 s with a call per symbol (#602).
 */
function deflatePage(raster: Raster, out: Out): number {
  const { width, height, pixels } = raster;
  let buf = out.buffer;
  let len = out.length;
  let bits = 0;
  let count = 0;
  /** Makes room for `n` more bytes in `buf`. */
  const room = (n: number) => {
    if (len + n <= buf.length) return;
    out.length = len;
    out.room(n);
    buf = out.buffer;
  };
  const put = (value: number, n: number) => {
    room(SYMBOL_ROOM);
    bits |= value << count;
    count += n;
    while (count >= BYTE_BITS) {
      buf[len++] = bits & 0xff;
      bits >>>= BYTE_BITS;
      count -= BYTE_BITS;
    }
  };
  put(1, 1); // the last block
  put(1, 2); // fixed Huffman codes
  let a = 1;
  let b = 0;
  let sinceReduce = 0;
  let runByte = -1;
  let runLength = 0;
  const flushRun = () => {
    if (runLength === 0) return;
    put(SYMBOL_CODE[runByte], SYMBOL_BITS[runByte]);
    let left = runLength - 1;
    while (left >= MIN_MATCH) {
      const length = Math.min(left, MAX_MATCH);
      put(MATCH_CODE[length], MATCH_BITS[length]);
      left -= length;
    }
    for (; left > 0; left--) put(SYMBOL_CODE[runByte], SYMBOL_BITS[runByte]);
    runLength = 0;
  };
  const take = (byte: number) => {
    a += byte;
    b += a;
    if (++sinceReduce === ADLER_BLOCK) {
      a %= ADLER_MOD;
      b %= ADLER_MOD;
      sinceReduce = 0;
    }
    if (byte === runByte) {
      runLength++;
      return;
    }
    flushRun();
    runByte = byte;
    runLength = 1;
  };
  /** `n` zero bytes: Adler-32's first sum stays, the second gains n times it. */
  const zeros = (n: number) => {
    b = (b + n * a) % ADLER_MOD;
    if (runByte !== 0) {
      flushRun();
      runByte = 0;
    }
    runLength += n;
  };
  const words = width % WORD === 0 ? new Uint32Array(pixels.buffer, pixels.byteOffset, pixels.length / WORD) : null;
  const rowWords = width / WORD;
  const byteAt = (y: number, x: number) => {
    const v = pixels[y * width + x];
    if (NATIVE[v] === 0) assertNativeGreys(raster);
    take(y === 0 ? v : (v - pixels[(y - 1) * width + x]) & 0xff);
  };
  for (let y = 0; y < height; y++) {
    take(y === 0 ? FILTER_NONE : FILTER_UP);
    if (y === 0 || !words) {
      for (let x = 0; x < width; x++) byteAt(y, x);
      continue;
    }
    if (raster.changedRows && raster.changedRows[y] === 0) {
      zeros(width);
      continue;
    }
    const row = y * rowWords;
    let same = 0;
    for (let w = 0; w < rowWords; w++) {
      if (words[row + w] === words[row - rowWords + w]) {
        same++;
        continue;
      }
      if (same > 0) zeros(same * WORD);
      same = 0;
      if (len + WORD_ROOM > buf.length) room(WORD_ROOM);
      // take(), byteAt() and a one-byte flushRun(), written inline for the bytes that differ from
      // the row above: the tablet's engine pays for every call (#379, #602).
      const end = (w + 1) * WORD + y * width;
      for (let at = w * WORD + y * width; at < end; at++) {
        const v = pixels[at];
        if (NATIVE[v] === 0) assertNativeGreys(raster);
        const byte = (v - pixels[at - width]) & 0xff;
        a += byte;
        b += a;
        if (++sinceReduce === ADLER_BLOCK) {
          a %= ADLER_MOD;
          b %= ADLER_MOD;
          sinceReduce = 0;
        }
        if (byte === runByte) runLength++;
        else {
          if (runLength === 1) {
            // A literal is at most 9 bits, so at most two whole bytes are ready after it.
            bits |= SYMBOL_CODE[runByte] << count;
            count += SYMBOL_BITS[runByte];
            if (count >= BYTE_BITS) {
              buf[len++] = bits & 0xff;
              bits >>>= BYTE_BITS;
              count -= BYTE_BITS;
              if (count >= BYTE_BITS) {
                buf[len++] = bits & 0xff;
                bits >>>= BYTE_BITS;
                count -= BYTE_BITS;
              }
            }
          } else if (runLength > 1) flushRun();
          runByte = byte;
          runLength = 1;
        }
      }
    }
    if (same > 0) zeros(same * WORD);
  }
  flushRun();
  put(SYMBOL_CODE[END_OF_BLOCK], SYMBOL_BITS[END_OF_BLOCK]);
  if (count > 0) {
    room(1);
    buf[len++] = bits & 0xff;
  }
  out.length = len;
  return (((b % ADLER_MOD) << 16) | (a % ADLER_MOD)) >>> 0;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

/** CRC-32 of `bytes[start, end)`. */
function crc32(bytes: Uint8Array, start: number, end: number): number {
  let c = 0xffffffff;
  for (let i = start; i < end; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const UINT32_BYTES = 4;
/** A chunk type is four ASCII letters. */
const TYPE_BYTES = 4;

/** A number as four bytes, most significant first, as PNG and zlib store it. */
function uint32(value: number): number[] {
  const bytes = new Uint8Array(UINT32_BYTES);
  new DataView(bytes.buffer).setUint32(0, value);
  return [...bytes];
}

/** Writes a chunk's length and type, and returns where its type starts, for `endChunk`. */
function startChunk(out: Out, type: string, dataLength: number): number {
  out.pushAll(uint32(dataLength));
  const typeAt = out.length;
  out.pushAll(Array.from(type, letter => letter.charCodeAt(0)));
  return typeAt;
}

/** Writes the CRC of the chunk whose type starts at `typeAt`, over its type and data. */
function endChunk(out: Out, typeAt: number): void {
  out.pushAll(uint32(crc32(out.buffer, typeAt, out.length)));
}

function chunk(out: Out, type: string, data: ArrayLike<number>): void {
  const typeAt = startChunk(out, type, data.length);
  out.pushAll(data);
  endChunk(out, typeAt);
}

/** The page as a greyscale PNG; refuses a page with a grey the screen does not show. */
export function encodePng(raster: Raster): Uint8Array {
  const out = new Out();
  out.pushAll(SIGNATURE);
  chunk(out, 'IHDR', [...uint32(raster.width), ...uint32(raster.height), BIT_DEPTH, COLOUR_GREY, 0, 0, 0]);
  // IDAT's length is known only once the page is deflated: written as 0 here, set after.
  const lengthAt = out.length;
  const typeAt = startChunk(out, 'IDAT', 0);
  out.pushAll(ZLIB_HEADER);
  const adler = deflatePage(raster, out);
  out.pushAll(uint32(adler));
  out.buffer.set(uint32(out.length - typeAt - TYPE_BYTES), lengthAt);
  endChunk(out, typeAt);
  chunk(out, 'IEND', []);
  return out.buffer.slice(0, out.length);
}
