/**
 * Calcudoku (#388): an n x n Latin square cut into cages, each cage labelled with a target and an
 * operation. The player writes 1 to n once in each row and column so each cage's digits make its
 * target with its operation. Generation follows the design of Simon Tatham's Keen (MIT), written
 * here from the rules: a seeded Latin square, cages grown on it, an operation per cage that its
 * digits allow, and a uniqueness proof, attempt after attempt until the band is met.
 *
 * A band is the lowest level of Keen's techniques that finishes the grid (#732), as
 * `deduceCalcudokuAt` describes: Easy, Medium, Hard and Expert are Keen's Easy, Normal, Hard and
 * Extreme, and a grid that needs a guess is never offered. Each band keeps its cage shape and
 * operations as a hint to the attempts: plus and minus only for Easy, no one-cell cage from Hard on.
 * Such a code carries `V2` after its side (`CD-6V2-H-…`); a code with no mark names a puzzle of the
 * bands before #732, set by the cage shape and plain deduction (`deduceCalcudoku`), and keeps it
 * (#561). The slow sides and bands come from `calcudoku-bank.ts` (#602).
 */

import { parsePuzzleCode, type Difficulty, type PuzzleId } from './code';
import { searchExactCover, type ExactCoverProblem } from './exact-cover';
import { CALCUDOKU_BANK } from './calcudoku-bank';
import { childSeed, createRandom, digest, type Random } from './random';
import { bankPair, findInBank, pickFromBank, type SeedBankEntry } from './seed-bank';

/**
 * The operations a cage can carry. `=` is a one-cell cage that names its digit. Division prints
 * as `/`: the page font has no `÷`.
 * shortcut: `/` for division, until `scripts/font-outlines.swift` adds U+00F7 on the Mac.
 */
export type CalcudokuOperation = '+' | '-' | '×' | '/' | '=';

export interface CalcudokuCage {
  /** The cage's cells, row * size + column, in reading order. */
  cells: number[];
  operation: CalcudokuOperation;
  target: number;
}

export interface Calcudoku {
  id: PuzzleId;
  size: number;
  /** Every cell is in exactly one cage. */
  cages: CalcudokuCage[];
  /** Row by row, 1 to size. */
  solution: number[];
}

/** A cell holds one digit, so 9 is the largest side; 4 is the least where cages leave a choice. */
export const CALCUDOKU_LIMITS = { minSide: 4, maxSide: 9 } as const;

/**
 * The sides offered and the bands each reaches: a band is offered only where the attempts found it
 * for every seed tried and in time for the tablet (#602). A band is the lowest level of Keen's
 * techniques that finishes the grid (#732).
 */
export const CALCUDOKU_SIZES: Readonly<Record<number, readonly Difficulty[]>> = {
  4: ['easy', 'medium', 'hard', 'expert'],
  5: ['easy', 'medium', 'hard', 'expert'],
  6: ['easy', 'medium', 'hard', 'expert'],
  7: ['easy', 'medium', 'hard', 'expert'],
  8: ['easy', 'medium', 'hard', 'expert'],
  9: ['easy', 'medium', 'hard', 'expert'],
};

/**
 * The sides and bands before #732, when a band was its cage shape and plain deduction: a code with
 * no `V2` mark names one of these, and keeps its puzzle (#561). Plain deduction rarely finished an
 * 8 x 8 or 9 x 9 of large cages, and a 9 x 9 expert took seconds per puzzle under Node.
 */
const SIZES_BEFORE_GRADES: Readonly<Record<number, readonly Difficulty[]>> = {
  4: ['easy', 'medium', 'hard', 'expert'],
  5: ['easy', 'medium', 'hard', 'expert'],
  6: ['easy', 'medium', 'hard', 'expert'],
  7: ['easy', 'medium', 'hard', 'expert'],
  8: ['easy', 'medium', 'expert'],
  9: ['easy', 'medium'],
};

