/**
 * One Headings press (#252): the lassoed handwriting becomes a native title of the level's style,
 * then the lasso box moves to the heading's place, on its own line at the leading margin, at the
 * size Settings › «Heading Size» names (levels.ts `placement`, owner D90). Making the title clears the lasso on the tablet, so the press lassoes the
 * title's strokes again by their rect before it moves them, as docs/supernote.md's lasso rule says
 * for a call that clears the lasso. It runs over a host interface, so the tests use a fake page;
 * `DEVICE_HOST` is the tablet's.
 */
import {rectProblem, type Rect, type Size} from '@ink-tools/ink-core';
import {
  getLassoRect,
  lassoElements,
  resizeLassoRect,
  Result,
  setLassoTitle,
  type TitleStyle,
} from '@ink-tools/sn-adapter/official';
import type {Problem} from '@ink-tools/ui-kit';
import {copy} from '../copy';
import {working} from '../working';
import {currentPageSize} from '../pageSize';
import {lookupLog, UNPLACED, whyNot} from '../textBox';
import {getSettings} from '../profile';
import {moveFirstWait} from '../settings';
import {levelStyle, placement, type HeadingLevel, type HeadingSize} from './levels';

export type HeadingHost = {
  lassoRect: () => Promise<Result<Rect>>;
  /** Settings › «Heading Size», read at each press (owner D90). */
  size: () => Promise<HeadingSize>;
  /** The settings file's `headings.moveFirstWaitMs`, or null for the default order (#252). */
  moveFirst: () => Promise<number | null>;
  /** Lets `ms` pass between the move and the title of the move-first order. */
  wait: (ms: number) => Promise<void>;
  pageSize: () => Promise<Result<Size>>;
  setTitle: (style: TitleStyle) => Promise<Result<boolean>>;
  /** Lassoes the strokes inside a page rect again. */
  select: (rect: Rect) => Promise<Result<boolean>>;
  resize: (rect: Rect) => Promise<Result<boolean>>;
  /** Holds a failure on the tablet on the Error state, with its reason and Close (#256). */
  fail: (problem: Problem) => void;
  log: (line: string) => void;
};

/** The Error state of a heading the tablet could not make (#256). */
const FAILED: Problem = {what: copy['heading.failed'], reason: copy['heading.failedReason']};

/** The title stays, but its strokes did not reach the margin (#438). */
const NOT_MOVED: Problem = {what: copy['heading.notMoved']};

/** How a press ended: the Error state it held names it to the person (#438). */
export type HeadingOutcome =
  | {ok: true; rect: Rect}
  | {ok: false; why: 'lasso' | 'page' | 'unplaced' | 'title' | 'relasso' | 'resize'};

/**
 * Makes the lasso a heading of `level`. Nothing changes when the lasso or the page cannot be read,
 * or the lasso is a pasted piece with no place on the page yet (#165). A failed title leaves the
 * lasso untouched; a failed lasso again or resize keeps the title and says so. A second press on a heading only
 * changes its style, since the host's title call changes a lassoed title's style.
 */
export async function applyHeading(
  level: HeadingLevel,
  host: HeadingHost,
): Promise<HeadingOutcome> {
  const tag = `heading ${level}`;
  const started = Date.now();
  // The two reads are independent bridge calls: asked together, the press waits for one round trip
  // instead of two (device round 7 measured 1.07 s for a warm press, #252).
  const [rect, page, size, moveFirst] = await Promise.all([
    host.lassoRect(),
    host.pageSize(),
    host.size(),
    host.moveFirst(),
  ]);
  // Each step's time in the done line, so a device round reads where a slow press waits (#252).
  let mark = started;
  const lap = () => {
    const now = Date.now();
    const ms = now - mark;
    mark = now;
    return ms;
  };
  const reads = lap();
  if (!rect.ok) {
    host.log(`${tag}: lasso failed: ${rect.code} ${rect.message}`);
    host.fail({what: copy['heading.noLasso']});
    return {ok: false, why: 'lasso'};
  }
  if (!page.ok) {
    host.log(`${tag}: page size failed: ${page.code} ${page.message}`);
    host.fail(FAILED);
    return {ok: false, why: 'page'};
  }
  const problem = rectProblem(rect.value, page.value);
  const target = problem ? null : placement(rect.value, page.value, size);
  if (!target) {
    host.log(`${tag}: ${problem ?? 'no place on the page'}`);
    host.fail(UNPLACED);
    return {ok: false, why: 'unplaced'};
  }
  if (moveFirst !== null) {
    return moveThenTitle(level, host, target, moveFirst, {tag, started, reads, lap});
  }
  const titled = await host.setTitle(levelStyle(level));
  const title = lap();
  if (!titled.ok || !titled.value) {
    host.log(`${tag}: setLassoTitle ${whyNot(titled)}`);
    host.fail(FAILED);
    return {ok: false, why: 'title'};
  }
  // The title cleared the lasso (device round 6, #252): lasso its strokes again by their rect.
  const selected = await host.select(rect.value);
  const relasso = lap();
  if (!selected.ok || !selected.value) {
    host.log(`${tag}: lassoElements ${whyNot(selected)}`);
    host.fail(NOT_MOVED);
    return {ok: false, why: 'relasso'};
  }
  const resized = await host.resize(target);
  if (!resized.ok || !resized.value) {
    host.log(`${tag}: resizeLassoRect ${whyNot(resized)}`);
    host.fail(NOT_MOVED);
    return {ok: false, why: 'resize'};
  }
  const move = lap();
  host.log(
    `${tag}: done at ${JSON.stringify(target)} in ${Date.now() - started} ms ` +
      `(reads ${reads}, title ${title}, lasso again ${relasso}, move ${move})`,
  );
  return {ok: true, rect: target};
}

