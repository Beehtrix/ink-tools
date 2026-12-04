import {PluginDocAPI, RattaFileSelector} from 'sn-plugin-lib';
import {attempt, BAD_ARGUMENT_CODE, fail, fromResponse, ok, Result, THROWN_CODE} from './result';
import {WHITE_PNG} from './image';

/**
 * The tablet's own file picker and the open document's page as a PNG, for Device Link's inserts
 * (#710). Their own tests call them.
 */

/** `selectFile`'s `selectType` for one file (sn-plugin-lib 0.2.3). */
const ONE_FILE = 1;

export type PickFile = {
  /** File extensions without the dot, any case: `['png', 'jpg']`. */
  suffixes: string[];
  /** The picker's centre title. */
  title: string;
};

/** True when `path` is absolute and ends in one of `suffixes`, ignoring case. */
export function hasSuffix(path: string, suffixes: string[]): boolean {
  const dot = path.lastIndexOf('.');
  if (!path.startsWith('/') || dot < 0) {
    return false;
  }
  const suffix = path.slice(dot + 1).toLowerCase();
  return suffixes.some(one => one.toLowerCase() === suffix);
}

/**
 * Opens the tablet's file picker for one file of `suffixes`; answers its absolute path, or null
 * when the person cancelled (the picker answers null, undefined or an empty list). A path the
 * picker gives outside `suffixes` is a failure, never a pick.
 */
export function pickFile({suffixes, title}: PickFile): Promise<Result<string | null>> {
  if (suffixes.length === 0) {
    return Promise.resolve(fail(BAD_ARGUMENT_CODE, 'no file extension to pick'));
  }
  return attempt(
    () =>
      RattaFileSelector.selectFile({
        selectType: ONE_FILE,
        suffixList: suffixes,
        maxNum: 1,
        title,
      }),
    raw => {
      if (raw === null || raw === undefined || (Array.isArray(raw) && raw.length === 0)) {
        return ok(null);
      }
      if (!Array.isArray(raw) || typeof raw[0] !== 'string') {
        return fail(THROWN_CODE, `unexpected picker answer: ${typeof raw}`);
      }
      const path = raw[0];
      return hasSuffix(path, suffixes) ? ok(path) : fail(BAD_ARGUMENT_CODE, 'the picked file is not of an accepted kind');
    },
  );
}

/**
 * Writes page `page` (0-based) of the document open on screen to `pngPath` at `size`, on white.
 * `false` from the host is a failure, never a success.
 */
export function docPageImage(
  page: number,
  pngPath: string,
  size: {width: number; height: number},
): Promise<Result<string>> {
  return attempt(
    () => PluginDocAPI.generateCurrentDocImage(page, pngPath, size, WHITE_PNG),
    raw => {
      const answer = fromResponse<boolean>(raw);
      if (!answer.ok) {
        return answer;
      }
      return answer.value === true ? ok(pngPath) : fail(THROWN_CODE, 'the document page image was not generated');
    },
  );
}
