/**
 * An in-memory folder for the durable store's tests (#765), with the native module's move: it
 * deletes the target, then renames. `crash` stops a call at one step, as a killed process would.
 */
import type {DurableFiles} from '../src/durable';

export type FileStep = 'write' | 'move-delete' | 'move-rename' | 'delete';

export function memoryFiles(start: Record<string, string> = {}) {
  const files = new Map(Object.entries(start));
  let crash: FileStep | null = null;
  const stop = (step: FileStep) => {
    if (crash === step) {
      crash = null;
      throw new Error(`crashed at ${step}`);
    }
  };
  const port: DurableFiles = {
    readText: async path => files.get(path) ?? null,
    writeText: async (path, text) => {
      stop('write');
      files.set(path, text);
    },
    moveFile: async (from, to) => {
      const text = files.get(from);
      if (text === undefined) {
        throw new Error(`NOT_FOUND: no file at ${from}`);
      }
      stop('move-delete');
      files.delete(to);
      stop('move-rename');
      files.set(to, text);
      files.delete(from);
    },
    deleteFile: async path => {
      stop('delete');
      files.delete(path);
    },
  };
  return {
    files,
    port,
    /** The next call to reach `step` throws there, once. */
    crashAt: (step: FileStep) => {
      crash = step;
    },
  };
}
