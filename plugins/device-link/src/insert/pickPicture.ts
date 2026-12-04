/**
 * «Insert Picture…» (#710): the tablet's own file picker opens from the open note, and the picked
 * PNG, JPG or JPEG goes onto the current page as a received picture does, clear of the writing and
 * lassoed. The file is the person's own: it is inserted in place, never copied or removed. A WEBP
 * or BMP is refused by name, as the host's `insertImage` takes only PNG, JPG and JPEG.
 */
import type {PickFile, Result} from '@ink-tools/sn-adapter/official';
import {copy} from '../copy';

/** What the host's `insertImage` takes (sn-plugin-lib 0.2.3). */
export const INSERTED_SUFFIXES = ['png', 'jpg', 'jpeg'];
/** Pictures the Note app lists as templates (manual §4.5) that `insertImage` does not take. */
export const REFUSED_SUFFIXES = ['webp', 'bmp'];

export type PickPictureDeps = {
  pick(options: PickFile): Promise<Result<string | null>>;
  /** Places the picked file on the page and answers the toast line. */
  place(path: string): Promise<string>;
  log(line: string): void;
};

/** The toast line of one press, or null when the person cancelled the picker. */
export async function insertPicture(deps: PickPictureDeps): Promise<string | null> {
  const picked = await deps.pick({suffixes: [...INSERTED_SUFFIXES, ...REFUSED_SUFFIXES], title: copy.insertPictureTitle});
  if (!picked.ok) {
    deps.log(`insert picture: the picker failed: ${picked.code} ${picked.message}`);
    return copy.pickFailed;
  }
  if (picked.value === null) {
    return null;
  }
  const suffix = picked.value.slice(picked.value.lastIndexOf('.') + 1).toLowerCase();
  if (!INSERTED_SUFFIXES.includes(suffix)) {
    deps.log(`insert picture: a .${suffix} picture is refused`);
    return copy.pictureKindRefused(suffix.toUpperCase());
  }
  return deps.place(picked.value);
}
