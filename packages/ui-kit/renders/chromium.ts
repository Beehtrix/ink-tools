/**
 * Which Chromium the renders launch (#736). Playwright launches the revision it pins; a cloud image
 * may ship another revision under `PLAYWRIGHT_BROWSERS_PATH` and refuse the download of the pinned
 * one, so the renders then launch the newest build that folder holds. A revision other than the
 * pinned one can move a render by a pixel; the renders are compared by eye, so that is accepted.
 */
import fs from 'fs';
import path from 'path';

/** The Chromium executable inside one `chromium-<revision>` folder, on Linux or the Mac. */
const EXECUTABLES = ['chrome-linux64/chrome', 'chrome-linux/chrome', 'chrome-mac/Chromium.app/Contents/MacOS/Chromium'];

export interface ChromiumChoice {
  /** Set only when the pinned revision is missing and another build stands in for it. */
  executablePath?: string;
  /** One line for the log when another build stands in, else null. */
  note: string | null;
}

/**
 * The launch choice: nothing when `wanted` (Playwright's own executable path) exists, else the
 * executable of the newest `chromium-<revision>` in `browsers` that has one, else nothing, so
 * Playwright's own error names what is missing.
 */
export function chooseChromium(
  wanted: string,
  browsers: string | undefined,
  exists: (file: string) => boolean = file => fs.existsSync(file),
  list: (dir: string) => string[] = dir => fs.readdirSync(dir),
): ChromiumChoice {
  if (exists(wanted) || !browsers || !exists(browsers)) {
    return {note: null};
  }
  const revisions = list(browsers)
    .map(name => /^chromium-(\d+)$/.exec(name))
    .flatMap(match => (match ? [{name: match[0], revision: Number(match[1])}] : []))
    .sort((a, b) => b.revision - a.revision);
  for (const {name} of revisions) {
    const executable = EXECUTABLES.map(file => path.join(browsers, name, file)).find(file => exists(file));
    if (executable) {
      return {executablePath: executable, note: `renders: Playwright's Chromium is missing (${wanted}); using ${executable}`};
    }
  }
  return {note: null};
}
