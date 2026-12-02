/**
 * The note pages a game reads and writes (#386), through sn-adapter's official tier and the
 * plugin's page file module. A new puzzle is a PNG named by its code in the plugin's hidden folder,
 * which Supernote Cloud does not sync, inserted as the background of a new page after the current
 * one; the note keeps the background (#377). A successful insert reloads the note and ends this
 * JavaScript (device round, #386), so the picture is deleted right after the insert when this
 * JavaScript still runs, and else by the next game view, which deletes the page files an earlier one
 * left (#541, FILE:DELETE). The page's background then reads `user_<code>`, so «Check» and «Show
 * solution» find the puzzle of the current page again from it, and the plugin stores no puzzle; it
 * keeps only each game's last choices (`kept.ts`, #569).
 *
 * «This page» puts the puzzle on the current page when it is empty (#662). No call sets an existing
 * page's background, so the new page goes in after it, then the empty page is removed: the order that
 * works on every note, a one-page note too (`docs/supernote.md`, measured on the Manta).
 */
import {NativeModules} from 'react-native';
import {
  fail,
  getCurrentFilePath,
  getCurrentPageNum,
  getElements,
  getPageKeyWords,
  getPageSize,
  insertPageAfter,
  jumpToPage,
  NO_TEXT_MESSAGE,
  ok,
  onSavedPage,
  pageTemplate,
  recognizeElements,
  closePluginView,
  pluginDataFolder,
  removeNotePage,
  showPluginView,
  saveCurrentNote,
  strokePoints,
  STROKE_TYPE,
  THROWN_CODE,
  type Result,
} from '@ink-tools/sn-adapter/official';
import {toBase64, type InkStroke, type Orientation, type ReadText} from '@ink-tools/puzzle-core';

/** The native module of `PageFileModule.java`. */
export const PAGE_FILE_MODULE = 'PuzzlesPages';

/** The failure when the page file module is not registered, for each of its callers. */
export const PAGE_MODULE_MISSING = `${PAGE_FILE_MODULE} is not loaded; check reactPackages`;

/**
 * Where a page PNG waits for its insert: the plugin's folder of the hidden `.data/plugin/`, never
 * `MyStyle/`, whose every file Supernote Cloud uploads within seconds (`docs/supernote.md`, #386).
 */
export const PAGE_FOLDER = `${pluginDataFolder('inktools-puzzles')}/pages`;

/** Where a new puzzle goes: on a new page after the current one, or on the current empty page (#662). */
export type Place = 'after' | 'this';

/** The page the person is on. */
export type Here = {
  notePath: string;
  /** From 0, as `getCurrentPageNum` counts. */
  page: number;
  size: {width: number; height: number};
  orientation: Orientation;
};

export type PagePorts = {
  here: () => Promise<Result<Here>>;
  /** The puzzle code the page's background names, or null for a page no game made. */
  codeOf: (here: Here) => Promise<Result<string | null>>;
  /** Whether the page holds no element, no keyword and no puzzle background, so a puzzle may go on it (#662). */
  empty: (here: Here) => Promise<Result<boolean>>;
  /**
   * Puts `png`, named by `code`, on a new page after `here`, or with `place` «this» in the place of
   * `here`, which must still be empty once the note saved. A success may never answer: the note
   * reload of the insert can end this JavaScript.
   */
  insert: (here: Here, code: string, png: Uint8Array, place?: Place) => Promise<Result<true>>;
  /** Deletes the page files earlier inserts left; how many. */
  clear: () => Promise<Result<number>>;
  /** Closes the plugin's view, so the note shows the new page; `show` opens it again on a failure. */
  hide: () => Promise<unknown>;
  show: () => Promise<unknown>;
  /** The page's strokes in page pixels, as the note saved them. */
  ink: (here: Here) => Promise<Result<InkStroke<object>[]>>;
  /** The tablet's recognition of some strokes of `here`. */
  read: (here: Here, elements: object[]) => Promise<ReadText>;
  log: (line: string) => void;
};

/** The template name of a page inserted from `<code>.png`; the device check confirms the form (#386). */
const USER_TEMPLATE = /^user_(.+?)(?:\.png)?$/i;

/** The code in a page background's name, or null when no Puzzles page has that background. */
export function codeOfTemplate(name: string): string | null {
  return USER_TEMPLATE.exec(name)?.[1] ?? null;
}

type PageFiles = {
  writeBase64: (path: string, base64: string) => Promise<boolean>;
  removePages: (folder: string) => Promise<number>;
};

/** Calls the page file module, its absence or its throw a failure. */
async function pageFiles<T>(modules: Record<string, unknown>, what: string, call: (files: PageFiles) => Promise<T>): Promise<Result<T>> {
  const files = modules[PAGE_FILE_MODULE] as PageFiles | undefined;
  if (!files) {
    return fail(THROWN_CODE, PAGE_MODULE_MISSING);
  }
  try {
    return ok(await call(files));
  } catch (error) {
    return fail(THROWN_CODE, `${what}: ${String((error as Error)?.message ?? error)}`);
  }
}

