/**
 * Placement at the lassoed word (#109, from Ink2Pic #20, #39, #70): a Picture element just below
 * the word, never over it, inserted with insertPageElements, or beside it when the person chose so.
 * No placement covers the word: «In place of the word» was removed (D106 A, #536). When anything
 * fails, the caller falls back to the host's own placement.
 */
import {
  loggerOf,
  type LassoPlace,
  type Logged,
  type OccupiedRead,
  type Rect,
  type Size,
} from './lasso';
import type {Outcome} from './outcome';
import {safeArea} from './pageArea';

/** Space between the word and the picture, in page pixels. */
export const PLACE_GAP = 24;
/**
 * Space between a picture placed with no lasso and any element (#605): its lasso frame, PLACE_GAP
 * wider on each side, then stays PLACE_GAP clear of the element, so a lasso never takes the writing.
 */
export const FRAME_CLEAR = 2 * PLACE_GAP;
/**
 * How the tablet holds a lasso: at least `minHeight` page pixels tall, centred on what it took. A
 * received text box lassoed from y 432 to 523 was held from y 388 to 568, and a word from y 300 to
 * 408 from 289 to 469 [measured, Manta, firmware 2559, 2026-12-02, #684].
 */
export const TABLET_LASSO = {minHeight: 180} as const;

/**
 * How far above and below other elements a box `height` tall goes, so that its lasso, PLACE_GAP
 * wider than the box and drawn at least TABLET_LASSO.minHeight tall, stays PLACE_GAP clear of them (#684).
 */
export function lassoClearance(height: number): number {
  return PLACE_GAP + Math.max(PLACE_GAP, Math.ceil((TABLET_LASSO.minHeight - height) / 2));
}

/**
 * The smallest band a picture is placed in: the host's own insertImage minimum per side. A lower
 * band would shrink the picture out of sight.
 */
export const MIN_PLACE_BAND = 100;

/** Where the picture goes, the person's setting; below the word is the default. */
export type Placement = 'below' | 'beside';

type Picture = {width: number; height: number};

/**
 * The picture's rect, left-aligned with the word: just below it, else just above it, so it never
 * covers the handwriting. When it fits neither, it shrinks, keeping its proportions, into the
 * larger free band; it also shrinks to the page width. Null when that band is lower than
 * MIN_PLACE_BAND, so the caller falls back to insertImage.
 */
function belowRect(lasso: Rect, picture: Picture, page: Size): Rect | null {
  const below = lasso.bottom + PLACE_GAP;
  const aboveRoom = Math.max(0, Math.min(lasso.top, page.height) - PLACE_GAP);
  const belowRoom = Math.max(0, page.height - below);
  const fitWidth = Math.min(1, page.width / picture.width);
  let height = picture.height * fitWidth;
  const goesBelow = height <= belowRoom || belowRoom >= aboveRoom;
  const room = goesBelow ? belowRoom : aboveRoom;
  if (room < MIN_PLACE_BAND) {
    return null;
  }
  const scale = fitWidth * Math.min(1, room / height);
  const width = Math.round(picture.width * scale);
  height = Math.round(picture.height * scale);
  const left = Math.max(0, Math.min(lasso.left, page.width - width));
  const top = goesBelow ? below : aboveRoom - height;
  return {left, top, right: left + width, bottom: top + height};
}

/** The picture scaled down, keeping its proportions, to fit `width` x `height`; never up. */
function fitInto(picture: Picture, width: number, height: number): Picture {
  const scale = Math.min(1, width / picture.width, height / picture.height);
  return {
    width: Math.round(picture.width * scale),
    height: Math.round(picture.height * scale),
  };
}

/**
 * Beside the word: to its right, top-aligned, else to its left when that side has more room;
 * shrunk into that band. Null when neither side has MIN_PLACE_BAND, so the caller places it below.
 */
function besideRect(lasso: Rect, picture: Picture, page: Size): Rect | null {
  const rightRoom = Math.max(0, page.width - lasso.right - PLACE_GAP);
  const leftRoom = Math.max(0, lasso.left - PLACE_GAP);
  const goesRight = picture.width <= rightRoom || rightRoom >= leftRoom;
  const size = fitInto(
    picture,
    goesRight ? rightRoom : leftRoom,
    Math.max(0, page.height - lasso.top),
  );
  if (size.width < MIN_PLACE_BAND || size.height < MIN_PLACE_BAND) {
    return null;
  }
  const left = goesRight
    ? lasso.right + PLACE_GAP
    : lasso.left - PLACE_GAP - size.width;
  const top = Math.max(0, Math.min(lasso.top, page.height - size.height));
  return {left, top, right: left + size.width, bottom: top + size.height};
}

/** True when the two rects share area; touching edges do not count. */
function crosses(a: Rect, b: Rect): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

