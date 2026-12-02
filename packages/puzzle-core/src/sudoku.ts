/**
 * Classic sudoku from 4 x 4 to 16 x 16 (#380). Digging: a full grid drawn from the seed, then clues
 * removed in a seeded order while the techniques of the band still finish it, which proves one
 * solution. Digging runs on the Mac into a bank; a game takes a bank entry by its seed and shows it
 * another way, which keeps its one solution and its band. The result is our own model; drawing it
 * is the page renderer's job.
 */

import { parsePuzzleCode, type Difficulty, type PuzzleId } from './code';
import { searchExactCover, type ExactCoverProblem } from './exact-cover';
import { childSeed, createRandom, type Random } from './random';
import { SUDOKU_BANK } from './sudoku-bank';
import { SUDOKU_BANK_V1 } from './sudoku-bank-v1';
import {
  bandRank,
  finishSudoku,
  HIDDEN_SINGLE,
  isSingleAt,
  rateSudoku,
  solvesWithin,
  techniqueBand,
  TECHNIQUE_BANDS,
  TECHNIQUE_BANDS_V1,
  type BandTable,
  type SudokuRating,
  type SudokuShape,
} from './sudoku-techniques';

/**
 * The sizes offered and their boxes (rows x columns), with the bands each one can reach: a band is
 * offered only where the attempts found it for every seed tried (a 6 x 6 rarely needs more than singles).
 */
export const SUDOKU_SIZES: Readonly<Record<number, SudokuShape & { bands: readonly Difficulty[] }>> = {
  4: { size: 4, boxRows: 2, boxCols: 2, bands: ['easy'] },
  6: { size: 6, boxRows: 2, boxCols: 3, bands: ['easy'] },
  8: { size: 8, boxRows: 2, boxCols: 4, bands: ['easy', 'medium'] },
  9: { size: 9, boxRows: 3, boxCols: 3, bands: ['easy', 'medium', 'hard', 'expert'] },
  10: { size: 10, boxRows: 2, boxCols: 5, bands: ['easy', 'medium', 'hard'] },
  12: { size: 12, boxRows: 3, boxCols: 4, bands: ['easy', 'medium', 'hard'] },
  16: { size: 16, boxRows: 4, boxCols: 4, bands: ['easy', 'medium', 'hard'] },
};

export interface Sudoku {
  id: PuzzleId;
  shape: SudokuShape;
  /** Row by row, 0 for an empty cell. */
  givens: number[];
  solution: number[];
  rating: SudokuRating;
}

/**
 * The fewest givens a 9 x 9 of each band keeps (#660), so even a Hard grid is not sparse; another
 * size keeps the same share of its cells, rounded up.
 */
const NINE_BY_NINE_GIVENS: Readonly<Record<Difficulty, number>> = { easy: 36, medium: 30, hard: 26, expert: 22 };
const NINE_BY_NINE_CELLS = 81;

/** The fewest givens a sudoku of this size and band keeps. */
export const minimumGivens = (size: number, difficulty: Difficulty): number =>
  Math.ceil((NINE_BY_NINE_GIVENS[difficulty] * size * size) / NINE_BY_NINE_CELLS);

/** How many seeded attempts a band gets before generation gives up with an error. */
const SUDOKU_ATTEMPTS = 230;

const problems = new Map<number, ExactCoverProblem>();

/** The four constraint kinds of a sudoku, each a block of n * n exact-cover columns, in this order. */
const CONSTRAINT = { cell: 0, rowValue: 1, columnValue: 2, boxValue: 3, kinds: 4 } as const;

/** Row r*n*n + c*n + (v-1) places v at (r, c); columns are cell, row-value, column-value, box-value. */
function problemFor(shape: SudokuShape): ExactCoverProblem {
  const known = problems.get(shape.size);
  if (known) return known;
  const n = shape.size;
  const area = n * n;
  const rows: number[][] = [];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const box = Math.floor(r / shape.boxRows) * (n / shape.boxCols) + Math.floor(c / shape.boxCols);
      for (let v = 0; v < n; v++) {
        rows.push([
          CONSTRAINT.cell * area + r * n + c,
          CONSTRAINT.rowValue * area + r * n + v,
          CONSTRAINT.columnValue * area + c * n + v,
          CONSTRAINT.boxValue * area + box * n + v,
        ]);
      }
    }
  }
  const problem = { columns: CONSTRAINT.kinds * area, rows };
  problems.set(shape.size, problem);
  return problem;
}

const chosenRows = (n: number, values: readonly number[]): number[] => {
  const chosen: number[] = [];
  values.forEach((v, cell) => {
    if (v) chosen.push(cell * n + v - 1);
  });
  return chosen;
};

