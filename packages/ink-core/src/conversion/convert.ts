/**
 * The conversion (#187): while the mode is on, each pen-up feeds the word rule (words.ts); a
 * finished word that shapes.ts lets through is recognized at the page size, from the page's own
 * elements (#206), and ONE
 * batchUpdatePageElements call deletes its strokes and inserts a text box at its place, so the
 * page changes once per word. Nothing runs during a stroke: the work starts at pen-up, and words
 * convert one at a time. Any failure keeps the handwriting and is logged. The host does not draw a
 * plugin's batch (docs/supernote.md), so a conversion ends with `reloadFile`, only with the pen up
 * (#296), and only once the writer is idle: no word open, no pen-up unread, no word queued (#631).
 * A group of one or two strokes that reads no text joins the next word on its line (#633).
 * A word on the line of the last converted box and near it joins that box (#611).
 */
import type {Rect, Size} from '../lasso';
import {writableSize} from '../pageArea';
import {lineHeight} from '../pageText';
import {
  edgeDistance,
  type EmrRange,
  emrToPage,
  fail,
  NO_TEXT_MESSAGE,
  batchRedrawn,
  type Motion,
  offPage,
  ok,
  type Result,
  type SavedStroke,
  type StrokeTimes,
  type TextBoxInput,
  THROWN_CODE,
} from '@ink-tools/sn-adapter/official';
import {answerKept, wordKept} from './shapes';
import {boxNumber, type Conversion, lastConversion, setLastConversion} from './undo';
import {typedWidth} from './typed';
import {InkStroke, Point, rectOf, union, Word, WordOptions, WordTracker} from './words';

/** The text size for a line's letter height [inference: a typed x-height near the written one]. */
export const FONT_PER_LETTER = 1.4;
export const MIN_FONT_SIZE = 24;
export {LINE_SHARE} from '../pageText';

/**
 * The device-round probes of the conversion (#625), each a log line once per mode start: `penUpUnit`
 * the first pen-up stroke's unit, point count, first point, bounds and the page size (#206);
 * `strokeTimes` its pen times and their read cost (#296); `matchShapes` both shapes of a word's
 * first stroke, the pen-up element and the page element it matched (#206). Off at rest; a build for
 * a device round passes DEBUG_ALL to the Converter.
 */
export type ConvertDebug = {penUpUnit: boolean; strokeTimes: boolean; matchShapes: boolean};
export const DEBUG_OFF: ConvertDebug = {penUpUnit: false, strokeTimes: false, matchShapes: false};
export const DEBUG_ALL: ConvertDebug = {penUpUnit: true, strokeTimes: true, matchShapes: true};

/** MotionEvent's actions (Android): the pen touches, lifts, or the gesture is cancelled. */
export const ACTION_DOWN = 0;
export const ACTION_UP = 1;
export const ACTION_CANCEL = 3;

/** Whether the pen is on the screen; unknown when the motion listener could not register. */
export type PenState = 'up' | 'down' | 'unknown';

/** What follows a written batch (#296): a reload, or why none runs. */
export type AfterBatch = 'reload' | 'redrawn' | 'pen down' | 'pen unknown';

/**
 * A reload runs only when the batch answer shows no redraw (sn-adapter's `batchRedrawn`) and the
 * pen is up: a reload mid-stroke
 * may drop the stroke being drawn, so a pen down or unknown skips it, and the next conversion or
 * page change draws the page.
 */
export function afterBatch(answer: unknown, pen: PenState): AfterBatch {
  if (batchRedrawn(answer)) {
    return 'redrawn';
  }
  if (pen === 'down') {
    return 'pen down';
  }
  return pen === 'up' ? 'reload' : 'pen unknown';
}

/** What one word's conversion came to: converted, read as no text, or kept for another reason. */
export type Outcome = 'converted' | 'no text' | 'kept';

/**
 * A group of at most this many strokes that reads no text joins the next word (#633): on the
 * tablet one stroke of a letter alone, such as the «l» of «azul», answers `null`, and a run left
 * one such group as ink beside the typed words (#610).
 */
export const CARRY_STROKES = 2;
/**
 * The widest gap, in letter heights, between a carried group and the next word it joins [inference:
 * a word space is about one letter height, so a group farther off is not part of that word].
 */
