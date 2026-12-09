/**
 * «Send File…» (#761): the tablet's own file picker opens, and the picked file goes whole to the
 * LocalSend receiver picked from the list «Send Page…» shows, under its own name. The tablet's
 * export makes the PDF with its handwriting; this only sends the file, never copies or changes it.
 */
import type {PickFile, Result} from '@ink-tools/sn-adapter/official';
import {copy} from '../copy';
import {MAX_FILE_BYTES} from '../localsend/protocol';
import {Relay} from '../native';
import {NOTE_FILE_TYPE} from '../receive/remote';
import {baseName, NoteTarget} from './sendNote';
import {sendFile, sendLog} from './sendPng';
import type {Self} from '../settings/device';

/** The offer's type for each suffix the picker shows: files a phone or a Mac opens (#761). */
const OFFER_TYPES: Record<string, string> = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  txt: 'text/plain',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  epub: 'application/epub+zip',
  note: NOTE_FILE_TYPE,
};

/** The suffixes the picker offers. */
export const SEND_SUFFIXES = Object.keys(OFFER_TYPES);

/** The offer's type of `path` by its suffix, in any case; any other suffix is plain bytes. */
export function offerType(path: string): string {
  const suffix = path.slice(path.lastIndexOf('.') + 1).toLowerCase();
  return OFFER_TYPES[suffix] ?? NOTE_FILE_TYPE;
}

export type PickToSendDeps = {
  pick(options: PickFile): Promise<Result<string | null>>;
  log(line: string): void;
};

/** The picked file, a toast line when the picker failed, or null when the person cancelled. */
export async function pickToSend(deps: PickToSendDeps): Promise<{path: string} | {line: string} | null> {
  const picked = await deps.pick({suffixes: SEND_SUFFIXES, title: copy.sendFile});
  if (!picked.ok) {
    deps.log(`send file: the picker failed: ${picked.code} ${picked.message}`);
    return {line: copy.pickFailed};
  }
  return picked.value === null ? null : {path: picked.value};
}

/**
 * Sends the file at `path` whole, under its own name; one over `MAX_FILE_BYTES`, the limit a
 * receive keeps (#302), or one that cannot be read is refused before any offer. Answers the toast line.
 */
export async function sendPickedFile(
  native: Relay,
  sender: Self,
  {device, relocate, delivered}: NoteTarget,
  path: string,
): Promise<string> {
  const line = await sendFile(
    native,
    sender,
    device,
    path,
    baseName(path),
    relocate,
    delivered,
    offerType(path),
    copy.noFile,
    MAX_FILE_BYTES,
  );
  // The suffix only: a file's name and folder stay out of the log.
  sendLog(`file .${path.slice(path.lastIndexOf('.') + 1).toLowerCase()}: ${line}`);
  return line;
}
