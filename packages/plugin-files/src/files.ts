/**
 * Small text files and folder listings through the plugin's own Java module, the profile's
 * `filesModule` (`LookupFiles` for Word Lookup, #11, #142, #623):
 * sn-plugin-lib 0.2.3 and PluginHost have no file writer (brief sections 4.2 and 6).
 */
import { NativeModules } from "react-native";
import {
  fail,
  MODULE_CODE,
  ok,
  Result,
} from "@ink-tools/sn-adapter/official";
import { pluginProfile } from "./profile";

/**
 * The module's rejection codes, plus MISSING when PluginHost did not load it. IO carries an error
 * Android raised; `HTTP_<status>` a download that was not HTTP 200; SHORT_WRITE a write in shared
 * storage whose file holds fewer bytes than it was given (#162); NOT_FOUND a pack call on a missing
 * file (#728); OUTSIDE_ROOTS a path outside the
 * plugin's own folders, its private folder, EXPORT and its MyStyle folder (#302).
 */
export type FilesErrorCode =
  | "HTTPS_ONLY"
  | "BAD_PATH"
  | "OUTSIDE_ROOTS"
  | "TOO_LARGE"
  | "SHORT_WRITE"
  | "NOT_FOUND"
  | "IO"
  | "MISSING"
  | `HTTP_${number}`;

/** The files module's text and folder methods; picture-search adds its own (#623). */
export type NativeFiles = {
  deleteFile: (path: string) => Promise<boolean>;
  writeText: (path: string, text: string) => Promise<null>;
  appendText: (path: string, text: string) => Promise<null>;
  readText: (path: string) => Promise<string | null>;
  listDir: (path: string) => Promise<string[] | null>;
  listSizes: (path: string) => Promise<FileSize[] | null>;
};

/**
 * Calls one of the plugin's own native modules and maps a rejection to a CallFailure that keeps the
 * module's text code in `moduleCode`, and in the message for the log; MISSING when PluginHost did
 * not load the module.
 */
export async function callModule<M, T>(
  name: string,
  run: (native: M) => Promise<T>
): Promise<Result<T>> {
  const native = (NativeModules[name] as M | undefined) ?? null;
  if (!native) {
    return fail(
      MODULE_CODE,
      `MISSING: ${name} is not loaded; check reactPackages in PluginConfig.json`,
      "MISSING"
    );
  }
  try {
    return ok(await run(native));
  } catch (error) {
    const code = (error as { code?: string }).code ?? "IO";
    const message = error instanceof Error ? error.message : String(error);
    return fail(MODULE_CODE, `${code}: ${message}`, code);
  }
}

/** One call of the plugin's files module (#623: picture-search's downloads use it too). */
export function callFiles<T>(run: (files: NativeFiles) => Promise<T>): Promise<Result<T>> {
  return callModule(pluginProfile().filesModule, run);
}

/** True when the file is gone afterwards, also when it never existed. */
export function deleteFile(path: string): Promise<Result<boolean>> {
  return callFiles((files) => files.deleteFile(path));
}

export function writeText(path: string, text: string): Promise<Result<null>> {
  return callFiles((files) => files.writeText(path, text));
}

/**
 * Adds `text` at the end of the file, creating it when missing; in place, so shared storage needs
 * FILE:WRITE only (#62, #102).
 */
export function appendText(path: string, text: string): Promise<Result<null>> {
  return callFiles((files) => files.appendText(path, text));
}

/** `null` when the file does not exist. */
export function readText(path: string): Promise<Result<string | null>> {
  return callFiles((files) => files.readText(path));
}

/**
 * The names in a folder, oldest modified first, or null when it does not exist; through the
 * plugin's own module (#13).
 */
export function listDir(path: string): Promise<Result<string[] | null>> {
  return callFiles((files) => files.listDir(path));
}

/** A file's name in its folder and its size in bytes. */
export type FileSize = { name: string; bytes: number };

/**
 * The files of a folder with their sizes, or null when it does not exist; no file is opened, so
 * a large folder lists fast (#102).
 */
export function listSizes(path: string): Promise<Result<FileSize[] | null>> {
  return callFiles((files) => files.listSizes(path));
}