interface BandRule {
  operations: readonly CalcudokuOperation[];
  /** Cage sizes drawn with these weights: index 0 is a one-cell cage. */
  sizeWeights: readonly number[];
  /** Before #732: true when plain deduction must finish the puzzle; false when it must not. */
  deducible: boolean;
}

const BAND_RULES: Readonly<Record<Difficulty, BandRule>> = {
  easy: { operations: ['+', '-'], sizeWeights: [1, 4, 2], deducible: true },
  medium: { operations: ['+', '-', '×', '/'], sizeWeights: [1, 4, 3], deducible: true },
  hard: { operations: ['+', '-', '×', '/'], sizeWeights: [0, 3, 4, 2], deducible: true },
  expert: { operations: ['+', '-', '×', '/'], sizeWeights: [0, 2, 4, 3], deducible: false },
};

/** How many seeded attempts a band gets before generation gives up with an error. */
const CALCUDOKU_ATTEMPTS = 450;
/** A two-cell cage takes minus or division over plus or times with this chance, in percent. */
const PAIR_DIFFERENCE_CHANCE = 60;
/** A cage of three or more cells takes times over plus with this chance, in percent. */
const PRODUCT_CHANCE = 40;
/** Cages of two cells are the only ones that can carry minus or division. */
const PAIR = 2;

/** The mark a code of a puzzle banded by Keen's techniques carries after its side (#732). */
const GRADES_MARK = 'V2';

/** How a generation of codes accepts an attempt: one per mark a code can carry. */
interface Generation {
  mark: string;
  sizes: Readonly<Record<number, readonly Difficulty[]>>;
  accepts: (size: number, cages: readonly CalcudokuCage[], rule: BandRule, band: Difficulty) => boolean;
}

/** Throws unless the side and the band are offered. */
function requireOffered(sizes: Generation['sizes'], size: number, difficulty: Difficulty): void {
  const bands = sizes[size];
  if (!Number.isInteger(size) || !bands) {
    throw new RangeError(`a calcudoku is ${CALCUDOKU_LIMITS.minSide} to ${CALCUDOKU_LIMITS.maxSide} cells across, not ${size}`);
  }
  if (!bands.includes(difficulty)) throw new RangeError(`a ${size} x ${size} calcudoku offers ${bands.join(', ')}, not ${difficulty}`);
}

/** True when the values make the target with the operation. */
export function cageHolds(operation: CalcudokuOperation, target: number, values: readonly number[]): boolean {
  if (operation === '=') return values.length === 1 && values[0] === target;
  if (operation === '+') return values.reduce((a, b) => a + b, 0) === target;
  if (operation === '×') return values.reduce((a, b) => a * b, 1) === target;
  if (values.length !== PAIR) return false;
  const [high, low] = values[0] >= values[1] ? values : [values[1], values[0]];
  return operation === '-' ? high - low === target : low * target === high;
}

/** The signs as the page prints them: minus as the font's en dash, wider than a hyphen. */
const PRINTED_SIGN: Readonly<Record<CalcudokuOperation, string>> = { '+': '+', '-': '–', '×': '×', '/': '/', '=': '' };

/** The cage's label as the page prints it: `12+`, `3–`, `24×`, `2/`, or the digit of a one-cell cage. */
export function cageLabel(cage: CalcudokuCage): string {
  return `${cage.target}${PRINTED_SIGN[cage.operation]}`;
}

/**
 * Every tuple of digits the cage's cells can hold (in the order of `cells`): each 1 to size, two
 * cells in one row or column never equal, and the tuple making the target.
 */
function cageTuples(size: number, cage: CalcudokuCage): number[][] {
  const { cells, operation, target } = cage;
  const clashes = cells.map((a, i) =>
    cells.slice(0, i).flatMap((b, j) => (a % size === b % size || Math.floor(a / size) === Math.floor(b / size) ? [j] : [])),
  );
  const out: number[][] = [];
  const tuple: number[] = [];
  const grow = (i: number, sum: number, product: number): void => {
    if (i === cells.length) {
      if (cageHolds(operation, target, tuple)) out.push(tuple.slice());
      return;
    }
    for (let v = 1; v <= size; v++) {
      if (clashes[i].some(j => tuple[j] === v)) continue;
      // A sum or product past the target cannot come back down.
      if (operation === '+' && sum + v > target) break;
      if (operation === '×' && target % (product * v) !== 0) continue;
      tuple.push(v);
      grow(i + 1, sum + v, product * v);
      tuple.pop();
    }
  };
  grow(0, 0, 1);
  return out;
}