export function devicePages(modules: Record<string, unknown> = NativeModules, clock: () => number = Date.now): PagePorts {
  const log = (line: string) => console.log(`Puzzles: ${line}`);
  const since = (start: number) => `${Math.round(clock() - start)} ms`;
  const codeOf = async (here: Here): Promise<Result<string | null>> => {
    const template = await pageTemplate(here.notePath, here.page);
    return template.ok ? ok(codeOfTemplate(template.value.name)) : template;
  };
  // A keyword is a footer entry, not an element, so it is read on its own: «This page» removes the
  // page, and a page that holds only a typed keyword would lose it (#662 review).
  const empty = async (here: Here): Promise<Result<boolean>> => {
    const [elements, keywords, code] = await Promise.all([
      getElements(here.page, here.notePath),
      getPageKeyWords(here.notePath, here.page),
      codeOf(here),
    ]);
    if (!elements.ok) {return elements;}
    if (!keywords.ok) {return keywords;}
    if (!code.ok) {return code;}
    return ok(elements.value.length === 0 && keywords.value.length === 0 && code.value === null);
  };
  return {
    log,
    empty,
    here: async () => {
      // Two independent reads, asked at once (#602).
      const [notePath, page] = await Promise.all([getCurrentFilePath(), getCurrentPageNum()]);
      if (!notePath.ok) {return notePath;}
      if (!page.ok) {return page;}
      const size = await getPageSize(notePath.value, page.value);
      if (!size.ok) {return size;}
      const orientation = size.value.width > size.value.height ? 'landscape' : 'portrait';
      return ok({notePath: notePath.value, page: page.value, size: size.value, orientation});
    },
    codeOf,
    clear: async () => {
      const removed = await pageFiles(modules, `${PAGE_FOLDER} was not cleared`, files => files.removePages(PAGE_FOLDER));
      log(`cleared ${PAGE_FOLDER}: ${removed.ok ? removed.value : removed.message}`);
      return removed;
    },
    hide: () => closePluginView(),
    show: () => showPluginView(),
    insert: async (here, code, png, place = 'after') => {
      const path = `${PAGE_FOLDER}/${code}.png`;
      // Each step after the encode timed apart (#602): the write, the save, then the insert. The
      // `inserting` line goes out before the insert, whose note reload can end this JavaScript, so a
      // device round reads the time to the page shown from that line to the note's own reload.
      let at = clock();
      const written = await pageFiles(modules, `${path} was not written`, files => files.writeBase64(path, toBase64(png)));
      log(`${code}: write ${since(at)}`);
      if (!written.ok) {return written;}
      if (!written.value) {return fail(THROWN_CODE, `${path} was not written`);}
      // An insert reloads the note, so an edit the Note app holds unsaved would be lost (#524).
      at = clock();
      const timedSave = async () => {
        const saved = await saveCurrentNote();
        log(`${code}: save ${since(at)}, inserting after page ${here.page}`);
        at = clock();
        return saved;
      };
      // «This page» removes the page, so it is read again once saved: ink written since the view
      // read it stops the insert, and nothing is removed (#662).
      const insertAfterSave = async (): Promise<Result<boolean>> => {
        if (place === 'this') {
          const blank = await empty(here);
          if (!blank.ok) {return blank;}
          if (!blank.value) {return fail(THROWN_CODE, `page ${here.page} is no longer empty`);}
        }
        return insertPageAfter(here.notePath, here.page, path);
      };
      const inserted = await onSavedPage(insertAfterSave, timedSave);
      if (inserted.ok) {log(`${code}: insert ${since(at)}`);}
      if (!inserted.ok) {return inserted;}
      if (!inserted.value) {return fail(THROWN_CODE, 'insertNotePage answered false');}
      // «This page»: the empty page goes, so the new one takes its place. A refused removal leaves
      // the empty page before the puzzle's, which loses nothing, so it is only logged (#662).
      let target = here.page + 1;
      if (place === 'this') {
        at = clock();
        const removed = await removeNotePage(here.notePath, here.page);
        const gone = removed.ok && removed.value;
        log(`${code}: remove page ${here.page} ${gone ? since(at) : `refused: ${removed.ok ? 'answered false' : removed.message}`}`);
        if (gone) {target = here.page;}
      }
      // The note reloads on the page it showed, so the new page was one turn away (device round,
      // #602): show it. The page is in the note either way, so a refused jump is only logged.
      at = clock();
      const shown = await jumpToPage(target);
      log(`${code}: show page ${target} ${shown.ok ? since(at) : `refused: ${shown.message}`}`);
      // The note keeps its own copy of the background (device round, #541), so the picture goes now;
      // when the note reload ended this JavaScript first, the next game view's `clear` deletes it.
      // The page is in the note either way, so a refused delete is logged, never the insert's failure.
      const removed = await pageFiles(modules, `${path} was not deleted`, files => files.removePages(PAGE_FOLDER));
      log(`after the insert, ${removed.ok ? `deleted ${removed.value} page files` : removed.message}`);
      return ok(true);
    },
    ink: async here => {
      // The newest strokes are in the file only once the note saved (#296).
      const saved = await saveCurrentNote();
      if (!saved.ok) {return saved;}
      const elements = await getElements(here.page, here.notePath);
      if (!elements.ok) {return elements;}
      const strokes: InkStroke<object>[] = [];
      for (const element of elements.value) {
        if ((element as {type?: unknown}).type !== STROKE_TYPE) {continue;}
        const points = await strokePoints(element);
        if (!points.ok) {return points;}
        strokes.push({points: points.value, element});
      }
      return ok(strokes);
    },
    read: async (here, elements) => {
      const text = await recognizeElements(elements, here.size);
      if (text.ok) {return {ok: true, text: text.value.trim() === '' ? null : text.value};}
      return text.message.startsWith(NO_TEXT_MESSAGE) ? {ok: true, text: null} : {ok: false, message: text.message};
    },
  };
}
