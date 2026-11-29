/** The current page's size (#252): a warm Heading press on the same page skips the file read. */
import {fail, ok} from '@ink-tools/sn-adapter/official';
import {currentPageSize, type PageReads} from '../src/pageSize';

const PAGE = {width: 1404, height: 1872};

function reads(path: string, page: number, size = jest.fn(async () => ok(PAGE))): PageReads & {size: jest.Mock} {
  return {path: async () => ok(path), page: async () => ok(page), size};
}

test('a page read once is not read from the note file again', async () => {
  const fake = reads('/Note/a.note', 0);
  expect(await currentPageSize(fake)).toEqual(ok(PAGE));
  expect(await currentPageSize(fake)).toEqual(ok(PAGE));
  expect(fake.size).toHaveBeenCalledTimes(1);
});

test('another page or another note is read again', async () => {
  const size = jest.fn(async () => ok(PAGE));
  await currentPageSize(reads('/Note/b.note', 0, size));
  await currentPageSize(reads('/Note/b.note', 1, size));
  await currentPageSize(reads('/Note/c.note', 0, size));
  expect(size).toHaveBeenCalledTimes(3);
});

test('a failed read is not kept: the next press reads again', async () => {
  const size = jest.fn().mockResolvedValueOnce(fail(7, 'busy')).mockResolvedValue(ok(PAGE));
  expect((await currentPageSize(reads('/Note/d.note', 0, size))).ok).toBe(false);
  expect(await currentPageSize(reads('/Note/d.note', 0, size))).toEqual(ok(PAGE));
  expect(size).toHaveBeenCalledTimes(2);
});
