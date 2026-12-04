/**
 * «Add Page to Note» (#710): a Document-toolbar button for a PDF or EPUB open in the Document app.
 * No Android class renders an EPUB, and the host renders only the document open on screen, so the
 * page on screen is drawn to a PNG in Device Link's temporary folder and waits in the pending list
 * (`receive/pending.ts`), as a picture received with no note open does: the next pen-up in an open
 * note places it once, and the next receive removes the file, as for a received picture (#196).
 */
import type {Result} from '@ink-tools/sn-adapter/official';
import {copy} from '../copy';
import {PendingItem} from '../receive/pending';
import {tempDir} from '../send/sendPng';

export type AddDocPageDeps = {
  /** The page on screen, from 0. */
  page(): Promise<Result<number>>;
  pluginDir(): Promise<Result<string>>;
  /** Writes the page on screen to `path`; answers the path. */
  render(page: number, path: string): Promise<Result<string>>;
  /** Adds the item to the pending list; false when the list could not be written. */
  keep(pluginDir: string, item: PendingItem): Promise<boolean>;
  /** A name part that differs between presses, so two pages never share one file. */
  stamp(): string;
  log(line: string): void;
};

/** The PNG one press writes: one file per press, in the temporary folder. */
export function docPagePath(pluginDir: string, page: number, stamp: string): string {
  return `${tempDir(pluginDir)}/doc-page-${stamp}-${page + 1}.png`;
}

/** The toast line of one press. */
export async function addDocPage(deps: AddDocPageDeps): Promise<string> {
  const page = await deps.page();
  if (!page.ok) {
    deps.log(`add page: the page on screen is unread: ${page.code} ${page.message}`);
    return copy.addPageFailed;
  }
  const dir = await deps.pluginDir();
  if (!dir.ok) {
    deps.log(`add page: the plugin folder is unread: ${dir.code} ${dir.message}`);
    return copy.addPageFailed;
  }
  const rendered = await deps.render(page.value, docPagePath(dir.value, page.value, deps.stamp()));
  if (!rendered.ok) {
    deps.log(`add page: page ${page.value + 1} was not drawn: ${rendered.code} ${rendered.message}`);
    return copy.addPageFailed;
  }
  if (!(await deps.keep(dir.value, {kind: 'image', path: rendered.value}))) {
    deps.log('add page: the waiting list was not written');
    return copy.addPageFailed;
  }
  return copy.pageKeptForNote(page.value + 1);
}
