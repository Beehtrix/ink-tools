/** A received picture keeps its lasso frame clear of the writing beside it (#605). */
import {freePlaceRect, PLACE_GAP} from '@ink-tools/ink-core';
import {lassoAround} from '../src/receive/receive';

type Rect = {left: number; top: number; right: number; bottom: number};

/** The smallest distance between two rects that do not cross, 0 when they touch or cross. */
const gapBetween = (a: Rect, b: Rect) =>
  Math.max(a.left - b.right, b.left - a.right, a.top - b.bottom, b.top - a.bottom, 0);

test('a picture placed beside a word has its lasso frame at least PLACE_GAP from the word', () => {
  const page = {width: 1404, height: 1872};
  // A written word across the page's centre, where the picture would go on an empty page.
  const word = {left: 400, top: 900, right: 1012, bottom: 960};
  const read = {rects: [word], complete: true};
  const picture = freePlaceRect({width: 600, height: 400}, page, read.rects);
  const frame = lassoAround(picture, page, read);
  expect(frame).not.toEqual(picture);
  expect(gapBetween(frame, word)).toBeGreaterThanOrEqual(PLACE_GAP);
});
