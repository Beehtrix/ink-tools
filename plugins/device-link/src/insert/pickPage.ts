/**
 * «Insert PDF Page…» (#710): the tablet's own file picker opens from the open note, the person
 * picks a PDF and then a page number in `PageNumberView`, and that one page goes onto the current
 * page as a picture, as a received one does. A one-page PDF asks no number. The PDF is the
 * person's own and is never moved or removed; the PNG of its page lives in Device Link's temporary
 * folder until the next receive or insert removes it, as the host may still read it (#196).
 */
import type {PickFile, Result} from '@ink-tools/sn-adapter/official';
import {copy} from '../copy';
import {tempDir} from '../send/sendPng';

/** Where the session is, for the view. */
export type PageAskState = {phase: 'idle'} | {phase: 'asking'; name: string; count: number};

const IDLE: PageAskState = {phase: 'idle'};
let state: PageAskState = IDLE;
let answer: ((page: number | null) => void) | null = null;
const listeners = new Set<(next: PageAskState) => void>();

function setState(next: PageAskState): void {
  state = next;
  listeners.forEach(listener => listener(next));
}

export function pageAskState(): PageAskState {
  return state;
}

/** Calls `listener` on each change; answers the call that stops it. */
export function onPageAskState(listener: (next: PageAskState) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Shows the page question and answers the page picked, or null when the person cancelled. */
export function askPage(name: string, count: number): Promise<number | null> {
  return new Promise(resolve => {
    answer = resolve;
    setState({phase: 'asking', name, count});
  });
}

/** The view's answer: a page from 1 to the count, or null for Cancel and Back. */
export function answerPage(page: number | null): void {
  const resolve = answer;
  answer = null;
  setState(IDLE);
  resolve?.(page);
}

export type PickPageDeps = {
  pick(options: PickFile): Promise<Result<string | null>>;
  pluginDir(): Promise<Result<string>>;
  count(pdf: string): Promise<Result<number>>;
  /** Writes page `page` (from 1) of the PDF to `png`; answers the path. */
  render(pdf: string, png: string, page: number): Promise<Result<string>>;
  /** The page the person picks, or null when they cancel. */
  ask(name: string, count: number): Promise<number | null>;
  /** Places the PNG on the page and answers the toast line. */
  place(png: string): Promise<string>;
  /** A name part that differs between presses, so two pages never share one file. */
  stamp(): string;
  /**
   * Runs the draw and the place with the «Loading…» strip on, so the view shows no other screen
   * between the page question and the toast (#710's interface audit).
   */
  run<T>(task: () => Promise<T>): Promise<T>;
  /** Closes the view after a press that places nothing. */
  close(): void;
  log(line: string): void;
};

/** The PNG one press writes, in the temporary folder. */
export function insertedPagePath(pluginDir: string, page: number, stamp: string): string {
  return `${tempDir(pluginDir)}/insert-page-${stamp}-${page}.png`;
}

/** The file's name without its folder, for the view's title. */
function fileName(path: string): string {
  return path.slice(path.lastIndexOf('/') + 1);
}

/** Closes the view and answers `line`, for a press that places nothing. */
function endWith<T>(deps: PickPageDeps, line: T): T {
  deps.close();
  return line;
}

/** The toast line of one press, or null when the person cancelled. */
export async function insertDocumentPage(deps: PickPageDeps): Promise<string | null> {
  const ended = (line: string | null) => endWith(deps, line);
  const picked = await deps.pick({suffixes: ['pdf'], title: copy.insertPageTitle});
  if (!picked.ok) {
    deps.log(`insert page: the picker failed: ${picked.code} ${picked.message}`);
    return ended(copy.pickFailed);
  }
  if (picked.value === null) {
    return ended(null);
  }
  const pdf = picked.value;
  if (!pdf.startsWith('/') || !pdf.toLowerCase().endsWith('.pdf')) {
    deps.log('insert page: the picked file is no PDF path');
    return ended(copy.fileUnreadable);
  }
  const count = await deps.count(pdf);
  if (!count.ok) {
    deps.log(`insert page: the PDF was not read: ${count.moduleCode ?? count.code}`);
    return ended(count.moduleCode === 'BROKEN' ? copy.pdfBroken : copy.fileUnreadable);
  }
  const page = count.value === 1 ? 1 : await deps.ask(fileName(pdf), count.value);
  if (page === null) {
    return ended(null);
  }
  if (!Number.isInteger(page) || page < 1 || page > count.value) {
    deps.log(`insert page: page ${page} of ${count.value} is refused`);
    return ended(copy.pageOutOfRange);
  }
  return deps.run(() => drawAndPlace(deps, pdf, page));
}

/** Draws page `page` of the PDF to the temporary folder and places it; the toast line. */
async function drawAndPlace(deps: PickPageDeps, pdf: string, page: number): Promise<string | null> {
  const ended = (line: string) => endWith(deps, line);
  const dir = await deps.pluginDir();
  if (!dir.ok) {
    deps.log(`insert page: the plugin folder is unread: ${dir.code} ${dir.message}`);
    return ended(copy.insertPageFailed);
  }
  const rendered = await deps.render(pdf, insertedPagePath(dir.value, page, deps.stamp()), page);
  if (!rendered.ok) {
    deps.log(`insert page: page ${page} was not drawn: ${rendered.moduleCode ?? rendered.code}`);
    if (rendered.moduleCode === 'PAGE') {
      return ended(copy.pageOutOfRange);
    }
    return ended(rendered.moduleCode === 'BROKEN' ? copy.pdfBroken : copy.insertPageFailed);
  }
  return deps.place(rendered.value);
}