export const CARRY_GAP_SHARE = 3;

/**
 * Whether the carried group `small` may join `word` (#633): on its line (their heights overlap)
 * and within CARRY_GAP_SHARE letter heights of it, so the joined text box stays at the word.
 */
export function joins(small: Rect, word: Word): boolean {
  const reach = CARRY_GAP_SHARE * Math.max(1, word.letterHeight);
  const gap = Math.max(small.left - word.rect.right, word.rect.left - small.right, 0);
  return small.top <= word.rect.bottom && small.bottom >= word.rect.top && gap <= reach;
}

/** The carried group and the next word as one word, the group's strokes first, as written. */
export function joined<E>(small: Word<E>, word: Word<E>): Word<E> {
  return {
    strokes: [...small.strokes, ...word.strokes],
    rect: union(small.rect, word.rect),
    letterHeight: word.letterHeight,
  };
}

/**
 * The widest gap, in letter heights, between the last converted word and the next word that joins
 * its box (#611) [inference: a word space is about one letter height, as for CARRY_GAP_SHARE].
 */
export const LINE_GAP_SHARE = 3;

/** Where a box's words were written: the union of their rects and the first word's letter height. */
export type BoxWord = Pick<Word, 'rect' | 'letterHeight'>;

/**
 * Whether `word` joins the box written over `box` (#611): on the same line (the word's middle lies
 * between the box words' top and bottom), starting right of where the box starts, and within
 * LINE_GAP_SHARE letter heights after its last word.
 */
export function joinsLine(box: BoxWord, word: Pick<Word, 'rect'>): boolean {
  const middle = (word.rect.top + word.rect.bottom) / 2;
  const reach = LINE_GAP_SHARE * Math.max(1, box.letterHeight);
  return (
    middle >= box.rect.top &&
    middle <= box.rect.bottom &&
    word.rect.left >= box.rect.left &&
    word.rect.left - box.rect.right <= reach
  );
}

/** The fields of a host element this module reads. */
export type HostElement = {uuid?: string; type?: number; numInPage?: number};

/** The SDK calls the conversion makes, each through sn-adapter; tests pass a fake. */
export type ConvertHost = {
  onPenUp(listener: (elements: object[]) => void): Result<() => void>;
  /** Pen motion, read only for down and up, so a reload never runs mid-stroke (#296). */
  onMotion(listener: (motion: Motion) => void): Result<() => void>;
  /** Draws the open page again from its file (#296). */
  reloadFile(): Promise<Result<boolean>>;
  strokePoints(element: object): Promise<Result<Point[]>>;
  /** The stroke's pen times from its recognition points; null when the host filled none (#296). */
  strokeTimes(element: object): Promise<Result<StrokeTimes | null>>;
  saveStroke(element: object): Promise<Result<SavedStroke>>;
  recycleElement(element: object): Promise<Result<true>>;
  getCurrentFilePath(): Promise<Result<string>>;
  getCurrentPageNum(): Promise<Result<number>>;
  getPageSize(path: string, page: number): Promise<Result<Size>>;
  /** The EMR range of the screen, read through its display size (#269). */
  readEmrRange(): Promise<Result<EmrRange>>;
  recognizeElements(elements: object[], size: Size): Promise<Result<string>>;
  getElements(page: number, path: string): Promise<Result<object[]>>;
  createTextBox(box: TextBoxInput): Promise<Result<object>>;
  batchUpdatePageElements(
    deleteNums: number[],
    elements: object[],
    page: number,
  ): Promise<Result<boolean>>;
  now(): number;
  setTimer(run: () => void, ms: number): unknown;
  clearTimer(timer: unknown): void;
  log(line: string): void;
};

/** The text box for `text` written where `word` was: from its top-left, one line high. */
export function textBoxFor(text: string, word: BoxWord, pageSize: Size): TextBoxInput {
  // Never under the note's page bar (#577).
  const page = writableSize(pageSize);
  const fontSize = Math.max(MIN_FONT_SIZE, Math.round(word.letterHeight * FONT_PER_LETTER));
  // Wider than the typed word by a font size each side, so the host never wraps its last letter
  // (#590). Whole pixels: the word's rect comes from converted EMR points and is fractional (#206).
  const boxWidth = Math.ceil(Math.max(word.rect.right - word.rect.left, typedWidth(text, fontSize))) + 2 * fontSize;
  const left = Math.max(0, Math.min(Math.round(word.rect.left), page.width - boxWidth));
  const line = lineHeight(fontSize);
  const top = Math.max(0, Math.min(Math.round(word.rect.top), page.height - line));
  const rect: Rect = {
    left,
    top,
    right: Math.min(page.width, left + boxWidth),
    bottom: Math.min(page.height, top + line),
  };
  return {text, rect, fontSize};
}

