/**
 * The Storage report and its free action over a fake folder (#645): sizes item by item, a failed
 * read never shown as 0 bytes, and settings and secrets kept by the free action.
 */
import '../testing/profile';
import {fail, MODULE_CODE, ok} from '@ink-tools/sn-adapter/official';
import {
  freeRebuildable,
  measureStorage,
  measureWithPrivate,
  StoragePlace,
  StoragePort,
} from '../src';

type Folders = Record<string, Record<string, number>>;

function fakePort(folders: Folders, unreadable: string[] = []): StoragePort {
  return {
    listSizes: async folder => {
      if (unreadable.includes(folder)) {
        return fail(MODULE_CODE, 'IO: Permission denied', 'IO');
      }
      const files = folders[folder];
      return ok(
        files
          ? Object.entries(files).map(([name, bytes]) => ({name, bytes}))
          : null,
      );
    },
    deleteFile: async path => {
      const cut = path.lastIndexOf('/');
      delete folders[path.slice(0, cut)]?.[path.slice(cut + 1)];
      return ok(true);
    },
  };
}

const PLACES: StoragePlace[] = [
  {label: 'Settings', folder: '/p/settings', rebuildable: false},
  {label: 'Secrets', folder: '/p/secrets', rebuildable: false},
  {label: 'Thumbnails', folder: '/p/thumbs', rebuildable: true},
  {label: 'Session log', folder: '/p/logs', rebuildable: true},
  {label: 'Downloads', folder: '/p/downloads', rebuildable: true},
];

function folders(): Folders {
  return {
    '/p/settings': {'settings.json': 300},
    '/p/secrets': {'token.json': 120},
    '/p/thumbs': {'a.png': 4000, 'b.png': 6000},
    '/p/logs': {'session.log': 900, 'session.prev.log': 100},
  };
}

describe('the Storage report (#645)', () => {
  it('reports each place and the total over a fake folder', async () => {
    const report = await measureStorage(PLACES, fakePort(folders()));
    expect(report.total).toBe(11420);
    expect(report.unread).toBe(0);
    expect(
      report.items.map(item => [item.label, 'bytes' in item ? item.bytes : -1]),
    ).toEqual([
      ['Settings', 300],
      ['Secrets', 120],
      ['Thumbnails', 10000],
      ['Session log', 1000],
      ['Downloads', 0],
    ]);
  });

  it('keeps a failed read as a failure, never as 0 bytes', async () => {
    const report = await measureStorage(
      PLACES,
      fakePort(folders(), ['/p/thumbs']),
    );
    const thumbs = report.items[2];
    expect('bytes' in thumbs).toBe(false);
    expect('failure' in thumbs && thumbs.failure).toContain('Permission denied');
    expect(report.unread).toBe(1);
    expect(report.total).toBe(1420);
  });
});

describe('the report beside a private folder (#645)', () => {
  const own = (dir: string): StoragePlace[] => [
    {label: 'Settings', folder: `${dir}/settings`, rebuildable: false},
    {label: 'Thumbnails', folder: `${dir}/thumbs`, rebuildable: true},
  ];
  const other: StoragePlace[] = [{label: 'Session log', folder: '/p/logs', rebuildable: true}];

  it('measures every place when the host names the folder', async () => {
    const report = await measureWithPrivate(ok('/p'), own, other, fakePort(folders()));
    expect(report.items.map(item => item.label)).toEqual(['Settings', 'Thumbnails', 'Session log']);
    expect(report.unread).toBe(0);
  });

  it('lists each private place as not measured when the host does not name the folder', async () => {
    const report = await measureWithPrivate(fail(MODULE_CODE, 'no plugin folder'), own, other, fakePort(folders()));
    expect(report.items.map(item => [item.label, 'failure' in item ? item.failure : 'read'])).toEqual([
      ['Settings', 'no plugin folder'],
      ['Thumbnails', 'no plugin folder'],
      ['Session log', 'read'],
    ]);
    expect(report.unread).toBe(2);
    expect(report.total).toBe(1000);
  });
});

describe('the free action (#645)', () => {
  it('removes only rebuildable data: settings and secrets stay', async () => {
    const disk = folders();
    const freed = await freeRebuildable(PLACES, fakePort(disk));
    expect(freed).toEqual(ok({freedBytes: 11000, removed: 4}));
    expect(disk['/p/settings']).toEqual({'settings.json': 300});
    expect(disk['/p/secrets']).toEqual({'token.json': 120});
    expect(disk['/p/thumbs']).toEqual({});
    expect(disk['/p/logs']).toEqual({});
  });

  it('counts and frees only the files a shared folder place names', async () => {
    const disk: Folders = {'/p': {'settings.json': 300, 'insert-a.png': 5000, 'search-cache.json': 700, thumbs: 4096}};
    const places: StoragePlace[] = [
      {label: 'Settings', folder: '/p', rebuildable: false, names: name => name === 'settings.json'},
      {label: 'Downloads', folder: '/p', rebuildable: true, names: name => name.startsWith('insert-')},
      {label: 'Cache', folder: '/p', rebuildable: true, names: name => name === 'search-cache.json'},
    ];
    const report = await measureStorage(places, fakePort(disk));
    expect(report.items.map(item => ('bytes' in item ? item.bytes : -1))).toEqual([300, 5000, 700]);
    const freed = await freeRebuildable(places, fakePort(disk));
    expect(freed).toEqual(ok({freedBytes: 5700, removed: 2}));
    expect(disk['/p']).toEqual({'settings.json': 300, thumbs: 4096});
  });

  it('stops at a delete that leaves the file and says what it freed', async () => {
    const port = fakePort(folders());
    port.deleteFile = async () => ok(false);
    const freed = await freeRebuildable(PLACES, port);
    expect(freed.ok).toBe(false);
    expect(!freed.ok && freed.message).toContain(
      'Thumbnails: a.png: the file is still there (freed 0 bytes before it)',
    );
  });
});
