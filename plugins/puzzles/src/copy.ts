import {ABOUT_TEXT} from '@ink-tools/ui-kit/controlsCopy';
import {PERMISSION_FILE_DELETE, PERMISSION_FILE_READ, PERMISSION_FILE_WRITE} from '@ink-tools/sn-adapter/official';
import type {Category} from './play/puzzle';

/** Puzzles' own strings; each game keeps its own beside its view. English only (#93). */
export const copy = {
  title: 'Puzzles',
  /** The game list's bar action and the Settings it opens (#726). */
  settings: 'Settings',
  'settings.about': ABOUT_TEXT,
  /** The toolbar button, which opens the view (#666). */
  button: 'Puzzles…',
  'games.none': 'No games yet. A newer version of Puzzles adds them.',
  /** The game list's tabs (#665), in Supernote's sentence case. */
  categories: {
    logic: 'Logic',
    words: 'Words',
    mazes: 'Mazes',
    'two-players': 'Two players',
  } as Record<Category, string>,
  'games.noneInTab': 'No games in this tab yet. A newer version of Puzzles adds them.',
  /** The line at the foot of the game list (#541, owner D113 A): the space Puzzles' files use. */
  'space.used': (size: string) => `Puzzles' files use ${size} on this tablet.`,
  'space.failed': 'Puzzles could not measure the space its files use.',
  /**
   * Each permission by the name the tablet's Settings shows (#453); «File delete» follows the other
   * two, and the device round of #541 confirms it.
   */
  permissionNames: {
    [PERMISSION_FILE_READ]: 'File read',
    [PERMISSION_FILE_WRITE]: 'File write',
    [PERMISSION_FILE_DELETE]: 'File delete',
  } as Record<string, string>,
  /** The Needs state while a declared permission is not granted (#245, #453). */
  needsPermission: (names: string) => `Puzzles needs ${names}`,
  'needs.files':
    'Puzzles reads and writes files to put each game on a new page of your note, and deletes each page image once the page is in the note.',
  'needs.allow': 'Allow',
  /** The Needs state after the host refused: only the person can allow it now. */
  refusedSteps: (names: string) => [
    'Open Settings > Apps > Plugins > Puzzles.',
    `Allow ${names}.`,
    'Open the game again.',
  ],
  /** The Error state when the permission check itself fails: its cause is not known. */
  'error.check': 'Puzzles could not check its permissions.',
  'error.checkHint':
    'Press Retry. If it fails again, close Puzzles and press its button in the note again.',
} as const;