export class Converter {
  private tracker: WordTracker<object>;
  private stop: (() => void) | null = null;
  private stopMotion: (() => void) | null = null;
  private pen: PenState = 'unknown';
  private timer: unknown = null;
  private queue: Promise<void> = Promise.resolve();
  /** Pen-ups are read in the order they came, each at the time it came. */
  private reading: Promise<void> = Promise.resolve();
  /** The page size, read at the first pen-up of a mode start. */
  private size: Promise<Result<Size>> | null = null;
  /** Set once a pen-up stroke proved its points are EMR units (#206). */
  private emr: EmrRange | null = null;
  private unitLogged = false;
  private matchLogged = false;
  private timesLogged = false;
  /** When the last stroke whose points could not be read came, or a stroke kept after it (#229). */
  private unreadAt: number | null = null;
  /** Pen-ups received and not yet handed to the word rule (#631). */
  private unread = 0;
  /** Words handed on whose conversion has not started (#631). */
  private queued = 0;
  /**
   * A batch asked for a reload while the next word was being written (#631): a reload then took
   * 513 to 776 ms on the tablet, a stroke drawn during it was missing from the next page read, and
   * the stroke after it came past the idle time, so the next word split. It runs once idle.
   */
  private reloadWaits = false;
  /** A small group that read no text, held to join the next word (#633); its elements stay unfreed. */
  private carried: Word<object> | null = null;

  constructor(
    private readonly host: ConvertHost,
    private readonly options: WordOptions,
    private readonly debug: ConvertDebug = DEBUG_OFF,
  ) {
    this.tracker = new WordTracker<object>(options);
  }

  get running(): boolean {
    return this.stop !== null;
  }

  /** Listens for pen-up; a failed listener is the result, never a silent «on». */
  start(): Result<true> {
    if (this.stop) {
      return ok(true);
    }
    const listening = this.host.onPenUp(elements => this.onPenUp(elements));
    if (!listening.ok) {
      return listening;
    }
    this.stop = listening.value;
    // A field write per motion, nothing more: the work still starts at pen-up.
    const motion = this.host.onMotion(({action}) => {
      if (action === ACTION_DOWN) {
        this.pen = 'down';
      } else if (action === ACTION_UP || action === ACTION_CANCEL) {
        this.pen = 'up';
      }
    });
    this.stopMotion = motion.ok ? motion.value : null;
    // Before the first motion the pen is up: the press that turned the mode on has ended.
    this.pen = motion.ok ? 'up' : 'unknown';
    if (!motion.ok) {
      this.host.log(`motion listener failed: ${motion.message}: no reload after a conversion`);
    }
    // shortcut: the page size and the unit are read once per mode start; a note of another page
    // size opened while the mode stays on keeps the first one, until turning the mode off and on.
    this.size = null;
    this.emr = null;
    this.unreadAt = null;
    this.reloadWaits = false;
    this.unitLogged = false;
    this.matchLogged = false;
    this.timesLogged = false;
    return ok(true);
  }

  /**
   * Stops listening at once, so a drawing made next is never touched; the words still open are
   * dropped, as their handwriting is the person's, and their elements freed.
   */
  turnOff(): void {
    this.stop?.();
    this.stop = null;
    this.stopMotion?.();
    this.stopMotion = null;
    this.pen = 'unknown';
    if (this.timer !== null) {
      this.host.clearTimer(this.timer);
      this.timer = null;
    }
    this.free(this.tracker.reset().map(stroke => stroke.element));
    this.dropCarried();
    // The open words are dropped, so nothing is being written: a reload still waiting runs now.
    if (this.reloadWaits) {
      this.reloadWaits = false;
      this.queue = this.queue.then(() => this.reload());
    }
  }

