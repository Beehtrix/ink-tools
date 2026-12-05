import {PACK_CONFIG, RemotePack, installPack, packFileName, prepareDownload, storePath} from '@ink-tools/pack-store';
import {fail, ok, type Result} from '@ink-tools/sn-adapter/official';
import {PackDevice, PackNative, devicePackHost, devicePackNeeds} from '../src/packHost';

const FAILED = fail(-1, 'IO: the module failed', 'IO');

type Overrides = Partial<PackNative> & {ready?: boolean; made?: Result<boolean>};

/** A device whose native module answers from `overrides`, recording each call. */
function device(overrides: Overrides = {}): PackDevice & {calls: string[]} {
  const calls: string[] = [];
  const native: PackNative = {
    downloadPack: async (_url, path, maxBytes) => {
      calls.push(`download ${path} ${maxBytes}`);
      return 3;
    },
    sha256File: async path => {
      calls.push(`sha ${path}`);
      return 'b'.repeat(64);
    },
    fileSize: async () => 3,
    moveFile: async (from, to) => {
      calls.push(`move ${from} ${to}`);
      return null;
    },
    freeBytes: async () => 5_000_000_000,
    networkState: async () => ({online: true, metered: false}),
    ...overrides,
  };
  return {
    calls,
    native: async run => {
      try {
        return ok(await run(native));
      } catch {
        return FAILED;
      }
    },
    remove: async () => ok(true),
    readText: async () => ok(null),
    writeText: async () => ok(null),
    makeFolder: async () => overrides.made ?? ok(true),
    sharedFolderReady: async () => overrides.ready ?? true,
  };
}

const PACK: RemotePack = {
  language: 'en',
  version: '2',
  size: 3,
  sha256: 'b'.repeat(64),
  licence: 'CC BY-SA 4.0',
  url: 'https://example.test/en-2.pack',
};

describe('the pack store on the tablet (#728)', () => {
  it('downloads up to the store limit, checks the hash and moves the pack into place', async () => {
    const tablet = device();
    const installed = await installPack(devicePackHost(tablet), PACK);
    expect(installed.ok).toBe(true);
    expect(tablet.calls[0]).toMatch(new RegExp(`^download .*\\.part ${PACK_CONFIG.maxPackBytes}$`));
    expect(tablet.calls.some(call => call.startsWith('sha '))).toBe(true);
    const file = storePath(packFileName(PACK));
    expect(tablet.calls).toContain(`move ${file}${PACK_CONFIG.partSuffix} ${file}`);
  });

  it('refuses a pack whose hash differs', async () => {
    const installed = await installPack(devicePackHost(device({sha256File: async () => 'c'.repeat(64)})), PACK);
    expect(installed.ok || installed.code).toBe('HASH_MISMATCH');
  });

  it('keeps a native failure as the host message, never a success', async () => {
    const result = await devicePackHost(device({fileSize: async () => Promise.reject(new Error('gone'))})).size('/x');
    expect(result).toEqual({ok: false, message: FAILED.message});
  });

  it('fails a folder that was not made', async () => {
    const result = await devicePackHost(device({made: ok(false)})).makeFolder('/storage/x');
    expect(result.ok).toBe(false);
  });

  it('reads the network, the shared folder and the free bytes', async () => {
    const needs = devicePackNeeds(device({networkState: async () => ({online: true, metered: true})}));
    expect(await needs.online()).toBe(true);
    expect(await needs.metered()).toBe(true);
    expect(await needs.sharedFolder()).toBe(true);
    expect(await needs.freeBytes()).toBe(5_000_000_000);
  });

  it('counts a failed network check as offline and metered, and unknown free space as null', async () => {
    const broken = () => Promise.reject(new Error('no ConnectivityManager'));
    const needs = devicePackNeeds(device({networkState: broken, freeBytes: broken, ready: false}));
    expect(await needs.online()).toBe(false);
    expect(await needs.metered()).toBe(true);
    expect(await needs.sharedFolder()).toBe(false);
    expect(await needs.freeBytes()).toBeNull();
  });

  it('asks again on a metered network even after a yes', async () => {
    const needs = devicePackNeeds(device({networkState: async () => ({online: true, metered: true})}));
    const step = await prepareDownload(PACK, {packs: []}, needs, {language: 'en', version: '2'});
    expect(step.kind).toBe('ask');
  });
});
