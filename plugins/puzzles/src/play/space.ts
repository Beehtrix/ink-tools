/**
 * The space Puzzles' files use on the tablet (#541, owner D113 A): every file in its folder of the
 * hidden `.data/plugin/`, the page pictures and `choices.json` (`docs/storage.md`), summed by the
 * page file module. The game list shows it in one line at its foot, as Puzzles has no Settings.
 */
import {NativeModules} from 'react-native';
import {fail, ok, pluginDataFolder, THROWN_CODE, type Result} from '@ink-tools/sn-adapter/official';
import {PAGE_FILE_MODULE, PAGE_MODULE_MISSING} from './pages';

/** Puzzles' folder: `pages/` and `choices.json` live in it. */
export const PUZZLES_FOLDER = pluginDataFolder('inktools-puzzles');

/** Reads the bytes Puzzles' files use; a failure says why, never zero. */
export type SpaceReader = () => Promise<Result<number>>;

type SpaceFiles = {usedBytes: (folder: string) => Promise<number>};

/** The bytes under `PUZZLES_FOLDER`, through the plugin's page file module. */
export function deviceSpace(modules: Record<string, unknown> = NativeModules): SpaceReader {
  return async () => {
    const files = modules[PAGE_FILE_MODULE] as Partial<SpaceFiles> | undefined;
    if (!files?.usedBytes) {
      return fail(THROWN_CODE, PAGE_MODULE_MISSING);
    }
    try {
      const bytes = await files.usedBytes(PUZZLES_FOLDER);
      return typeof bytes === 'number' && Number.isFinite(bytes) && bytes >= 0
        ? ok(bytes)
        : fail(THROWN_CODE, `usedBytes answered no size: ${String(bytes)}`);
    } catch (error) {
      return fail(THROWN_CODE, `${PUZZLES_FOLDER} was not measured: ${String((error as Error)?.message ?? error)}`);
    }
  };
}

const KILOBYTE = 1024;
/** From this many kilobytes a size shows in megabytes, with one decimal. */
const MEGABYTE_FROM = 1024;
const TENTHS = 10;

/** A size as the person reads it: whole kilobytes, rounded up, below 1 MB; megabytes with one decimal from it. */
export function spaceText(bytes: number): string {
  const kilobytes = bytes / KILOBYTE;
  if (kilobytes < MEGABYTE_FROM) {return `${Math.ceil(kilobytes)} KB`;}
  return `${Math.round((kilobytes / MEGABYTE_FROM) * TENTHS) / TENTHS} MB`;
}