  /** Resolves once every word handed on so far is converted or kept. */
  async idle(): Promise<void> {
    await this.reading;
    await this.queue;
  }

  private free(elements: (object | undefined)[]): void {
    elements.forEach(element => {
      if (element) {
        this.host.recycleElement(element).catch(() => {});
      }
    });
  }

  private onPenUp(elements: object[]): void {
    const at = this.host.now();
    this.unread += 1;
    this.reading = this.reading
      .then(() => this.read(elements, at))
      .catch(error =>
        this.host.log(`pen-up: ${error instanceof Error ? error.message : String(error)}`),
      )
      .finally(() => {
        this.unread -= 1;
      });
  }

  private async read(elements: object[], at: number): Promise<void> {
    for (const element of elements) {
      const {uuid, type} = element as HostElement;
      if (type !== 0 || !uuid) {
        this.free([element]);
        continue;
      }
      const raw = await this.host.strokePoints(element);
      if (!raw.ok || this.afterUnread(at)) {
        this.keepAroundUnread(element, at, raw.ok ? 'a stroke near one not read' : raw.message);
        continue;
      }
      const points = await this.toPage(raw.value);
      const rect = points.ok ? rectOf(points.value) : null;
      if (!points.ok || !rect || !this.stop) {
        this.host.log(points.ok ? 'pen-up: a stroke with no points' : `pen-up: ${points.message}`);
        this.free([element]);
        continue;
      }
      const times = await this.readTimes(element);
      const stroke: InkStroke<object> = {
        id: uuid,
        rect,
        points: points.value,
        element,
        ...(times ? {times} : {}),
      };
      this.handOn(this.tracker.add(stroke, at));
    }
    this.schedule();
  }

  /**
   * The stroke's pen times, a second word-end signal beside position (#296); a failed or empty read
   * leaves the stroke to position alone, and is logged once per mode start with the first answer.
   */
  private async readTimes(element: object): Promise<StrokeTimes | null> {
    const started = this.host.now();
    const times = await this.host.strokeTimes(element);
    if (this.debug.strokeTimes && !this.timesLogged) {
      this.timesLogged = true;
      const ms = this.host.now() - started;
      this.host.log(
        !times.ok
          ? `times: ${times.message} in ${ms} ms: position alone`
          : times.value
          ? `times: first ${times.value.startedAt} to ${times.value.endedAt}, read in ${ms} ms`
          : `times: none filled, read in ${ms} ms: position alone`,
      );
    }
    return times.ok ? times.value : null;
  }

  /** Draws the page the batch changed, when afterBatch allows it; every outcome is logged (#296). */
  private async redraw(answer: unknown): Promise<void> {
    this.host.log(`batch: answered ${String(answer)}`);
    const next = afterBatch(answer, this.pen);
    if (next !== 'reload') {
      this.host.log(`reload: not run: ${next}`);
      return;
    }
    if (this.writing()) {
      this.reloadWaits = true;
      this.host.log('reload: waits: the next word is being written');
      return;
    }
    await this.reload();
  }

  /**
   * Whether the writer is still writing (#631): a word open or waiting its grace, a pen-up not yet
   * read, or a word queued. The tracker holds a stroke for its idle time, so with none of these the
   * pen has been idle that long.
   */
  private writing(): boolean {
    return this.tracker.nextDeadline() !== null || this.unread > 0 || this.queued > 0;
  }

  /** Runs the reload a batch left waiting, once the writer is idle and the pen up (#631). */
  private async reloadIfIdle(): Promise<void> {
    if (!this.reloadWaits || this.writing() || this.pen !== 'up') {
      return;
    }
    this.reloadWaits = false;
    await this.reload();
  }

  private async reload(): Promise<void> {
    // One reload draws every batch before it, so one waiting is not run again after it.
    this.reloadWaits = false;
    const started = this.host.now();
    const reloaded = await this.host.reloadFile();
    const ms = this.host.now() - started;
    this.host.log(
      reloaded.ok
        ? `reload: answered ${String(reloaded.value)} in ${ms} ms`
        : `reload failed: ${reloaded.code} ${reloaded.message} in ${ms} ms`,
    );
  }

