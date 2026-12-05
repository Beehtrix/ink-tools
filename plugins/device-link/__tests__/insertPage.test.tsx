/** «Insert Document Page…» (#710): one page of a PDF stored on the tablet goes onto the open page. */
import {act, create} from 'react-test-renderer';
import React from 'react';
import {fail, MODULE_CODE, ok, THROWN_CODE} from '@ink-tools/sn-adapter/official';
import {copy} from '../src/copy';
import {answerPage, askPage, insertDocumentPage, insertedPagePath, pageAskState, PickPageDeps} from '../src/insert/pickPage';
import {PageNumberView} from '../src/PageNumberView';
import {keptImagesForTests, placeRendered, receiveOne, resetPlacedForTests} from '../src/receive/receive';
import {fakeNote} from '../test-support/fakeNote';
import {fakeRelay} from '../test-support/fakeRelay';

const PDF = '/storage/emulated/0/Document/Reading list.pdf';
const DIR = '/data/plugin/device-link';

beforeEach(resetPlacedForTests);

type Picked = Awaited<ReturnType<PickPageDeps['pick']>>;
type Counted = Awaited<ReturnType<PickPageDeps['count']>>;

function deps(picked: Picked, count: Counted, page: number | null = 2): PickPageDeps & {
  render: jest.Mock;
  place: jest.Mock;
  ask: jest.Mock;
  close: jest.Mock;
  run: jest.Mock;
} {
  return {
    pick: jest.fn(async () => picked),
    pluginDir: jest.fn(async () => ok(DIR)),
    count: jest.fn(async () => count),
    render: jest.fn(async (_pdf: string, png: string) => ok(png)),
    ask: jest.fn(async () => page),
    place: jest.fn(async () => copy.receivedImage),
    stamp: () => '7',
    run: jest.fn((task: () => Promise<unknown>) => task()) as jest.Mock & PickPageDeps['run'],
    close: jest.fn(),
    log: jest.fn(),
  };
}

describe('the press', () => {
  test('the picked page is drawn to the temporary folder and placed', async () => {
    const d = deps(ok(PDF), ok(5), 3);
    await expect(insertDocumentPage(d)).resolves.toBe(copy.receivedImage);
    expect(d.pick).toHaveBeenCalledWith({suffixes: ['pdf'], title: copy.insertPageTitle});
    expect(d.ask).toHaveBeenCalledWith('Reading list.pdf', 5);
    expect(d.render).toHaveBeenCalledWith(PDF, insertedPagePath(DIR, 3, '7'), 3);
    expect(d.place).toHaveBeenCalledWith(`${DIR}/tmp/insert-page-7-3.png`);
  });

  test('a one-page PDF asks no number and places its page', async () => {
    const d = deps(ok(PDF), ok(1));
    await expect(insertDocumentPage(d)).resolves.toBe(copy.receivedImage);
    expect(d.ask).not.toHaveBeenCalled();
    expect(d.render).toHaveBeenCalledWith(PDF, insertedPagePath(DIR, 1, '7'), 1);
  });

  test('a page past the last is named and nothing is placed', async () => {
    const d = deps(ok(PDF), ok(4), 5);
    await expect(insertDocumentPage(d)).resolves.toBe(copy.pageOutOfRange);
    expect(d.render).not.toHaveBeenCalled();
    expect(d.place).not.toHaveBeenCalled();
    expect(d.close).toHaveBeenCalled();
  });

  test('the module\'s own PAGE refusal is named the same', async () => {
    const d = deps(ok(PDF), ok(4), 4);
    d.render.mockResolvedValueOnce(fail(MODULE_CODE, 'PAGE', 'PAGE'));
    await expect(insertDocumentPage(d)).resolves.toBe(copy.pageOutOfRange);
    expect(d.place).not.toHaveBeenCalled();
  });

  test('a broken PDF is named and nothing is placed', async () => {
    const d = deps(ok(PDF), fail(MODULE_CODE, 'BROKEN', 'BROKEN'));
    await expect(insertDocumentPage(d)).resolves.toBe(copy.pdfBroken);
    expect(d.ask).not.toHaveBeenCalled();
    expect(d.place).not.toHaveBeenCalled();
  });

  test('a PDF that fails to draw is named and nothing is placed', async () => {
    const d = deps(ok(PDF), ok(3), 2);
    d.render.mockResolvedValueOnce(fail(THROWN_CODE, 'out of memory'));
    await expect(insertDocumentPage(d)).resolves.toBe(copy.insertPageFailed);
    expect(d.place).not.toHaveBeenCalled();
  });

  test('a cancelled picker or page question shows no line and places nothing', async () => {
    for (const d of [deps(ok(null), ok(3)), deps(ok(PDF), ok(3), null)]) {
      await expect(insertDocumentPage(d)).resolves.toBeNull();
      expect(d.place).not.toHaveBeenCalled();
      expect(d.close).toHaveBeenCalled();
    }
  });

  test('a failed picker and an unreadable file are named', async () => {
    await expect(insertDocumentPage(deps(fail(THROWN_CODE, 'no picker'), ok(3)))).resolves.toBe(copy.pickFailed);
    await expect(insertDocumentPage(deps(ok(PDF), fail(THROWN_CODE, 'denied')))).resolves.toBe(copy.fileUnreadable);
    await expect(insertDocumentPage(deps(ok('Reading list.pdf'), ok(3)))).resolves.toBe(copy.fileUnreadable);
  });
});

