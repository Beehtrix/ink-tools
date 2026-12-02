/** The shared folder's places for every tool's Storage group (#645). */
import {REGISTRY} from '@ink-tools/sn-adapter/registry';
import {PACK_CONFIG, PACK_STORE_FOLDER, sharedFolderPlaces} from '../src';

const LABELS = {packs: 'Language packs', files: 'Shared settings'};

describe('sharedFolderPlaces', () => {
  const [packs, files] = sharedFolderPlaces(LABELS);

  it('lists the pack store and the shared folder, item by item, in the tool words', () => {
    expect([packs.label, packs.folder]).toEqual([LABELS.packs, PACK_STORE_FOLDER]);
    expect([files.label, files.folder]).toEqual([LABELS.files, REGISTRY.storageSharedFolder.folder]);
  });

  it('never lets Free empty what another tool reads', () => {
    expect(sharedFolderPlaces(LABELS).every(place => !place.rebuildable)).toBe(true);
  });

  it("counts the shared folder's own files, not the store folder in it", () => {
    expect(packs.names).toBeUndefined();
    expect(files.names?.(PACK_CONFIG.storeFolder)).toBe(false);
    expect(files.names?.('my-languages.json')).toBe(true);
  });
});