  /** Whether `at` comes within the idle time of a stroke whose points could not be read (#229). */
  private afterUnread(at: number): boolean {
    return this.unreadAt !== null && at - this.unreadAt < this.options.idleMs;
  }

  /**
   * A stroke whose points could not be read, such as one over MAX_STROKE_POINTS, may belong to the
   * word being written: converting the rest would leave it beside a text box, and an Undo Conversion
   * could not give it back. So that word, the words still waiting, and every stroke written within
   * the idle time after it stay on the page as written (#229).
   */
  private keepAroundUnread(element: object, at: number, why: string): void {
    this.unreadAt = at;
    const held = this.tracker.reset().map(stroke => stroke.element);
    this.free([element, ...held]);
    this.host.log(`kept: ${why}, ${held.length + 1} strokes left as written`);
  }

  /**
   * A pen-up stroke's points in page pixels, the unit words.ts and shapes.ts measure in (#206).
   * The pen-up event may hand over EMR units, while getElements gives page pixels: a point off the
   * page proves EMR, and from then on every stroke of this mode start is converted with the SDK's
   * own range for the page size.
   */
  private async toPage(raw: Point[]): Promise<Result<Point[]>> {
    this.size ??= this.readPageSize();
    const size = await this.size;
    if (!size.ok) {
      this.size = null;
      return fail(size.code, `page size: ${size.message}`);
    }
    if (!this.emr && offPage(raw, size.value)) {
      const range = await this.host.readEmrRange();
      if (!range.ok) {
        return fail(range.code, `EMR range: ${range.message}`);
      }
      this.emr = range.value;
    }
    const points = this.emr ? emrToPage(raw, size.value, this.emr) : raw;
    if (this.debug.penUpUnit && !this.unitLogged && raw.length > 0) {
      this.unitLogged = true;
      this.host.log(unitLine(raw, points, size.value, this.emr !== null));
    }
    return ok(points);
  }

  private async readPageSize(): Promise<Result<Size>> {
    const path = await this.host.getCurrentFilePath();
    if (!path.ok) {
      return path;
    }
    const page = await this.host.getCurrentPageNum();
    if (!page.ok) {
      return page;
    }
    return this.host.getPageSize(path.value, page.value);
  }

  /**
   * The page bounds of the strokes the word may be, for the strokes no uuid matched (#206): on the
   * tablet a pen-up uuid is the native cache key of that one event, and a getElements read hands
   * out new ones. The newest MATCH_WINDOW strokes of the page are read, at once.
   */
  private async candidateRects(
    word: Word,
    page: readonly object[],
  ): Promise<Map<object, Rect>> {
    const rects = new Map<object, Rect>();
    const ids = new Set(word.strokes.map(stroke => stroke.id));
    const candidates = (page as HostElement[])
      .filter(each => each.type === 0 && each.numInPage !== undefined && !ids.has(each.uuid ?? ''))
      .sort((a, b) => (b.numInPage as number) - (a.numInPage as number))
      .slice(0, Math.max(MATCH_WINDOW, word.strokes.length));
    if (candidates.length === 0 || word.strokes.every(stroke => uuidIn(page, stroke.id))) {
      return rects;
    }
    await Promise.all(
      candidates.map(async element => {
        const points = await this.host.strokePoints(element);
        const rect = points.ok ? rectOf(points.value) : null;
        if (rect) {
          rects.set(element, rect);
        }
      }),
    );
    return rects;
  }

  /** The one line `matchShapes` asks for: both shapes of the word's first stroke. */
  private async matchLine(word: Word<object>, matched: object | undefined): Promise<string> {
    const [first] = word.strokes;
    const raw = first?.element ? await this.host.strokePoints(first.element) : null;
    const pagePoints = matched ? await this.host.strokePoints(matched) : null;
    return matchShapes(
      first?.element,
      raw?.ok ? raw.value : [],
      this.emr !== null,
      matched,
      pagePoints?.ok ? pagePoints.value : [],
    );
  }

  private schedule(): void {
    if (this.timer !== null) {
      this.host.clearTimer(this.timer);
      this.timer = null;
    }
    const deadline = this.tracker.nextDeadline();
    if (deadline === null || !this.stop) {
      return;
    }
    this.timer = this.host.setTimer(() => {
      this.timer = null;
      this.handOn(this.tracker.tick(this.host.now()));
      this.schedule();
    }, Math.max(0, deadline - this.host.now()));
  }