test('the draw and the place run under the «Loading…» strip, so no other screen shows after Insert', async () => {
  const d = deps(ok(PDF), ok(5), 3);
  let inRun = false;
  d.run.mockImplementation(async <T,>(task: () => Promise<T>) => {
    inRun = true;
    try {
      return await task();
    } finally {
      inRun = false;
    }
  });
  const seen: boolean[] = [];
  d.render.mockImplementation(async (_pdf: string, png: string) => {
    seen.push(inRun);
    return ok(png);
  });
  d.place.mockImplementation(async () => {
    seen.push(inRun);
    return copy.receivedImage;
  });
  await expect(insertDocumentPage(d)).resolves.toBe(copy.receivedImage);
  expect(seen).toEqual([true, true]);
  expect(d.ask.mock.invocationCallOrder[0]).toBeLessThan(d.run.mock.invocationCallOrder[0]);
});

describe('the page PNG', () => {
  test('is kept after it is placed, and the next insert removes it', async () => {
    const first = `${DIR}/tmp/insert-page-1-2.png`;
    await placeRendered(fakeRelay({}, []).api, fakeNote(), first);
    expect(keptImagesForTests()).toEqual([first]);
    const next = fakeRelay({}, []);
    await placeRendered(next.api, fakeNote(), `${DIR}/tmp/insert-page-2-4.png`);
    expect(next.calls.removed).toEqual([first]);
  });

  test('the next receive removes it too', async () => {
    const png = `${DIR}/tmp/insert-page-1-2.png`;
    await placeRendered(fakeRelay({}, []).api, fakeNote(), png);
    const next = fakeRelay({}, []);
    await receiveOne(next.api, fakeNote(), 'Supernote');
    expect(next.calls.removed).toContain(png);
  });
});

describe('the page question', () => {
  test('answers the page picked, and Cancel answers null', async () => {
    const asked = askPage('Reading list.pdf', 6);
    expect(pageAskState()).toEqual({phase: 'asking', name: 'Reading list.pdf', count: 6});
    answerPage(4);
    await expect(asked).resolves.toBe(4);
    expect(pageAskState()).toEqual({phase: 'idle'});
    const cancelled = askPage('Reading list.pdf', 6);
    answerPage(null);
    await expect(cancelled).resolves.toBeNull();
  });

  test('the view starts on page 1 and inserts the page the pager shows', () => {
    const onInsert = jest.fn();
    let tree!: ReturnType<typeof create>;
    act(() => {
      tree = create(<PageNumberView name="Reading list.pdf" count={6} onInsert={onInsert} onCancel={jest.fn()} />);
    });
    const next = tree.root.findAll(node => node.props.accessibilityLabel === 'Next Page' && typeof node.props.onPress === 'function')[0];
    act(() => next.props.onPress());
    const insert = tree.root.findAll(node => node.props.accessibilityLabel === copy.insertPageAction && typeof node.props.onPress === 'function')[0];
    act(() => insert.props.onPress());
    expect(onInsert).toHaveBeenCalledWith(2);
  });

  test('ten-page steps reach a far page and stop at the ends', () => {
    const onInsert = jest.fn();
    let tree!: ReturnType<typeof create>;
    act(() => {
      tree = create(<PageNumberView name="Atlas.pdf" count={25} onInsert={onInsert} onCancel={jest.fn()} />);
    });
    const press = (label: string) => {
      const node = tree.root.findAll(n => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function')[0];
      act(() => node.props.onPress());
    };
    press(copy.pagesForward(10));
    press(copy.pagesForward(10));
    press(copy.pagesForward(10));
    press(copy.insertPageAction);
    expect(onInsert).toHaveBeenLastCalledWith(25);
    press(copy.pagesBack(10));
    press(copy.insertPageAction);
    expect(onInsert).toHaveBeenLastCalledWith(15);
  });

  test('a PDF of ten pages or fewer shows no ten-page steps', () => {
    let tree!: ReturnType<typeof create>;
    act(() => {
      tree = create(<PageNumberView name="Short.pdf" count={10} onInsert={jest.fn()} onCancel={jest.fn()} />);
    });
    expect(tree.root.findAll(n => n.props.accessibilityLabel === copy.pagesForward(10))).toHaveLength(0);
  });
});