/** Columns: one per cell, one per row-digit, one per column-digit, each a block of size * size. */
const BLOCKS = { cell: 0, rowValue: 1, columnValue: 2, kinds: 3 } as const;

function latinColumns(size: number, cell: number, value: number): number[] {
  const area = size * size;
  const row = Math.floor(cell / size);
  const column = cell % size;
  return [
    BLOCKS.cell * area + cell,
    BLOCKS.rowValue * area + row * size + value - 1,
    BLOCKS.columnValue * area + column * size + value - 1,
  ];
}

/** The exact-cover problem of a puzzle: one row per cage and digit tuple. */
function cageProblem(size: number, cages: readonly CalcudokuCage[]): { problem: ExactCoverProblem; owners: [number, number[]][] } {
  const rows: number[][] = [];
  const owners: [number, number[]][] = [];
  cages.forEach((cage, k) => {
    for (const tuple of cageTuples(size, cage)) {
      rows.push(cage.cells.flatMap((cell, i) => latinColumns(size, cell, tuple[i])));
      owners.push([k, tuple]);
    }
  });
  return { problem: { columns: BLOCKS.kinds * size * size, rows }, owners };
}

/** Solutions of the cages, counted up to `limit`: 0 none, 1 unique, 2 or more. */
export function countCalcudokuSolutions(size: number, cages: readonly CalcudokuCage[], limit = 2): number {
  return searchExactCover(cageProblem(size, cages).problem, limit).count;
}

/** The first solution the counter finds, row by row, or null when the cages have none. */
export function solveCalcudoku(size: number, cages: readonly CalcudokuCage[]): number[] | null {
  const { problem, owners } = cageProblem(size, cages);
  const found = searchExactCover(problem, 1).first;
  if (!found) return null;
  const out = new Array<number>(size * size).fill(0);
  for (const row of found) {
    const [k, tuple] = owners[row];
    cages[k].cells.forEach((cell, i) => (out[cell] = tuple[i]));
  }
  return out;
}

const bit = (value: number): number => 1 << (value - 1);
const isSingle = (mask: number): boolean => mask !== 0 && (mask & (mask - 1)) === 0;
const valueOf = (mask: number): number => Math.round(Math.log2(mask)) + 1;

/**
 * Plain deduction: the solution when it finishes the puzzle, else null. Each round keeps the cage
 * tuples the cells' candidates still allow, narrows the cells to them, then places the naked and
 * hidden singles of each row and column. Every step is forced, so a finish proves one solution.
 */
export function deduceCalcudoku(size: number, cages: readonly CalcudokuCage[]): number[] | null {
  const full = (1 << size) - 1;
  const candidates = new Array<number>(size * size).fill(full);
  let tuples = cages.map(cage => cageTuples(size, cage));
  const units: number[][] = [];
  for (let i = 0; i < size; i++) {
    units.push(Array.from({ length: size }, (_, c) => i * size + c));
    units.push(Array.from({ length: size }, (_, r) => r * size + i));
  }
  let changed = true;
  while (changed) {
    changed = false;
    tuples = tuples.map((list, k) => {
      const { cells } = cages[k];
      const kept = list.filter(tuple => tuple.every((v, i) => (candidates[cells[i]] & bit(v)) !== 0));
      cells.forEach((cell, i) => {
        const allowed = kept.reduce((mask, tuple) => mask | bit(tuple[i]), 0);
        if ((candidates[cell] & allowed) !== candidates[cell]) {
          candidates[cell] &= allowed;
          changed = true;
        }
      });
      return kept;
    });
    for (const unit of units) {
      for (const cell of unit) {
        if (!isSingle(candidates[cell])) continue;
        for (const other of unit) {
          if (other !== cell && candidates[other] & candidates[cell]) {
            candidates[other] &= ~candidates[cell];
            changed = true;
          }
        }
      }
      for (let v = 1; v <= size; v++) {
        const holders = unit.filter(cell => candidates[cell] & bit(v));
        if (holders.length === 1 && candidates[holders[0]] !== bit(v)) {
          candidates[holders[0]] = bit(v);
          changed = true;
        }
      }
    }
    if (candidates.some(mask => mask === 0)) return null;
  }
  return candidates.every(isSingle) ? candidates.map(valueOf) : null;
}