/** Solutions of a grid (0 for empty), counted up to `limit`: 0 none, 1 unique, 2 or more. */
export function countSudokuSolutions(shape: SudokuShape, values: readonly number[], limit = 2): number {
  return searchExactCover(problemFor(shape), limit, chosenRows(shape.size, values)).count;
}

/** The one solution of a grid, or null when it has none. */
export function solveSudoku(shape: SudokuShape, values: readonly number[]): number[] | null {
  const n = shape.size;
  const found = searchExactCover(problemFor(shape), 1, chosenRows(n, values)).first;
  if (!found) return null;
  const out = new Array<number>(n * n).fill(0);
  for (const row of found) out[Math.floor(row / n)] = (row % n) + 1;
  return out;
}

function fullGrid(shape: SudokuShape, seed: string): number[] {
  const random = createRandom(seed);
  const base = problemFor(shape);
  const order = random.shuffle(base.rows.map((_, i) => i));
  const found = searchExactCover({ columns: base.columns, rows: order.map(i => base.rows[i]) }, 1).first;
  if (!found) throw new Error(`no full ${shape.size} x ${shape.size} grid`); // cannot happen for a valid shape
  const n = shape.size;
  const out = new Array<number>(n * n).fill(0);
  for (const row of found) {
    const original = order[row];
    out[Math.floor(original / n)] = (original % n) + 1;
  }
  return out;
}

function attempt(shape: SudokuShape, seed: string, difficulty: Difficulty): { givens: number[]; solution: number[]; rating: SudokuRating } {
  const solution = fullGrid(shape, childSeed(seed, 'grid'));
  const givens = solution.slice();
  const random = createRandom(childSeed(seed, 'remove'));
  // A band below hidden singles may keep a removal only a naked single refills (#660).
  const hidden = bandRank(techniqueBand(HIDDEN_SINGLE)) <= bandRank(difficulty);
  const floor = minimumGivens(shape.size, difficulty);
  let count = givens.length;
  for (const cell of random.shuffle(givens.map((_, i) => i))) {
    if (count <= floor) break;
    const value = givens[cell];
    givens[cell] = 0;
    count--;
    // A grid the techniques finish has exactly one solution: each step is forced, and the givens
    // come from a full grid, so no separate uniqueness count is needed. The givens so far are
    // finished by the techniques, so a cell they force at once needs no new rating (#380, tablet speed).
    if (isSingleAt(shape, givens, cell, value, hidden)) continue;
    if (!solvesWithin(shape, givens, difficulty)) {
      givens[cell] = value;
      count++;
    }
  }
  return { givens, solution, rating: rateSudoku(shape, givens) };
}

function offeredShape(size: number, difficulty: Difficulty): SudokuShape {
  const offered = SUDOKU_SIZES[size];
  if (!offered) throw new RangeError(`sudoku size ${size} is not offered: ${Object.keys(SUDOKU_SIZES).join(', ')}`);
  if (!offered.bands.includes(difficulty)) {
    throw new RangeError(`a ${size} x ${size} sudoku offers ${offered.bands.join(', ')}, not ${difficulty}`);
  }
  return { size: offered.size, boxRows: offered.boxRows, boxCols: offered.boxCols };
}

/**
 * Digs a sudoku from the seed: a full grid, then clues removed while the techniques of the band
 * still finish it, attempt after attempt until the band is exact. The same arguments always give
 * the same puzzle. It can take seconds for a hard band on the tablet, so the plugin does not call
 * it: `scripts/sudoku-bank.cjs` runs it on the Mac to write the bank `generateSudoku` reads.
 */
export function digSudoku(seed: string, size: number, difficulty: Difficulty): Sudoku {
  const shape = offeredShape(size, difficulty);
  for (let i = 0; i < SUDOKU_ATTEMPTS; i++) {
    const made = attempt(shape, childSeed(seed, i), difficulty);
    if (made.rating.difficulty !== null && bandRank(made.rating.difficulty) === bandRank(difficulty)) {
      return { id: { game: 'sudoku', size: String(size), difficulty, seed }, shape, ...made };
    }
  }
  throw new Error(`no ${difficulty} ${size} x ${size} sudoku from seed «${seed}» in ${SUDOKU_ATTEMPTS} attempts`);
}

/** A bank entry's digit base: one digit per cell holds every value up to 16. */
const BANK_RADIX = 36;

/** A bank entry's text: one base-36 digit per cell, row by row, 0 for an empty cell. */
export const encodeSudoku = (values: readonly number[]): string => values.map(v => v.toString(BANK_RADIX)).join('');
export const decodeSudoku = (text: string): number[] => [...text].map(ch => parseInt(ch, BANK_RADIX));

