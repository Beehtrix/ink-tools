/** The current page's size, read from its note's path and number: Headings and Collection place by it. */
import type {Size} from '@ink-tools/ink-core';
import {
  getCurrentFilePath,
  getCurrentPageNum,
  getPageSize,
  Result,
} from '@ink-tools/sn-adapter/official';

/** The page reads `currentPageSize` makes, so a test reads a fake page. */
export type PageReads = {
  path: () => Promise<Result<string>>;
  page: () => Promise<Result<number>>;
  size: (path: string, page: number) => Promise<Result<Size>>;
};

const DEVICE_READS: PageReads = {path: getCurrentFilePath, page: getCurrentPageNum, size: getPageSize};

/**
 * Each read page's size, by note path and page number, for this runtime: a page keeps its size,
 * and `getPageSize` reads the note file, the slowest of a Heading press's reads (round 9 measured
 * 130 ms for them, #252), so a warm press on the same page skips it. Only a size read is kept.
 */
const sizes = new Map<string, Size>();

export async function currentPageSize(reads: PageReads = DEVICE_READS): Promise<Result<Size>> {
  // Asked together: two independent bridge calls cost one round trip, not two (#252).
  const [path, page] = await Promise.all([reads.path(), reads.page()]);
  if (!path.ok) {
    return path;
  }
  if (!page.ok) {
    return page;
  }
  const key = `${page.value}:${path.value}`;
  const known = sizes.get(key);
  if (known) {
    return {ok: true, value: known};
  }
  const size = await reads.size(path.value, page.value);
  if (size.ok) {
    sizes.set(key, size.value);
  }
  return size;
}