/** The bands in the order of the techniques they add, as Keen's levels Easy to Extreme. */
const GRADES: readonly Difficulty[] = ['easy', 'medium', 'hard', 'expert'];
const GRADE = { easy: 0, medium: 1, hard: 2, expert: 3 } as const;

const popCount = (mask: number): number => {
  let n = 0;
  for (let m = mask; m; m &= m - 1) n++;
  return n;
};

/**
 * Latin-square set reasoning over one group of lines, each a mask of the positions it can still
 * take: when k lines can take only k positions between them, no other line takes those positions.
 * Masks change in place; true when one did.
 */
function eliminateSets(lines: number[]): boolean {
  const open = lines.flatMap((mask, i) => (isSingle(mask) ? [] : [i]));
  let changed = false;
  for (let subset = 1; subset < 1 << open.length; subset++) {
    const k = popCount(subset);
    if (k < 2 || k >= open.length) continue;
    let union = 0;
    open.forEach((line, i) => {
      if (subset & (1 << i)) union |= lines[line];
    });
    if (popCount(union) !== k) continue;
    open.forEach((line, i) => {
      if (!(subset & (1 << i)) && lines[line] & union) {
        lines[line] &= ~union;
        changed = true;
      }
    });
  }
  return changed;
}

/**
 * Deduction with the techniques of one band, after Simon Tatham's Keen (MIT), written from its
 * level descriptions: the solution when they finish the puzzle, else null. Every band places the
 * row and column singles and keeps the cage tuples the candidates allow; then
 *
 * - `easy`: a cell keeps only digits some tuple of its cage holds anywhere;
 * - `medium`: a cell keeps only digits some tuple holds in that cell;
 * - `hard`: a digit every tuple of a cage puts in one row (or column) leaves the row's other cells;
 * - `expert`: Latin-square sets: k cells of a row or column with k digits between them, k digits
 *   with k places in a row or column, and k rows with a digit in only k columns.
 *
 * Every step is forced, so a finish proves the one solution.
 */
