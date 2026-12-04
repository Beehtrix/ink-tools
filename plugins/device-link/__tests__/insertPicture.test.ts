/** «Insert Picture…» (#710): a picture stored on the tablet goes onto the open page. */
import {fail, ok, THROWN_CODE} from '@ink-tools/sn-adapter/official';
import {copy} from '../src/copy';
import {insertPicture, PickPictureDeps} from '../src/insert/pickPicture';
import {keptImagesForTests, placePicked, receiveOne, resetPlacedForTests} from '../src/receive/receive';
import {fakeNote} from '../test-support/fakeNote';
import {fakeRelay} from '../test-support/fakeRelay';

const PHOTO = '/storage/emulated/0/Document/Holiday photo.JPG';

beforeEach(resetPlacedForTests);

function deps(picked: Awaited<ReturnType<PickPictureDeps['pick']>>): PickPictureDeps & {place: jest.Mock} {
  return {
    pick: jest.fn(async () => picked),
    place: jest.fn(async () => copy.receivedImage),
    log: jest.fn(),
  };
}

describe('the pick', () => {
  test.each(['/a/b.png', '/a/b.jpg', '/a/b.jpeg', PHOTO])('%s is placed', async path => {
    const d = deps(ok(path));
    await expect(insertPicture(d)).resolves.toBe(copy.receivedImage);
    expect(d.place).toHaveBeenCalledWith(path);
  });

  test('the picker lists the pictures the Note app knows, refused ones too, so they are named', async () => {
    const d = deps(ok(null));
    await insertPicture(d);
    expect(d.pick).toHaveBeenCalledWith({suffixes: ['png', 'jpg', 'jpeg', 'webp', 'bmp'], title: copy.insertPictureTitle});
  });

  test.each([['/a/b.webp', 'WEBP'], ['/a/b.BMP', 'BMP']])('%s is refused by name and nothing is placed', async (path, kind) => {
    const d = deps(ok(path));
    await expect(insertPicture(d)).resolves.toBe(copy.pictureKindRefused(kind));
    expect(d.place).not.toHaveBeenCalled();
  });

  test('a cancelled picker shows no line and places nothing', async () => {
    const d = deps(ok(null));
    await expect(insertPicture(d)).resolves.toBeNull();
    expect(d.place).not.toHaveBeenCalled();
  });

  test('a failed picker is named and places nothing', async () => {
    const d = deps(fail(THROWN_CODE, 'no picker'));
    await expect(insertPicture(d)).resolves.toBe(copy.pickFailed);
    expect(d.place).not.toHaveBeenCalled();
  });
});

describe('the picked file is the person\'s own', () => {
  test('it is placed and lassoed, and never kept for removal', async () => {
    const host = fakeNote();
    const {api, calls} = fakeRelay({}, []);
    await expect(placePicked(api, host, PHOTO)).resolves.toBe(copy.receivedImage);
    expect(host.insertImage).toHaveBeenCalledWith(PHOTO);
    expect(keptImagesForTests()).toEqual([]);
    expect(calls.removed).toEqual([]);
  });

  test('a later receive does not remove it', async () => {
    await placePicked(fakeRelay({}, []).api, fakeNote(), PHOTO);
    const next = fakeRelay({}, []);
    await receiveOne(next.api, fakeNote(), 'Supernote');
    expect(next.calls.removed).not.toContain(PHOTO);
  });

  test('a failed insert does not remove it', async () => {
    const {api, calls} = fakeRelay({}, []);
    const host = fakeNote({insertImage: jest.fn(async () => ok(false))});
    await expect(placePicked(api, host, PHOTO)).resolves.toBe(copy.insertFailed);
    expect(calls.removed).toEqual([]);
  });
});
