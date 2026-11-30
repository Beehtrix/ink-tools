/** Text files on the device, for every store that keeps one (library.json, the search cache). */
import { CallFailure, THROWN_CODE } from "@ink-tools/sn-adapter/official";
import { readText, writeText } from "./files";

/**
 * A store of small text files by path: the device's, or a test's in memory. picture-search's cache
 * declares the same shape itself, since its search core imports nothing outside its folder (#65,
 * #623); the two are one type to TypeScript.
 */
export type TextStore = {
  readText: (path: string) => Promise<string | null>;
  writeText: (path: string, text: string) => Promise<void>;
};

/** A failed module call thrown as an Error that keeps its `code` and `moduleCode` (#99). */
export class StorageError extends Error {
  constructor(readonly failure: CallFailure) {
    super(failure.message);
    this.name = "StorageError";
  }
}

/** The CallFailure a TextStore call threw, with its codes when the module gave them. */
export function storageFailure(error: unknown): CallFailure {
  return error instanceof StorageError
    ? error.failure
    : { ok: false, code: THROWN_CODE, message: String(error) };
}

/** Text files through the profile's files module; a failed call throws a StorageError. */
export const deviceStorage: TextStore = {
  readText: async (path) => {
    const text = await readText(path);
    if (!text.ok) {
      throw new StorageError(text);
    }
    return text.value;
  },
  writeText: async (path, text) => {
    const written = await writeText(path, text);
    if (!written.ok) {
      throw new StorageError(written);
    }
  },
};