export function deduceCalcudokuAt(size: number, cages: readonly CalcudokuCage[], band: Difficulty): number[] | null {
  const level = GRADE[band];
  const full = (1 << size) - 1;
  const candidates = new Array<number>(size * size).fill(full);
  let tuples = cages.map(cage => cageTuples(size, cage));
  const rows = Array.from({ length: size }, (_, r) => Array.from({ length: size }, (_, c) => r * size + c));
  const columns = Array.from({ length: size }, (_, c) => Array.from({ length: size }, (_, r) => r * size + c));
  const units = [...rows, ...columns];
  const narrow = (cell: number, mask: number): void => {
    if ((candidates[cell] & mask) !== candidates[cell]) {
      candidates[cell] &= mask;
      changed = true;
    }
  };
  let changed = true;
  while (changed) {
    changed = false;
    tuples = tuples.map((list, k) => {
      const { cells } = cages[k];
      const kept = list.filter(tuple => tuple.every((v, i) => (candidates[cells[i]] & bit(v)) !== 0));
      if (level === GRADE.easy) {
        const anywhere = kept.reduce((mask, tuple) => tuple.reduce((m, v) => m | bit(v), mask), 0);
        cells.forEach(cell => narrow(cell, anywhere));
      } else {
        cells.forEach((cell, i) => narrow(cell, kept.reduce((mask, tuple) => mask | bit(tuple[i]), 0)));
      }
      if (level >= GRADE.hard && kept.length > 0) {
        for (const [lineOf, unitsOf] of [[(cell: number) => Math.floor(cell / size), rows], [(cell: number) => cell % size, columns]] as const) {
          for (const line of new Set(cells.map(lineOf))) {
            const forced = kept.reduce((mask, tuple) => mask & tuple.reduce((m, v, i) => (lineOf(cells[i]) === line ? m | bit(v) : m), 0), full);
            if (!forced) continue;
            for (const cell of unitsOf[line]) if (!cells.includes(cell)) narrow(cell, ~forced);
          }
        }
      }
      return kept;
    });
    for (const unit of units) {
      for (const cell of unit) {
        if (!isSingle(candidates[cell])) continue;
        for (const other of unit) if (other !== cell) narrow(other, ~candidates[cell]);
      }
      for (let v = 1; v <= size; v++) {
        const holders = unit.filter(cell => candidates[cell] & bit(v));
        if (holders.length === 1) narrow(holders[0], bit(v));
      }
    }
    if (candidates.some(mask => mask === 0)) return null;
    if (!changed && level >= GRADE.expert) {
      for (const unit of units) {
        const masks = unit.map(cell => candidates[cell]);
        // Cells to digits, then digits to cells: the hidden sets of the same line.
        const places = Array.from({ length: size }, (_, d) => masks.reduce((m, mask, i) => (mask & bit(d + 1) ? m | (1 << i) : m), 0));
        if (eliminateSets(masks)) unit.forEach((cell, i) => narrow(cell, masks[i]));
        if (eliminateSets(places)) unit.forEach((cell, i) => narrow(cell, places.reduce((m, at, d) => (at & (1 << i) ? m | bit(d + 1) : m), 0)));
      }
      for (let v = 1; v <= size; v++) {
        const at = rows.map(row => row.reduce((m, cell, c) => (candidates[cell] & bit(v) ? m | (1 << c) : m), 0));
        if (eliminateSets(at)) rows.forEach((row, r) => row.forEach((cell, c) => narrow(cell, at[r] & (1 << c) ? full : ~bit(v))));
      }
      if (candidates.some(mask => mask === 0)) return null;
    }
  }
  return candidates.every(isSingle) ? candidates.map(valueOf) : null;
}

/**
 * The band of a puzzle: the lowest whose techniques finish it, or null when even Expert's do not
 * and a player would have to guess.
 */
export function gradeCalcudoku(size: number, cages: readonly CalcudokuCage[]): Difficulty | null {
  return GRADES.find(band => deduceCalcudokuAt(size, cages, band) !== null) ?? null;
}

/** A Latin square drawn from the seed: the first cover of the shuffled cell-digit choices. */
function latinSquare(size: number, random: Random): number[] {
  const choices: [number, number][] = [];
  for (let cell = 0; cell < size * size; cell++) for (let v = 1; v <= size; v++) choices.push([cell, v]);
  random.shuffle(choices);
  const problem = { columns: BLOCKS.kinds * size * size, rows: choices.map(([cell, v]) => latinColumns(size, cell, v)) };
  const found = searchExactCover(problem, 1).first;
  if (!found) throw new Error(`no ${size} x ${size} Latin square`); // cannot happen: one always exists
  const out = new Array<number>(size * size).fill(0);
  for (const row of found) out[choices[row][0]] = choices[row][1];
  return out;
}

/** A cage size drawn with the band's weights. */
function drawCageSize(random: Random, weights: readonly number[]): number {
  let pick = random.int(weights.reduce((a, b) => a + b, 0));
  for (let i = 0; i < weights.length; i++) {
    pick -= weights[i];
    if (pick < 0) return i + 1;
  }
  return weights.length;
}

function neighbours(size: number, cell: number): number[] {
  const row = Math.floor(cell / size);
  const column = cell % size;
  const out: number[] = [];
  if (row > 0) out.push(cell - size);
  if (column > 0) out.push(cell - 1);
  if (column < size - 1) out.push(cell + 1);
  if (row < size - 1) out.push(cell + size);
  return out;
}

