/** Words of one line join one text box (#611), over the fake tablet with synthetic strokes. */
import {
  Converter,
  DEFAULT_WORD_OPTIONS,
  joinsLine,
  LINE_GAP_SHARE,
  setLastConversion,
  undoLast,
} from '@ink-tools/ink-core/conversion';
import {fakeTablet} from '../test-support/host';
import {stroke} from '../../../packages/ink-core/testing/ink';

beforeEach(() => setLastConversion(null));

const WORD_TIME = 400 + DEFAULT_WORD_OPTIONS.idleMs + DEFAULT_WORD_OPTIONS.graceMs;

/** Writes three letters from `left` on the line at `top`, reading `text`, and waits for its box. */
async function write(
  tablet: ReturnType<typeof fakeTablet>,
  converter: Converter,
  text: string,
  left: number,
  top = 100,
) {
  const start = tablet.host.now() + WORD_TIME;
  (tablet.host.recognizeElements as jest.Mock).mockResolvedValueOnce({ok: true, value: text});
  [0, 30, 60].forEach((offset, index) =>
    tablet.penUp(stroke(left + offset, top, 20, 40), start + index * 200),
  );
  await tablet.advance(start + WORD_TIME);
  await converter.idle();
}

/** A running converter whose first word, «uma», is already a box. */
async function firstWord() {
  const tablet = fakeTablet();
  const converter = new Converter(tablet.host, DEFAULT_WORD_OPTIONS);
  converter.start();
  await write(tablet, converter, 'uma', 0);
  return {tablet, converter};
}

const texts = (tablet: ReturnType<typeof fakeTablet>) =>
  tablet.page.filter(element => element.type === 500).map(element => element.textBox?.textContentFull);

test('two near words on one line give one box, a far word or a new line a second box', async () => {
  const {tablet, converter} = await firstWord();
  await write(tablet, converter, 'frase', 130);
  expect(texts(tablet)).toEqual(['uma frase']);
  await write(tablet, converter, 'longe', 900);
  expect(texts(tablet)).toEqual(['uma frase', 'longe']);
  await write(tablet, converter, 'abaixo', 900, 300);
  expect(texts(tablet)).toEqual(['uma frase', 'longe', 'abaixo']);
  // Only text boxes are left: each joined word's strokes left in the same page change as the old box.
  expect(tablet.page.every(element => element.type === 500)).toBe(true);
});

test('«Undo Conversion» after a joined word gives back its strokes and the earlier box text', async () => {
  const {tablet, converter} = await firstWord();
  await write(tablet, converter, 'frase', 130);
  expect(await undoLast(tablet.host)).toBe('undone');
  expect(texts(tablet)).toEqual(['uma']);
  expect(tablet.page.filter(element => element.type === 0)).toHaveLength(3);
});

test('a box edited by hand since is never written over: the next word starts a new box', async () => {
  const {tablet, converter} = await firstWord();
  const box = tablet.page.find(element => element.type === 500);
  (box?.textBox as {textContentFull: string}).textContentFull = 'outra';
  await write(tablet, converter, 'frase', 130);
  expect(texts(tablet)).toEqual(['outra', 'frase']);
});

test('the line rule: same line, right of the box start, within its gap', () => {
  const box = {rect: {left: 100, top: 100, right: 300, bottom: 140}, letterHeight: 40};
  const at = (left: number, top = 100) => ({rect: {left, top, right: left + 50, bottom: top + 40}});
  expect(joinsLine(box, at(300 + LINE_GAP_SHARE * 40))).toBe(true);
  expect(joinsLine(box, at(301 + LINE_GAP_SHARE * 40))).toBe(false);
  expect(joinsLine(box, at(50))).toBe(false);
  expect(joinsLine(box, at(320, 150))).toBe(false);
  expect(joinsLine(box, at(320, 110))).toBe(true);
});