/**
 * The other order, behind the settings file's `headings.moveFirstWaitMs` (#252): move the lassoed
 * strokes, which keeps them lassoed, wait, then title them, so no second lasso is needed. With the
 * title 15 to 46 ms after the move, 6 of 7 titles stayed at the old place (device round 9); a wait
 * long enough for NOTE to commit the move is what a device round measures. A failed move changes
 * nothing; a failed title leaves the strokes moved, untitled, and says so.
 */
async function moveThenTitle(
  level: HeadingLevel,
  host: HeadingHost,
  target: Rect,
  waitMs: number,
  at: {tag: string; started: number; reads: number; lap: () => number},
): Promise<HeadingOutcome> {
  const resized = await host.resize(target);
  const move = at.lap();
  if (!resized.ok || !resized.value) {
    host.log(`${at.tag}: resizeLassoRect ${whyNot(resized)}`);
    host.fail(NOT_MOVED);
    return {ok: false, why: 'resize'};
  }
  await host.wait(waitMs);
  const waited = at.lap();
  const titled = await host.setTitle(levelStyle(level));
  const title = at.lap();
  if (!titled.ok || !titled.value) {
    host.log(`${at.tag}: setLassoTitle ${whyNot(titled)}`);
    host.fail(FAILED);
    return {ok: false, why: 'title'};
  }
  host.log(
    `${at.tag}: done at ${JSON.stringify(target)} in ${Date.now() - at.started} ms, move first ` +
      `(reads ${at.reads}, move ${move}, wait ${waited}, title ${title})`,
  );
  return {ok: true, rect: target};
}

export const DEVICE_HOST: HeadingHost = {
  lassoRect: getLassoRect,
  size: async () => (await getSettings()).headings.size,
  moveFirst: async () => moveFirstWait((await getSettings()).headings),
  // No timer: one never fired with the plugin view closed (Collection, device round 9), and a
  // Heading press opens none before 1 s. So the wait spends its time on lasso reads, which answer.
  wait: async ms => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      await getLassoRect();
    }
  },
  pageSize: currentPageSize,
  setTitle: setLassoTitle,
  select: lassoElements,
  resize: resizeLassoRect,
  fail: problem => working.hold(problem),
  log: lookupLog,
};

/**
 * How long a press runs before the «Loading…» strip opens the plugin view: the press's own limit,
 * under 1 s (#252). The strip at once opened a full-screen plugin view over the note while the host
 * made the title and lassoed again; those two host steps took 0.85 to 1.0 s of a warm press
 * (tablet shift 31), against 184 to 299 ms for a lasso with no view opening (docs/supernote.md).
 * A press that ends before the delay opens no view, as Image Editing's edits (`STRIP_AFTER_MS`).
 * That the view's opening slowed the host is [inference] until the next device round's done lines.
 */
export const HEADING_STRIP_AFTER_MS = 1000;

/** The press of one «Heading N» button, on the tablet, under the strip of `run` (index.js). */
export function headingLasso(
  level: HeadingLevel,
  run: typeof working.run = working.run,
): Promise<HeadingOutcome> {
  return run(() => applyHeading(level, DEVICE_HOST), {showAfterMs: HEADING_STRIP_AFTER_MS});
}
