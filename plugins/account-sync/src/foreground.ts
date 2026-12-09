/**
 * Which app is in front, from Ink Tools Helper (#771): sn-adapter's foreground adapter over
 * Bridge's own file module, which already reads the shared folder (`BridgeFilesPackage`'s roots),
 * so Account Sync needs no new permission. Without Helper it reads «not available» and the
 * automatic sync keeps its background interval; `index.js` feeds each change to the automatic
 * sync's `foreground` (`autoSync.ts`, #764).
 */
import {FOREGROUND_PATH, readForeground, type ForegroundState} from '@ink-tools/sn-adapter/official';
import {callFiles, type TextFiles} from './files';

/** The foreground file's text, null when there is none; a refused read throws its reason. */
export async function readForegroundFile(files?: TextFiles): Promise<string | null> {
  const read = await callFiles(f => f.readText(FOREGROUND_PATH), files);
  if (!read.ok) {
    throw new Error(read.message);
  }
  return read.value;
}

/** One read of Helper's state and the app in front. */
export function readHelperForeground(files?: TextFiles): Promise<ForegroundState> {
  return readForeground(() => readForegroundFile(files));
}