  private handOn(words: Word<object>[]): void {
    for (const word of words) {
      this.queued += 1;
      this.queue = this.queue.then(() => {
        this.queued -= 1;
        return this.convert(word)
          .catch(error =>
            this.host.log(`convert: ${error instanceof Error ? error.message : String(error)}`),
          )
          .then(() => this.reloadIfIdle());
      });
    }
  }

  /** A carried group left as written: the mode went off, or it could not join the next word. */
  private dropCarried(): void {
    this.free((this.carried?.strokes ?? []).map(stroke => stroke.element));
    this.carried = null;
  }

  /**
   * One word: kept, or replaced in one page change. Its elements are freed, unless it is a small
   * group that read no text: that one is carried to join the next word (#633). A carried group
   * that joins no word stays as written, and the word then converts alone, as it did before.
   */
  private async convert(word: Word<object>): Promise<void> {
    const elements = word.strokes.map(stroke => stroke.element as object);
    const small = this.carried;
    this.carried = null;
    const smallElements = (small?.strokes ?? []).map(stroke => stroke.element as object);
    let carry = false;
    try {
      if (small) {
        if (joins(small.rect, word)) {
          const both = joined(small, word);
          if ((await this.replace(both, [...smallElements, ...elements])) === 'converted') {
            return;
          }
        }
        this.host.log(`kept: ${small.strokes.length} carried strokes, the word converts alone`);
      }
      const outcome = await this.replace(word, elements);
      // A word that was the next one is never carried on, and nothing is held once the mode is off.
      carry = outcome === 'no text' && !small && this.running && word.strokes.length <= CARRY_STROKES;
      if (carry) {
        this.carried = word;
        this.host.log(`carried: ${word.strokes.length} strokes read no text, they join the next word`);
      }
    } finally {
      this.free(smallElements);
      if (!carry) {
        this.free(elements);
      }
    }
  }

  private async replace(word: Word<object>, elements: object[]): Promise<Outcome> {
    const {log} = this.host;
    const shape = wordKept(word);
    if (shape) {
      // The heights say which stroke kept it, as numbers only, for the device round (#206).
      const heights = word.strokes.map(({rect}) => Math.round(rect.bottom - rect.top)).join(',');
      log(`kept: ${shape}, ${word.strokes.length} strokes, heights ${heights} px`);
      return 'kept';
    }
    const path = await this.host.getCurrentFilePath();
    const page = await this.host.getCurrentPageNum();
    if (!path.ok || !page.ok) {
      log(`kept: ${path.ok ? (page as {message: string}).message : path.message}`);
      return 'kept';
    }
    const size = await this.host.getPageSize(path.value, page.value);
    if (!size.ok) {
      log(`kept: getPageSize ${size.message}`);
      return 'kept';
    }
    // Recognition reads the page's own elements, never the pen-up ones (#206): a pen-up element's
    // native points are EMR units, while recognizeElements takes page pixels at the page size, as
    // Lookup's lassoed elements are. On the tablet every pen-up word failed with «Recognition
    // failed», while the same handwriting lassoed was read.
    const read = await this.host.getElements(page.value, path.value);
    if (!read.ok) {
      log(`kept: getElements ${read.message}`);
      return 'kept';
    }
    try {
      const rects = await this.candidateRects(word, read.value);
      const found = pageStrokesOf(word, read.value, rects);
      if (this.debug.matchShapes && !this.matchLogged) {
        this.matchLogged = true;
        log(await this.matchLine(word, found.ok ? found.value.elements[0] : undefined));
      }
      if (!found.ok) {
        log(`kept: ${found.message}`);
        return 'kept';
      }
      log(elementShape(found.value.elements, read.value.length));
      const text = await this.host.recognizeElements(found.value.elements, size.value);
      if (!text.ok) {
        log(`kept: recognizeElements ${text.message}`);
        return text.message.startsWith(NO_TEXT_MESSAGE) ? 'no text' : 'kept';
      }
      const answer = answerKept(text.value, word);
      if (answer) {
        log(`kept: ${answer} answer`);
        return answer === 'empty' ? 'no text' : 'kept';
      }
      // Kept for «Undo Conversion» before the strokes leave the page (#188).
      const saved: SavedStroke[] = [];
      for (const [index, element] of elements.entries()) {
        const one = await this.host.saveStroke(element);
        if (!one.ok) {
          log(`kept: saveStroke ${one.message}`);
          return 'kept';
        }
        // The rebuild writes page pixels (#148), so it keeps the converted points, not the raw ones.
        saved.push({...one.value, points: word.strokes[index].points});
      }
      // A word near the last box on its line joins it (#611): the box is written again with both
      // texts, in the same one page change, and keeps its first word's letter height.
      const line = lineBoxOf(lastConversion(), path.value, page.value, word, read.value);
      const words: BoxWord = line
        ? {rect: union(line.word.rect, word.rect), letterHeight: line.word.letterHeight}
        : word;
      const typed = text.value.trim();
      const box = textBoxFor(line ? `${line.box.text} ${typed}` : typed, words, size.value);
      const made = await this.host.createTextBox(box);
      if (!made.ok) {
        log(`kept: createTextBox ${made.message}`);
        return 'kept';
      }
      const nums = found.value.nums;
      const gone = line ? [...nums, line.num] : nums;
      const written = await this.host.batchUpdatePageElements(gone, [made.value], page.value);
      if (!written.ok || !written.value) {
        log(`kept: batchUpdatePageElements ${written.ok ? 'answered false' : written.message}`);
        return 'kept';
      }
      setLastConversion({
        path: path.value,
        page: page.value,
        box,
        strokes: saved,
        word: words,
        ...(line ? {previous: line.box} : {}),
      });
      log(
        `converted ${[...typed].length} characters from ${nums.length} strokes` +
          (line ? `, joined the box on its line` : ''),
      );
      await this.redraw(written.value);
      return 'converted';
    } finally {
      // The page read is freed only now: it may share its native cache with the word's strokes.
      this.free(read.value);
    }
  }
}

