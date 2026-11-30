/**
 * The picture tools' calls of the plugin's files module (#623): downloads with the plugin's
 * User-Agent, the sticker collection and the PNG checks. The small text files are plugin-files'.
 */
import {callFiles, type NativeFiles} from "@ink-tools/plugin-files";
import type { Result } from "@ink-tools/sn-adapter/official";
import { pictureProfile } from "./pictureProfile";

/** The picture methods of the files module, beside plugin-files' own (#623). */
type PictureFiles = NativeFiles & {
  downloadToFile: (url: string, destPath: string, headers: Record<string, string>) => Promise<number>;
  downloadThumbToFile: (url: string, destPath: string, headers: Record<string, string>) => Promise<number>;
  writeStickerCollection: (stickerPath: string, collectionPath: string) => Promise<number>;
  listCompletePngs: (path: string) => Promise<string[] | null>;
  isCompletePng: (path: string) => Promise<boolean>;
};

const call = <T>(run: (files: PictureFiles) => Promise<T>): Promise<Result<T>> =>
  callFiles((files) => run(files as PictureFiles));

/** Downloads `url` to `destPath` with the plugin's User-Agent; resolves the byte count. */
export function downloadToFile(
  url: string,
  destPath: string
): Promise<Result<number>> {
  return call((files) =>
    files.downloadToFile(url, destPath, {
      "User-Agent": pictureProfile().userAgent,
    })
  );
}

/**
 * A grid thumbnail, in the background: the module starts it only when no `downloadToFile` runs,
 * so the person's insert never waits behind thumbnails (#46).
 */
export function downloadThumbToFile(
  url: string,
  destPath: string
): Promise<Result<number>> {
  return call((files) =>
    files.downloadThumbToFile(url, destPath, {
      "User-Agent": pictureProfile().userAgent,
    })
  );
}

/**
 * Writes the `.sticker` file as a `.snstk` collection, a ZIP whose one entry is the sticker (#35);
 * resolves the collection's byte count.
 */
export function writeStickerCollection(stickerPath: string, collectionPath: string): Promise<Result<number>> {
  return call((files) => files.writeStickerCollection(stickerPath, collectionPath));
}

/**
 * The whole `.png` files of a folder (they end with the IEND chunk), or null when it does not
 * exist: a download cut off midway is left out (#91). It opens every file: Settings only (#102).
 */
export function listCompletePngs(
  path: string
): Promise<Result<string[] | null>> {
  return call((files) => files.listCompletePngs(path));
}

/** True when the file is a whole PNG (#91). */
export function isCompletePng(path: string): Promise<Result<boolean>> {
  return call((files) => files.isCompletePng(path));
}