/** A shuffle of 0..count-1 in groups of `group`: the groups move, and the members within each. */
function groupedOrder(random: Random, count: number, group: number): number[] {
  const order: number[] = [];
  for (const g of random.shuffle(Array.from({ length: count / group }, (_, i) => i))) {
    for (const member of random.shuffle(Array.from({ length: group }, (_, i) => i))) order.push(g * group + member);
  }
  return order;
}

/**
 * The same puzzle seen another way: digits relabelled, bands and the rows in each band moved,
 * stacks and the columns in each moved, and a square-box grid perhaps mirrored on its diagonal.
 * Each keeps the rows, columns and boxes as units, so the solution stays unique and the same
 * techniques finish it.
 */
function transformSudoku(shape: SudokuShape, values: readonly number[], random: Random): number[] {
  const n = shape.size;
  const digits = [0, ...random.shuffle(Array.from({ length: n }, (_, i) => i + 1))];
  const rows = groupedOrder(random, n, shape.boxRows);
  const columns = groupedOrder(random, n, shape.boxCols);
  const mirror = shape.boxRows === shape.boxCols && random.int(2) === 1;
  const out = new Array<number>(n * n);
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const from = rows[r] * n + columns[c];
      out[mirror ? c * n + r : r * n + c] = digits[values[from]];
    }
  }
  return out;
}

/** How many seeded views of bank entries are tried before giving up; one is expected to do. */
const BANK_TRIES = 8;

/** The mark a page code of a sudoku made by the bands of #660 carries after its size (`SU-9V2-H-…`). */
const BANDS_MARK = 'V2';

/** A bank and the band table that rated it: one per generation a page code can name. */
interface Generation {
  bank: Readonly<Record<string, readonly string[]>>;
  table: BandTable;
  mark: string;
}

const CURRENT: Generation = { bank: SUDOKU_BANK, table: TECHNIQUE_BANDS, mark: BANDS_MARK };
/** The bank and bands of #380, for page codes with no mark, so they keep their puzzle (#561). */
const BEFORE_BANDS: Generation = { bank: SUDOKU_BANK_V1, table: TECHNIQUE_BANDS_V1, mark: '' };

function fromBank(generation: Generation, seed: string, size: number, difficulty: Difficulty): Sudoku {
  const shape = offeredShape(size, difficulty);
  const entries = generation.bank[`${size}:${difficulty}`];
  if (!entries?.length) throw new Error(`the sudoku bank has no ${difficulty} ${size} x ${size} puzzle`);
  for (let i = 0; i < BANK_TRIES; i++) {
    const random = createRandom(childSeed(seed, `bank/${i}`));
    const givens = transformSudoku(shape, decodeSudoku(random.pick(entries)), random);
    const rating = rateSudoku(shape, givens, 'expert', generation.table);
    // The techniques finish every bank puzzle, and what they find is its one solution.
    const solution = finishSudoku(shape, givens);
    // The views keep the band; the check keeps a puzzle of another band from ever reaching a player.
    if (solution && rating.difficulty === difficulty) {
      return { id: { game: 'sudoku', size: `${size}${generation.mark}`, difficulty, seed }, shape, givens, solution, rating };
    }
  }
  throw new Error(`no ${difficulty} ${size} x ${size} sudoku from seed «${seed}» in ${BANK_TRIES} views of the bank`);
}

/**
 * A sudoku of the given size and band from the seed: the same three arguments always give the same
 * puzzle. It takes a dug puzzle of that size and band from the bank and shows it another way, both
 * chosen by the seed, so it is ready at once on the tablet (#380). Its code carries the `V2` mark of
 * the bands of #660. Throws on a size not offered or a band the size cannot reach.
 */
export const generateSudoku = (seed: string, size: number, difficulty: Difficulty): Sudoku =>
  fromBank(CURRENT, seed, size, difficulty);

/**
 * The sudoku an unmarked code named before #660, from the bank and bands of #380. Killer Sudoku
 * draws its grid here, so its puzzles stay as they were.
 */
export const generateSudokuBeforeBands = (seed: string, size: number, difficulty: Difficulty): Sudoku =>
  fromBank(BEFORE_BANDS, seed, size, difficulty);

/** The sudoku a puzzle code names (`SU-9V2-H-7K2Q9X`, or `SU-9-H-…` before #660), the same one every time (#383). */
export function sudokuFromCode(code: string): Sudoku {
  const id = parsePuzzleCode(code);
  if (id.game !== 'sudoku') throw new RangeError(`«${code}» is not a sudoku code`);
  const match = new RegExp(`^(\\d+)(${BANDS_MARK})?$`).exec(id.size);
  if (!match) throw new RangeError(`«${id.size}» is not a sudoku size`);
  return fromBank(match[2] ? CURRENT : BEFORE_BANDS, id.seed, Number(match[1]), id.difficulty);
}