/**
 * The last conversion's box when `word` joins it (#611): on this page, on its line and near it, and
 * still on the page with its text, so a box the person edited or removed is never written over.
 */
function lineBoxOf(
  last: Conversion | null,
  path: string,
  page: number,
  word: Word,
  read: readonly object[],
): (Conversion & {word: BoxWord; num: number}) | null {
  if (!last?.word || last.path !== path || last.page !== page || !joinsLine(last.word, word)) {
    return null;
  }
  const num = boxNumber(last, read);
  return num.ok ? {...last, word: last.word, num: num.value} : null;
}

function bounds(points: readonly Point[]): string {
  const rect = rectOf(points);
  return rect
    ? `${Math.round(rect.left)},${Math.round(rect.top)} to ${Math.round(rect.right)},${Math.round(rect.bottom)}`
    : 'none';
}

/** The one unit line `penUpUnit` asks for. */
export function unitLine(
  raw: readonly Point[],
  points: readonly Point[],
  size: Size,
  emr: boolean,
): string {
  const [first] = raw;
  return (
    `pen-up unit: ${emr ? 'EMR' : 'page px'}, ${raw.length} points, first ${first.x},${first.y}, ` +
    `raw ${bounds(raw)}, page ${bounds(points)}, page size ${size.width} x ${size.height}`
  );
}

/** The word's strokes as the page holds them: their numbers and their page elements. */
export type PageStrokes = {nums: number[]; elements: object[]};

/**
 * The page strokes a word's strokes are looked for in, by bounds, newest first (#206). A word is
 * matched just after its idle time, so its strokes are among the newest of the page.
 * shortcut: a word written before more than MATCH_WINDOW newer strokes is kept unmatched; raise it
 * if the log shows such a word.
 */
export const MATCH_WINDOW = 40;
/**
 * The most, in page pixels, one edge of a pen-up stroke's converted bounds may differ from the
 * page's own bounds of the same stroke [inference: the EMR conversion rounds to below one pixel].
 */
export const MATCH_TOLERANCE_PX = 4;


function uuidIn(page: readonly object[], uuid: string): boolean {
  return (page as HostElement[]).some(each => each.uuid === uuid && each.numInPage !== undefined);
}