/**
 * The grid cut into connected cages: each grows from a free cell to its drawn size through free
 * neighbours. A cage left smaller than the band allows joins a neighbouring cage.
 */
function cutCages(size: number, random: Random, weights: readonly number[]): number[][] {
  const owner = new Array<number>(size * size).fill(-1);
  const cages: number[][] = [];
  for (const start of random.shuffle(owner.map((_, i) => i))) {
    if (owner[start] >= 0) continue;
    const k = cages.length;
    const cage = [start];
    owner[start] = k;
    const want = drawCageSize(random, weights);
    while (cage.length < want) {
      const free = cage.flatMap(cell => neighbours(size, cell)).filter(cell => owner[cell] < 0);
      if (free.length === 0) break;
      const next = random.pick(free);
      owner[next] = k;
      cage.push(next);
    }
    cages.push(cage);
  }
  const smallest = weights.findIndex(w => w > 0) + 1;
  cages.forEach((cage, k) => {
    if (cage.length >= smallest) return;
    const near = [...new Set(cage.flatMap(cell => neighbours(size, cell)).map(cell => owner[cell]).filter(o => o !== k))];
    const into = random.pick(near);
    for (const cell of cage) owner[cell] = into;
    cages[into].push(...cage);
    cages[k] = [];
  });
  return cages.filter(cage => cage.length > 0).map(cage => cage.sort((a, b) => a - b));
}

/** The operation and target a cage takes from its solution digits, drawn among the band's. */
function labelCage(cells: number[], solution: readonly number[], random: Random, operations: readonly CalcudokuOperation[]): CalcudokuCage {
  const values = cells.map(cell => solution[cell]);
  if (values.length === 1) return { cells, operation: '=', target: values[0] };
  const sum = values.reduce((a, b) => a + b, 0);
  const product = values.reduce((a, b) => a * b, 1);
  if (values.length === PAIR && random.chance(PAIR_DIFFERENCE_CHANCE)) {
    const [high, low] = values[0] >= values[1] ? values : [values[1], values[0]];
    if (operations.includes('/') && high % low === 0 && random.int(PAIR) === 0) return { cells, operation: '/', target: high / low };
    if (operations.includes('-')) return { cells, operation: '-', target: high - low };
  }
  if (operations.includes('×') && random.chance(PRODUCT_CHANCE)) return { cells, operation: '×', target: product };
  return { cells, operation: '+', target: sum };
}

/** Before #732: plain deduction finishes the hard bands, and an expert is any other unique grid. */
const BEFORE_GRADES: Generation = {
  mark: '',
  sizes: SIZES_BEFORE_GRADES,
  accepts: (size, cages, rule) => {
    const deduced = deduceCalcudoku(size, cages);
    if (rule.deducible) return deduced !== null;
    return !deduced && countCalcudokuSolutions(size, cages) === 1;
  },
};

/** Since #732: the band is the lowest level of Keen's techniques that finishes the grid. */
const CURRENT: Generation = {
  mark: GRADES_MARK,
  sizes: CALCUDOKU_SIZES,
  // The band's techniques finish the grid and the band's below do not: each band's are a superset.
  accepts: (size, cages, _rule, band) => {
    const below = GRADES[GRADE[band] - 1];
    return deduceCalcudokuAt(size, cages, band) !== null && (!below || deduceCalcudokuAt(size, cages, below) === null);
  },
};

/**
 * The puzzle of attempt `index` from the seed, or null when it misses the band. A bank entry skips
 * the band check, `graded` false: its digest proves it is the puzzle the check passed, and the
 * deductions took up to 0.3 s under `node --jitless` on a 9 x 9 expert.
 */