/** True when no occupied rect crosses `rect`. */
export function isFree(rect: Rect, occupied: readonly Rect[]): boolean {
  return !occupied.some(other => crosses(rect, other));
}

/**
 * Why a lasso of `rect` could take the person's ink, or null when it cannot (#168, #234): the
 * device's rect lasso selects every element inside the rect, strokes included, so a placed element
 * is lassoed only when the whole page was read and nothing else crosses its rect. A partial read
 * refuses, as Device Link learned (#152).
 */
export function inkUnderRect(
  rect: Rect,
  read: OccupiedRead | null,
): string | null {
  if (read === null) {
    return "the page's ink is not known";
  }
  if (!read.complete) {
    return "only part of the page's ink is known";
  }
  const others = read.rects.filter(
    other => crosses(rect, other),
  ).length;
  return others > 0 ? `${others} other elements in the rect` : null;
}

/**
 * The first free place for `rect`'s size near the word (#152): moved down past each occupied rect
 * it crosses, PLACE_GAP below it, until it is free or leaves the page; else the same upwards from
 * PLACE_GAP above the word. Null when neither direction has a free place of that size; it never
 * shrinks the rect.
 */
export function freeRect(
  lasso: Rect,
  rect: Rect,
  page: Size,
  occupied: readonly Rect[],
): Rect | null {
  const width = rect.right - rect.left;
  const height = rect.bottom - rect.top;
  const at = (top: number): Rect => ({
    left: rect.left,
    top,
    right: rect.left + width,
    bottom: top + height,
  });
  for (let top = lasso.bottom + PLACE_GAP; top + height <= page.height; ) {
    const hits = occupied.filter(other => crosses(at(top), other));
    if (hits.length === 0) {
      return at(top);
    }
    top = Math.max(...hits.map(hit => hit.bottom)) + PLACE_GAP;
  }
  for (let bottom = Math.min(lasso.top, page.height) - PLACE_GAP; bottom - height >= 0; ) {
    const hits = occupied.filter(other => crosses(at(bottom - height), other));
    if (hits.length === 0) {
      return at(bottom - height);
    }
    bottom = Math.min(...hits.map(hit => hit.top)) - PLACE_GAP;
  }
  return null;
}

/** Today's below rect moved into free space when the page's ink is known; else it as it is. */
function freeBelowRect(
  lasso: Rect,
  picture: Picture,
  page: Size,
  occupied: readonly Rect[],
): Rect | null {
  const rect = belowRect(lasso, picture, page);
  if (!rect || isFree(rect, occupied)) {
    return rect;
  }
  return freeRect(lasso, rect, page, occupied) ?? rect;
}

/**
 * The picture's rect for the person's placement; null when it fits nowhere near the word.
 * `occupied` holds the page's other strokes, pictures and text boxes (#152): below and beside
 * avoid them when a free place exists, else keep today's rect.
 */
export function placeRect(
  lasso: Rect,
  picture: Picture,
  page: Size,
  placement: Placement = 'below',
  occupied: readonly Rect[] = [],
): Rect | null {
  // Nothing goes under the note's page bar or toolbar (#577).
  return inSafeArea(page, (area, at) => placeIn(at(lasso), picture, area, placement, occupied.map(at)));
}

/**
 * `place` run in the page's safe area as if it were a page of its own: its rects moved by `at` to the
 * area's top-left corner, and the rect it answers moved back onto the page.
 */
function inSafeArea<R extends Rect | null>(page: Size, place: (area: Size, at: (rect: Rect) => Rect) => R): R {
  const safe = safeArea(page);
  const move = (rect: Rect, x: number, y: number): Rect => ({
    left: rect.left + x,
    top: rect.top + y,
    right: rect.right + x,
    bottom: rect.bottom + y,
  });
  const area = {width: safe.right - safe.left, height: safe.bottom - safe.top};
  const placed = place(area, rect => move(rect, -safe.left, -safe.top));
  return (placed && move(placed, safe.left, safe.top)) as R;
}

function placeIn(
  lasso: Rect,
  picture: Picture,
  area: Size,
  placement: Placement,
  occupied: readonly Rect[],
): Rect | null {
  switch (placement) {
    case 'beside': {
      const beside = besideRect(lasso, picture, area);
      return beside && isFree(beside, occupied)
        ? beside
        : freeBelowRect(lasso, picture, area, occupied);
    }
    case 'below':
      return freeBelowRect(lasso, picture, area, occupied);
  }
}

/**
 * Where a picture of `picture`'s size goes on a page with no lasso to place it by (#540): its size
 * scaled down to fit the page, at the place that crosses the fewest of `occupied`, the centre
 * first, then the nearest to it. Each candidate sits FRAME_CLEAR or PLACE_GAP from an occupied
 * rect's side, or PLACE_GAP from the page's edge, so a free place is found whenever one of that size exists beside
 * the ink; among places crossing as few, one with fewer elements nearer than FRAME_CLEAR wins.
 */