/**
 * The word's strokes in a page read, in the word's order: an earlier conversion deleted strokes
 * before them and moved the numbers. A stroke is found by its uuid, else by the page stroke whose
 * bounds (`rects`, page pixels) are nearest its own, within MATCH_TOLERANCE_PX, each page stroke
 * taken once: on the tablet the pen-up uuid is not the one getElements gives (#206). A stroke found
 * neither way keeps the word.
 */
export function pageStrokesOf(
  word: Word,
  page: readonly object[],
  rects: ReadonlyMap<object, Rect> = new Map(),
): Result<PageStrokes> {
  const byId = new Map<string, HostElement>();
  for (const element of page as HostElement[]) {
    if (element.uuid !== undefined && element.numInPage !== undefined) {
      byId.set(element.uuid, element);
    }
  }
  const found: (HostElement | undefined)[] = word.strokes.map(stroke => byId.get(stroke.id));
  const used = new Set<object>(found.filter(each => each !== undefined) as object[]);
  word.strokes.forEach((stroke, index) => {
    if (found[index]) {
      return;
    }
    let best: object | undefined;
    let bestDistance = MATCH_TOLERANCE_PX;
    for (const [element, rect] of rects) {
      const distance = edgeDistance(stroke.rect, rect);
      if (!used.has(element) && distance <= bestDistance) {
        best = element;
        bestDistance = distance;
      }
    }
    if (best) {
      used.add(best);
      found[index] = best as HostElement;
    }
  });
  const missing = found.filter(element => element === undefined).length;
  if (missing > 0) {
    return fail(
      THROWN_CODE,
      `${missing} of ${word.strokes.length} strokes of the word are not in the page read of ` +
        `${page.length} elements`,
    );
  }
  const elements = found as HostElement[];
  return ok({nums: elements.map(element => element.numInPage as number), elements});
}

function firstPoint(points: readonly Point[]): string {
  const [first] = points;
  return first ? `${Math.round(first.x)},${Math.round(first.y)}` : 'none';
}

/** One side of the match line: field names, numInPage, stroke field names, point count, first point. */
function sideShape(element: object | undefined, points: readonly Point[], unit: string): string {
  if (!element) {
    return 'none';
  }
  const {numInPage} = element as HostElement;
  const stroke = (element as {stroke?: unknown}).stroke;
  return (
    `fields ${fieldNames([element])}, numInPage ${numInPage ?? 'none'}, ` +
    `stroke fields ${fieldNames([stroke])}, ${points.length} points, first ${firstPoint(points)} ${unit}`
  );
}

/**
 * The one line `matchShapes` asks for (#206): the pen-up element and the page element of the
 * same stroke, field names, counts and the first point only, never the ink or the text.
 */
export function matchShapes(
  penUp: object | undefined,
  penUpPoints: readonly Point[],
  emr: boolean,
  page: object | undefined,
  pagePoints: readonly Point[],
): string {
  const same =
    penUp && page ? String((penUp as HostElement).uuid === (page as HostElement).uuid) : 'none';
  return (
    `match: pen-up ${sideShape(penUp, penUpPoints, emr ? 'EMR' : 'page px')}; ` +
    `page ${sideShape(page, pagePoints, 'page px')}; same uuid ${same}`
  );
}

function fieldNames(objects: readonly unknown[]): string {
  const names = new Set<string>();
  for (const each of objects) {
    if (each !== null && typeof each === 'object') {
      Object.keys(each).forEach(name => names.add(name));
    }
  }
  return names.size > 0 ? [...names].sort().join(',') : 'none';
}

/**
 * The one line saying what recognition is sent (#206): how many elements, their types, and the
 * names of their fields and stroke fields. Field names and counts only, never points or text.
 */
export function elementShape(elements: readonly object[], pageCount: number): string {
  const types = new Map<string, number>();
  for (const {type} of elements as HostElement[]) {
    const key = String(type ?? 'none');
    types.set(key, (types.get(key) ?? 0) + 1);
  }
  const typeList = [...types].map(([type, count]) => `${type}:${count}`).join(' ');
  const strokes = (elements as {stroke?: unknown}[]).map(element => element.stroke);
  return (
    `recognize: ${elements.length} page elements of ${pageCount} read, types ${typeList || 'none'}, ` +
    `fields ${fieldNames(elements)}, stroke fields ${fieldNames(strokes)}`
  );
}
