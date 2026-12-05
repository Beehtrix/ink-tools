/**
 * The games of the Puzzles view (#453): one entry per game, in the order the view lists them. A
 * game issue adds its entry here, with its view; the game's logic stays in
 * `@ink-tools/puzzle-core` (`docs/architecture.md` › Layer rules). A puzzle game is one
 * `PuzzleGame` of `src/games/`, shown by the shared game view (`src/play/GameView.tsx`, #386).
 */
import type React from 'react';
import type {Requirement} from './requirements';
import type {Here} from './play/pages';
import {ARROWWORD} from './games/arrowword';
import {BINAIRO} from './games/binairo';
import {BOARDS} from './games/boards';
import {BRIDGES} from './games/bridges';
import {CALCUDOKU} from './games/calcudoku';
import {CODEWORD} from './games/codeword';
import {CROSSWORD} from './games/crossword';
import {FILL_IN} from './games/fillIn';
import {FUTOSHIKI} from './games/futoshiki';
import {HITORI} from './games/hitori';
import {JIGSAW} from './games/jigsaw';
import {KAKURO} from './games/kakuro';
import {KILLER} from './games/killer';
import {LIGHT_UP} from './games/lightUp';
import {MAZE} from './games/maze';
import {NONOGRAM} from './games/nonogram';
import {SLITHERLINK} from './games/slitherlink';
import {STAR_BATTLE} from './games/starBattle';
import {SUDOKU} from './games/sudoku';
import {WORD_SEARCH} from './games/wordSearch';
import {puzzleEntry} from './play/GameView';
import type {Category, PuzzleGame} from './play/puzzle';

/** The page the Puzzles view read as it opened, and its background's name (#601). */
export type OpenedPage = {here: Here; name: string};

export type GameViewProps = {
  /** Back to the game list. */
  onBack: () => void;
  /** Closes the Puzzles view; the game's title bar shows ui-kit's Close. */
  onClose: () => void;
  /**
   * Set when the Puzzles view opened on this game's page: the game's view starts from that read,
   * never reading the page again, and offers the other games under the page's puzzle (#601).
   */
  opened?: OpenedPage;
};

export type Game = {
  /** Stable, in our words: `sudoku`, `word-search`. */
  id: string;
  /** The game's name in the list. */
  title: string;
  /** One line under the name: what the player does. */
  subtitle?: string;
  /** The game list's tab it is under (#665). */
  category: Category;
  /** What this game needs beyond the plugin's own requirements, checked before its view opens. */
  requires?: readonly Requirement[];
  View: React.ComponentType<GameViewProps>;
};

/** Every game of the list, in its order: the puzzles, then the pass-and-play boards; each tab lists its own in this order (#665). */
export const PUZZLE_GAMES: readonly PuzzleGame[] = [MAZE, JIGSAW, SUDOKU, KILLER, CALCUDOKU, FUTOSHIKI, KAKURO, SLITHERLINK, BRIDGES, NONOGRAM, STAR_BATTLE, BINAIRO, HITORI, LIGHT_UP, WORD_SEARCH, FILL_IN, CODEWORD, CROSSWORD, ARROWWORD, ...BOARDS];

export const GAMES: readonly Game[] = PUZZLE_GAMES.map(game => puzzleEntry(game));