export function freePlaceRect(picture: Picture, page: Size, occupied: readonly Rect[]): Rect {
  // Nothing goes under the note's page bar or toolbar (#577).
  return inSafeArea(page, (area, at) => freePlaceIn(picture, area, occupied.map(at)));
}

function freePlaceIn(picture: Picture, page: Size, occupied: readonly Rect[]): Rect {
  const near = occupied.map(o => ({
    left: o.left - FRAME_CLEAR,
    top: o.top - FRAME_CLEAR,
    right: o.right + FRAME_CLEAR,
    bottom: o.bottom + FRAME_CLEAR,
  }));
  const scale = Math.min(1, page.width / picture.width, page.height / picture.height);
  const width = Math.floor(picture.width * scale);
  const height = Math.floor(picture.height * scale);
  const centre = {left: Math.floor((page.width - width) / 2), top: Math.floor((page.height - height) / 2)};
  // Beside each element at FRAME_CLEAR, and at PLACE_GAP for a page too full to keep FRAME_CLEAR.
  const sides = (start: number, end: number, size: number) =>
    [PLACE_GAP, FRAME_CLEAR].flatMap(gap => [end + gap, start - gap - size]);
  const lefts = [centre.left, PLACE_GAP, page.width - width - PLACE_GAP, ...occupied.flatMap(o => sides(o.left, o.right, width))];
  const tops = [centre.top, PLACE_GAP, page.height - height - PLACE_GAP, ...occupied.flatMap(o => sides(o.top, o.bottom, height))];
  const fits = (value: number, room: number) => value >= 0 && value <= room;
  let best: {rect: Rect; hits: number; close: number; distance: number} | null = null;
  for (const left of lefts.filter(value => fits(value, page.width - width))) {
    for (const top of tops.filter(value => fits(value, page.height - height))) {
      const rect = {left, top, right: left + width, bottom: top + height};
      const hits = occupied.filter(other => crosses(rect, other)).length;
      const close = near.filter(other => crosses(rect, other)).length;
      const distance = Math.hypot(left - centre.left, top - centre.top);
      const better =
        !best ||
        hits < best.hits ||
        (hits === best.hits && (close < best.close || (close === best.close && distance < best.distance)));
      if (better) {
        best = {rect, hits, close, distance};
      }
    }
  }
  // The centre always fits, so a candidate is always found.
  return best!.rect;
}

/** The plugin's SDK calls and failure shape that placeAtLasso needs. */
export type PlaceHost<F extends {ok: false; message: string}> = {
  /** The SDK's picture element type. */
  pictureType: number;
  createElement(type: number): Promise<Outcome<Record<string, unknown>, F>>;
  insertPageElements(
    elements: object[],
    page: number,
    layer: number,
  ): Promise<Outcome<boolean, F>>;
  failure(message: string): F;
  logged?: Logged<F>;
  /** One line for the plugin's log. */
  log?: (line: string) => void;
};

/** Inserts the picture beside the lasso; its value is the rect the picture was placed at. */
export async function placeAtLasso<F extends {ok: false; message: string}>(
  host: PlaceHost<F>,
  path: string,
  picture: Picture,
  place: LassoPlace,
  placement: Placement = 'below',
): Promise<Outcome<Rect, F>> {
  const occupied = place.occupied ?? [];
  const rect = placeRect(place.words ?? place.rect, picture, place.pageSize, placement, occupied);
  if (!rect) {
    return host.failure(`no band of ${MIN_PLACE_BAND} px beside the lasso`);
  }
  if (!isFree(rect, occupied)) {
    host.log?.(`place: no free place of ${rect.right - rect.left} x ${rect.bottom - rect.top} px, today's place over the ink`);
  }
  return insertPictureAt(host, path, rect, place.page);
}

/** Inserts the picture as a Picture element at `rect` on `page`; its value is that rect (#109, #540). */
export async function insertPictureAt<F extends {ok: false; message: string}>(
  host: PlaceHost<F>,
  path: string,
  rect: Rect,
  page: number,
): Promise<Outcome<Rect, F>> {
  const logged = loggerOf(host);
  const created = await logged('createElement(picture)', () =>
    host.createElement(host.pictureType),
  );
  if (!created.ok) {
    return created;
  }
  const element = {
    ...created.value,
    type: host.pictureType,
    pageNum: page,
    layerNum: 0,
    picture: {picturePath: path, rect},
  };
  const inserted = await logged(
    `insertPageElements(picture at ${JSON.stringify(rect)})`,
    () => host.insertPageElements([element], page, 0),
  );
  if (!inserted.ok) {
    return inserted;
  }
  return inserted.value
    ? {ok: true, value: rect}
    : host.failure('insertPageElements answered false');
}