function attempt(generation: Generation, seed: string, index: number, size: number, band: Difficulty, graded = true): Calcudoku | null {
  const rule = BAND_RULES[band];
  const random = createRandom(childSeed(seed, index));
  const solution = latinSquare(size, random);
  const cages = cutCages(size, random, rule.sizeWeights).map(cells => labelCage(cells, solution, random, rule.operations));
  if (graded && !generation.accepts(size, cages, rule, band)) return null;
  return { id: { game: 'calcudoku', size: `${size}${generation.mark}`, difficulty: band, seed }, size, cages, solution };
}

/** The first attempt from the seed that meets the band, and its index; throws when none does. */
function firstAttempt(generation: Generation, seed: string, size: number, difficulty: Difficulty): { index: number; puzzle: Calcudoku } {
  requireOffered(generation.sizes, size, difficulty);
  for (let index = 0; index < CALCUDOKU_ATTEMPTS; index++) {
    const puzzle = attempt(generation, seed, index, size, difficulty);
    if (puzzle) return { index, puzzle };
  }
  throw new Error(`no ${difficulty} ${size} x ${size} calcudoku from seed «${seed}» in ${CALCUDOKU_ATTEMPTS} attempts`);
}

/**
 * A calcudoku of the given side and band from the seed, made live: the same three arguments always
 * give the same puzzle, with exactly one solution, banded by Keen's techniques; its code carries
 * the `V2` mark of #732. Throws on a side not offered, or when no attempt meets the band.
 */
export const generateCalcudoku = (seed: string, size: number, difficulty: Difficulty): Calcudoku =>
  firstAttempt(CURRENT, seed, size, difficulty).puzzle;

/**
 * A bank entry's text (#552): the index of the seed's first attempt that meets the band, and the
 * digest of the puzzle it makes, so an entry is one attempt to make again and is checked when it is.
 * Only `scripts/seed-bank.cjs` calls it.
 */
export function calcudokuBankText(seed: string, size: number, difficulty: Difficulty): string {
  const { index, puzzle } = firstAttempt(CURRENT, seed, size, difficulty);
  return `${index}:${digest(puzzle)}`;
}

/** The puzzle a bank entry names, checked against its digest; throws when it is not that puzzle. */
export function calcudokuOfEntry(entry: SeedBankEntry, size: number, difficulty: Difficulty): Calcudoku {
  const [index, expected] = entry.text.split(':');
  const puzzle = attempt(CURRENT, entry.seed, Number(index), size, difficulty, false);
  if (!puzzle || digest(puzzle) !== expected) throw new Error(`the calcudoku bank entry «${entry.seed}/${entry.text}» is not the puzzle it names`);
  return puzzle;
}

/**
 * The calcudoku a new page shows: at a side and band in the bank, the entry the seed picks, ready at
 * once and named by its own seed (#602); elsewhere `generateCalcudoku`'s, made live.
 */
export function newCalcudoku(seed: string, size: number, difficulty: Difficulty): Calcudoku {
  requireOffered(CALCUDOKU_SIZES, size, difficulty);
  const entry = pickFromBank(CALCUDOKU_BANK, bankPair(size, difficulty), seed);
  return entry ? calcudokuOfEntry(entry, size, difficulty) : generateCalcudoku(seed, size, difficulty);
}

/**
 * The calcudoku a puzzle code names (`CD-6V2-M-7K2Q9X`, or `CD-6-M-…` before #732), the same one
 * every time (#388), banked or not.
 */
export function calcudokuFromCode(code: string): Calcudoku {
  const id = parsePuzzleCode(code);
  if (id.game !== 'calcudoku') throw new RangeError(`«${code}» is not a calcudoku code`);
  const match = new RegExp(`^(\\d+)(${GRADES_MARK})?$`).exec(id.size);
  if (!match) throw new RangeError(`«${id.size}» is not a calcudoku side`);
  const size = Number(match[1]);
  if (!match[2]) return firstAttempt(BEFORE_GRADES, id.seed, size, id.difficulty).puzzle;
  const entry = findInBank(CALCUDOKU_BANK, bankPair(size, id.difficulty), id.seed);
  return entry ? calcudokuOfEntry(entry, size, id.difficulty) : generateCalcudoku(id.seed, size, id.difficulty);
}
