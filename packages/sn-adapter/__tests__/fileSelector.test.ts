import {PluginDocAPI, RattaFileSelector} from 'sn-plugin-lib';
import {BAD_ARGUMENT_CODE, docPageImage, hasSuffix, pickFile, THROWN_CODE} from '../src/official';

const mocked = (fn: unknown) => fn as jest.Mock;
const PHOTO = '/storage/emulated/0/Document/Photo 1.JPG';
const PICTURES = {suffixes: ['png', 'jpg', 'jpeg'], title: 'Insert Picture'};

beforeEach(() => jest.resetAllMocks());

describe('the file picker (#710)', () => {
  test.each([null, undefined, []])('a cancelled picker (%p) answers null', async answer => {
    mocked(RattaFileSelector.selectFile).mockResolvedValue(answer);
    await expect(pickFile(PICTURES)).resolves.toEqual({ok: true, value: null});
  });

  test('a picked file is its path, whatever the suffix case', async () => {
    mocked(RattaFileSelector.selectFile).mockResolvedValue([PHOTO]);
    await expect(pickFile(PICTURES)).resolves.toEqual({ok: true, value: PHOTO});
    expect(RattaFileSelector.selectFile).toHaveBeenCalledWith({selectType: 1, suffixList: PICTURES.suffixes, maxNum: 1, title: 'Insert Picture'});
  });

  test('a path of another kind is refused, never a pick', async () => {
    mocked(RattaFileSelector.selectFile).mockResolvedValue(['/storage/emulated/0/Document/a.pdf']);
    await expect(pickFile(PICTURES)).resolves.toEqual(expect.objectContaining({ok: false, code: BAD_ARGUMENT_CODE}));
  });

  test('a thrown picker is a failure', async () => {
    mocked(RattaFileSelector.selectFile).mockRejectedValue(new Error('no picker'));
    await expect(pickFile(PICTURES)).resolves.toEqual(expect.objectContaining({ok: false, code: THROWN_CODE}));
  });

  test('no suffix is refused before any call', async () => {
    await expect(pickFile({suffixes: [], title: 'x'})).resolves.toEqual(expect.objectContaining({ok: false, code: BAD_ARGUMENT_CODE}));
    expect(RattaFileSelector.selectFile).not.toHaveBeenCalled();
  });

  test('a relative path or one with no suffix has none', () => {
    expect(hasSuffix('Photo.png', ['png'])).toBe(false);
    expect(hasSuffix('/a/Photo', ['png'])).toBe(false);
    expect(hasSuffix('/a/b.c/Photo.PNG', ['png'])).toBe(true);
  });
});

describe('the open document page as a PNG (#710)', () => {
  test('true is the PNG path, on white', async () => {
    mocked(PluginDocAPI.generateCurrentDocImage).mockResolvedValue({success: true, result: true});
    await expect(docPageImage(3, '/tmp/p.png', {width: 1920, height: 2560})).resolves.toEqual({ok: true, value: '/tmp/p.png'});
    expect(PluginDocAPI.generateCurrentDocImage).toHaveBeenCalledWith(3, '/tmp/p.png', {width: 1920, height: 2560}, 1);
  });

  test('false is a failure, never a success', async () => {
    mocked(PluginDocAPI.generateCurrentDocImage).mockResolvedValue({success: true, result: false});
    await expect(docPageImage(0, '/tmp/p.png', {width: 1, height: 1})).resolves.toEqual(expect.objectContaining({ok: false}));
  });
});
