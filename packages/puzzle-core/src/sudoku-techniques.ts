/**
 * The human-style sudoku solver (#380): named techniques tried from the easiest, the hardest one a
 * puzzle needs sets its band, and the first one that applies is the next logical step of a hint.
 *
 * Candidates are bit masks (bit v-1 for value v), so grids up to 16 x 16 fit in one integer.
 */

import type { Difficulty } from './code';

export interface SudokuShape {
  /** Side length: the number of values and of cells per row. */
  size: number;
  boxRows: number;
  boxCols: number;
  /**
   * A jigsaw sudoku's region number 0..size-1 of each cell, row by row, in place of the boxes
   * (#660); the techniques read a region as they read a box.
   */
  regions?: readonly number[];
}

/** The single a band below Medium leaves out (#660). */
export const HIDDEN_SINGLE = 'hidden single';

/** The techniques that place a value. */
export type SingleTechnique = 'naked single' | typeof HIDDEN_SINGLE;

export type Technique =
  | SingleTechnique
  | 'locked candidates'
  | 'naked pair'
  | 'hidden pair'
  | 'naked triple'
  | 'hidden triple'
  | 'x-wing'
  | 'xy-wing'
  | 'swordfish';

/** A band for each technique, in the order they are tried; every table keeps that one order. */
export type BandTable = readonly (readonly [Technique, Difficulty])[];

/**
 * The band each technique belongs to, the order of this table being the order they are tried
 * (#660): Easy needs naked singles only, Medium hidden singles, Hard locked candidates and pairs,
 * Expert triples and the fish and wing patterns, as common sudoku apps band them.
 */
export const TECHNIQUE_BANDS: BandTable = [
  ['naked single', 'easy'],
  ['hidden single', 'medium'],
  ['locked candidates', 'hard'],
  ['naked pair', 'hard'],
  ['hidden pair', 'hard'],
  ['naked triple', 'expert'],
  ['hidden triple', 'expert'],
  ['x-wing', 'expert'],
  ['xy-wing', 'expert'],
  ['swordfish', 'expert'],
];

/**
 * The table of #380, one band higher: it still rates the bank behind page codes made before #660,
 * which carry no `V2` mark, so an older page keeps the puzzle it printed (#561).
 */
export const TECHNIQUE_BANDS_V1: BandTable = [
  ['naked single', 'easy'],
  ['hidden single', 'easy'],
  ['locked candidates', 'medium'],
  ['naked pair', 'hard'],
  ['hidden pair', 'hard'],
  ['naked triple', 'hard'],
  ['hidden triple', 'hard'],
  ['x-wing', 'expert'],
  ['xy-wing', 'expert'],
  ['swordfish', 'expert'],
];

const BAND_ORDER: readonly Difficulty[] = ['easy', 'medium', 'hard', 'expert'];

export const bandRank = (band: Difficulty): number => BAND_ORDER.indexOf(band);

export interface CellValue {
  cell: number;
  value: number;
}

/** A row, a column or a box: the three kinds of unit a value appears once in. */
export type SudokuUnit = 'row' | 'column' | 'box';

/** One logical step: the technique, the values it places and the candidates it removes. */
export interface SudokuStep {
  technique: Technique;
  placements: CellValue[];
  eliminations: CellValue[];
  /**
   * The unit a hint names (#661): for a hidden single, where its value has this one place; for a
   * subset or locked candidates, the unit it works in; for a fish, the kind of line it is made of.
   * An xy-wing and a naked single have none.
   */
  unit?: SudokuUnit;
  /** The cells an elimination technique uses (its pair, triple, fish corners or wing), which a hint marks; a single has none. */
  cells?: number[];
}

/** The techniques that only rule candidates out, so the ones a hint explains by their cells. */
export type EliminationTechnique = Exclude<Technique, SingleTechnique>;

/** The kind of the unit numbered `u` in a geometry's `units`: rows, then columns, then boxes. */
const unitKind = (u: number, size: number): SudokuUnit => (u < size ? 'row' : u < 2 * size ? 'column' : 'box');

export interface SudokuRating {
  /** The band of the hardest technique needed, or null when these techniques cannot finish it. */
  difficulty: Difficulty | null;
  hardest: Technique | null;
  /** How many steps the solve took. */
  steps: number;
}

/** Where a unit crosses another: the shared cells, and the other unit's cells outside this one. */
interface Crossing {
  cells: number[];
  outside: number[];
}

interface Geometry {
  shape: SudokuShape;
  units: number[][];
  /** For each cell, the indices of its row, column and box in `units`. */
  unitsOf: number[][];
  peers: number[][];
  /**
   * For each unit, its crossings grouped by the kind of the other unit: a row or a column has one
   * group (its boxes); a box has two (its rows, then its columns), the order `unitsOf` gives.
   */
  crossings: Crossing[][][];
}

/**
 * The geometries made so far, by shape: a few box shapes, and of jigsaw regions only the newest,
 * as digging rates one layout many times and every layout is new.
 */
const geometries = new Map<string, Geometry>();
let lastRegions: { key: string; made: Geometry } | null = null;

/** The box units of a shape: its regions when it has them, else its rectangular boxes. */
function boxUnits(shape: SudokuShape): number[][] {
  const n = shape.size;
  if (shape.regions) {
    const regions = shape.regions;
    return Array.from({ length: n }, (_, region) => regions.flatMap((owner, cell) => (owner === region ? [cell] : [])));
  }
  const boxes: number[][] = [];
  for (let br = 0; br < n; br += shape.boxRows) {
    for (let bc = 0; bc < n; bc += shape.boxCols) {
      const box: number[] = [];
      for (let r = br; r < br + shape.boxRows; r++) for (let c = bc; c < bc + shape.boxCols; c++) box.push(r * n + c);
      boxes.push(box);
    }
  }
  return boxes;
}

export function geometry(shape: SudokuShape): Geometry {
  const key = `${shape.size}:${shape.boxRows}x${shape.boxCols}${shape.regions ? `:${shape.regions.join(',')}` : ''}`;
  const known = shape.regions ? (lastRegions?.key === key ? lastRegions.made : undefined) : geometries.get(key);
  if (known) return known;
  const n = shape.size;
  const units: number[][] = [];
  for (let r = 0; r < n; r++) units.push(Array.from({ length: n }, (_, c) => r * n + c));
  for (let c = 0; c < n; c++) units.push(Array.from({ length: n }, (_, r) => r * n + c));
  units.push(...boxUnits(shape));
  const unitsOf: number[][] = Array.from({ length: n * n }, () => []);
  units.forEach((unit, u) => unit.forEach(cell => unitsOf[cell].push(u)));
  const peers = unitsOf.map((us, cell) => {
    const set = new Set<number>();
    for (const u of us) for (const other of units[u]) if (other !== cell) set.add(other);
    return [...set].sort((a, b) => a - b);
  });
  const crossingsWith = (u: number, others: number[]): Crossing[] =>
    others.map(other => ({
      cells: units[u].filter(cell => unitsOf[cell].includes(other)),
      outside: units[other].filter(cell => !unitsOf[cell].includes(u)),
    }));
  const boxesOf = (unit: number[]): number[] => [...new Set(unit.map(cell => unitsOf[cell][2]))];
  const crossings = units.map((unit, u) =>
    u < 2 * n
      ? [crossingsWith(u, boxesOf(unit))]
      : [crossingsWith(u, [...new Set(unit.map(cell => unitsOf[cell][0]))]), crossingsWith(u, [...new Set(unit.map(cell => unitsOf[cell][1]))])],
  );
  const made = { shape, units, unitsOf, peers, crossings };
  if (shape.regions) lastRegions = { key, made };
  else geometries.set(key, made);
  return made;
}

const bit = (value: number): number => 1 << (value - 1);
const popcount = (mask: number): number => {
  let m = mask;
  let count = 0;
  while (m) {
    m &= m - 1;
    count++;
  }
  return count;
};
const TOP_BIT = 31;
const lowestValue = (mask: number): number => TOP_BIT - Math.clz32(mask & -mask) + 1;
const valuesOf = (mask: number): number[] => {
  const out: number[] = [];
  for (let m = mask; m; m &= m - 1) out.push(lowestValue(m));
  return out;
};

/** The solver's working state: values (0 empty) and each empty cell's candidates. */
class Board {
  readonly values: number[];
  readonly candidates: number[];

  constructor(readonly geo: Geometry, values: readonly number[]) {
    const n = geo.shape.size; // at most 16, so every mask fits in one integer
    const all = (1 << n) - 1;
    this.values = values.slice();
    const candidates = new Array<number>(values.length);
    for (let cell = 0; cell < values.length; cell++) candidates[cell] = values[cell] ? 0 : all;
    for (let cell = 0; cell < values.length; cell++) {
      if (!values[cell]) continue;
      const clear = ~bit(values[cell]);
      const around = geo.peers[cell];
      for (let i = 0; i < around.length; i++) candidates[around[i]] &= clear;
    }
    this.candidates = candidates;
  }

  place(cell: number, value: number): void {
    const { candidates } = this;
    this.values[cell] = value;
    candidates[cell] = 0;
    const clear = ~bit(value);
    const around = this.geo.peers[cell];
    for (let i = 0; i < around.length; i++) candidates[around[i]] &= clear;
  }

  apply(step: SudokuStep): void {
    const { eliminations, placements } = step;
    for (let i = 0; i < eliminations.length; i++) this.candidates[eliminations[i].cell] &= ~bit(eliminations[i].value);
    for (let i = 0; i < placements.length; i++) this.place(placements[i].cell, placements[i].value);
  }

  // Plain index loops in the solver's hot paths: the tablet's engine has no JIT, so a callback or
  // an iterator per cell costs several times a loop (#380, measured with `node --jitless`).
  solved(): boolean {
    const { values } = this;
    for (let cell = 0; cell < values.length; cell++) if (values[cell] === 0) return false;
    return true;
  }

  /** True when an empty cell has no candidate left: the givens contradict each other. */
  broken(): boolean {
    const { values, candidates } = this;
    for (let cell = 0; cell < values.length; cell++) if (values[cell] === 0 && candidates[cell] === 0) return true;
    return false;
  }
}

type Finder = (board: Board) => SudokuStep | null;

const nakedSingle: Finder = board => {
  const { values, candidates } = board;
  for (let cell = 0; cell < values.length; cell++) {
    const mask = candidates[cell];
    if (values[cell] === 0 && mask !== 0 && (mask & (mask - 1)) === 0) {
      return { technique: 'naked single', placements: [{ cell, value: lowestValue(mask) }], eliminations: [] };
    }
  }
  return null;
};

const hiddenSingle: Finder = board => {
  const { candidates } = board;
  const { units } = board.geo;
  for (let u = 0; u < units.length; u++) {
    const unit = units[u];
    // The values seen once and more than once in the unit; the lowest seen exactly once is the
    // single, as a scan of the values in order would find it.
    let once = 0;
    let twice = 0;
    for (let i = 0; i < unit.length; i++) {
      const mask = candidates[unit[i]];
      twice |= once & mask;
      once |= mask;
    }
    const single = once & ~twice;
    if (single === 0) continue;
    const value = lowestValue(single);
    const b = bit(value);
    for (let i = 0; i < unit.length; i++) {
      if (candidates[unit[i]] & b) {
        return { technique: HIDDEN_SINGLE, placements: [{ cell: unit[i], value }], eliminations: [], unit: unitKind(u, board.geo.shape.size) };
      }
    }
  }
  return null;
};

/**
 * Pointing and claiming: a value confined to one unit's overlap with another leaves the rest of the
 * other. Units are tried in order, values from the lowest, and a box's rows before its columns.
 */
const lockedCandidates: Finder = board => {
  const { candidates } = board;
  const { units, crossings } = board.geo;
  for (let u = 0; u < units.length; u++) {
    const unit = units[u];
    // The values with two or more candidate cells in the unit.
    let once = 0;
    let many = 0;
    for (let i = 0; i < unit.length; i++) {
      const mask = candidates[unit[i]];
      many |= once & mask;
      once |= mask;
    }
    if (many === 0) continue;
    // Per group, the values that lie in one crossing only.
    const groups = crossings[u];
    const confined: number[] = [];
    let anyConfined = 0;
    for (let g = 0; g < groups.length; g++) {
      let seen = 0;
      let again = 0;
      const group = groups[g];
      for (let k = 0; k < group.length; k++) {
        const crossing = group[k];
        let union = 0;
        for (let i = 0; i < crossing.cells.length; i++) union |= candidates[crossing.cells[i]];
        again |= seen & union;
        seen |= union;
      }
      confined.push(many & seen & ~again);
      anyConfined |= confined[g];
    }
    for (let left = anyConfined; left; left &= left - 1) {
      const b = left & -left;
      for (let g = 0; g < groups.length; g++) {
        if (!(confined[g] & b)) continue;
        const group = groups[g];
        for (let k = 0; k < group.length; k++) {
          const crossing = group[k];
          let inside = false;
          for (let i = 0; i < crossing.cells.length; i++) if (candidates[crossing.cells[i]] & b) inside = true;
          if (!inside) continue;
          const eliminations: CellValue[] = [];
          const { outside } = crossing;
          for (let i = 0; i < outside.length; i++) {
            if (candidates[outside[i]] & b) eliminations.push({ cell: outside[i], value: lowestValue(b) });
          }
          if (eliminations.length) {
            const cells = crossing.cells.filter(cell => candidates[cell] & b);
            return { technique: 'locked candidates', placements: [], eliminations, unit: unitKind(u, board.geo.shape.size), cells };
          }
        }
      }
    }
  }
  return null;
};

function combinations(items: readonly number[], k: number): number[][] {
  const out: number[][] = [];
  const pick = (start: number, chosen: number[]): void => {
    if (chosen.length === k) {
      out.push(chosen.slice());
      return;
    }
    for (let i = start; i < items.length; i++) {
      chosen.push(items[i]);
      pick(i + 1, chosen);
      chosen.pop();
    }
  };
  pick(0, []);
  return out;
}

const nakedSubset = (k: number, technique: Technique): Finder => board => {
  for (let u = 0; u < board.geo.units.length; u++) {
    const unit = board.geo.units[u];
    const open = unit.filter(cell => board.values[cell] === 0);
    if (open.length <= k) continue;
    const small = open.filter(cell => popcount(board.candidates[cell]) <= k);
    for (const group of combinations(small, k)) {
      const union = group.reduce((mask, cell) => mask | board.candidates[cell], 0);
      if (popcount(union) !== k) continue;
      const eliminations: CellValue[] = [];
      for (const cell of open) {
        if (group.includes(cell)) continue;
        for (const value of valuesOf(board.candidates[cell] & union)) eliminations.push({ cell, value });
      }
      if (eliminations.length) return { technique, placements: [], eliminations, unit: unitKind(u, board.geo.shape.size), cells: group };
    }
  }
  return null;
};

const hiddenSubset = (k: number, technique: Technique): Finder => board => {
  const n = board.geo.shape.size;
  for (let u = 0; u < board.geo.units.length; u++) {
    const unit = board.geo.units[u];
    const open = unit.filter(cell => board.values[cell] === 0);
    if (open.length <= k) continue;
    const where = new Map<number, number[]>();
    for (let v = 1; v <= n; v++) {
      const cells = open.filter(cell => board.candidates[cell] & bit(v));
      if (cells.length >= 1 && cells.length <= k) where.set(v, cells);
    }
    for (const group of combinations([...where.keys()], k)) {
      const cells = new Set<number>();
      for (const v of group) for (const cell of where.get(v) as number[]) cells.add(cell);
      if (cells.size !== k) continue;
      const keep = group.reduce((mask, v) => mask | bit(v), 0);
      const eliminations: CellValue[] = [];
      for (const cell of [...cells].sort((a, b) => a - b)) {
        for (const value of valuesOf(board.candidates[cell] & ~keep)) eliminations.push({ cell, value });
      }
      if (eliminations.length) return { technique, placements: [], eliminations, unit: unitKind(u, board.geo.shape.size), cells: [...cells].sort((a, b) => a - b) };
    }
  }
  return null;
};

/** A fish of k lines: value v sits in k lines only within k cross lines, so the rest of those crosses lose v. */
const fish = (k: number, technique: Technique): Finder => board => {
  const n = board.geo.shape.size;
  for (const byRow of [true, false]) {
    const cellAt = (line: number, cross: number): number => (byRow ? line * n + cross : cross * n + line);
    for (let v = 1; v <= n; v++) {
      const masks: number[] = [];
      const lines: number[] = [];
      for (let line = 0; line < n; line++) {
        let mask = 0;
        for (let cross = 0; cross < n; cross++) if (board.candidates[cellAt(line, cross)] & bit(v)) mask |= 1 << cross;
        masks.push(mask);
        if (popcount(mask) >= 2 && popcount(mask) <= k) lines.push(line);
      }
      for (const group of combinations(lines, k)) {
        const union = group.reduce((m, line) => m | masks[line], 0);
        if (popcount(union) !== k) continue;
        const eliminations: CellValue[] = [];
        for (let line = 0; line < n; line++) {
          if (group.includes(line)) continue;
          for (let cross = 0; cross < n; cross++) {
            if (union & (1 << cross) && board.candidates[cellAt(line, cross)] & bit(v)) eliminations.push({ cell: cellAt(line, cross), value: v });
          }
        }
        if (eliminations.length) {
          const cells = group.flatMap(line => Array.from({ length: n }, (_, cross) => cellAt(line, cross)).filter(cell => board.candidates[cell] & bit(v)));
          return { technique, placements: [], eliminations, unit: byRow ? 'row' : 'column', cells };
        }
      }
    }
  }
  return null;
};

/** A pivot {x, y} sees pincers {x, z} and {y, z}: whichever holds, z is in a pincer, so cells seeing both lose z. */
const xyWing: Finder = board => {
  const { peers } = board.geo;
  const pairs = board.candidates.map((mask, cell) => (popcount(mask) === 2 ? cell : -1)).filter(cell => cell >= 0);
  for (const pivot of pairs) {
    const pm = board.candidates[pivot];
    const near = peers[pivot].filter(cell => popcount(board.candidates[cell]) === 2 && popcount(board.candidates[cell] & pm) === 1);
    for (let i = 0; i < near.length; i++) {
      for (let j = i + 1; j < near.length; j++) {
        const a = board.candidates[near[i]];
        const b = board.candidates[near[j]];
        const z = a & b & ~pm;
        if (popcount(z) !== 1 || (a & pm) === (b & pm)) continue;
        const value = lowestValue(z);
        const eliminations = peers[near[i]]
          .filter(cell => cell !== pivot && cell !== near[j] && peers[near[j]].includes(cell) && board.candidates[cell] & z)
          .map(cell => ({ cell, value }));
        if (eliminations.length) return { technique: 'xy-wing', placements: [], eliminations, cells: [pivot, near[i], near[j]] };
      }
    }
  }
  return null;
};

const FINDERS: Record<Technique, Finder> = {
  'naked single': nakedSingle,
  'hidden single': hiddenSingle,
  'locked candidates': lockedCandidates,
  'naked pair': nakedSubset(2, 'naked pair'),
  'hidden pair': hiddenSubset(2, 'hidden pair'),
  'naked triple': nakedSubset(3, 'naked triple'),
  'hidden triple': hiddenSubset(3, 'hidden triple'),
  'x-wing': fish(2, 'x-wing'),
  'xy-wing': xyWing,
  swordfish: fish(3, 'swordfish'),
};

/** The finders in the one order every band table keeps, read by index in the solver's loop. */
const ORDERED_FINDERS: readonly Finder[] = TECHNIQUE_BANDS.map(([technique]) => FINDERS[technique]);
/** How many techniques at the head of a band table are singles. */
const SINGLES = 2;

interface Ranks {
  /** The band rank of each technique, by its index in the table. */
  ordered: readonly number[];
  of: ReadonlyMap<Technique, number>;
}

const RANKS = new Map<BandTable, Ranks>(
  [TECHNIQUE_BANDS, TECHNIQUE_BANDS_V1].map(table => [
    table,
    { ordered: table.map(([, band]) => bandRank(band)), of: new Map(table.map(([technique, band]) => [technique, bandRank(band)])) },
  ]),
);

function ranksOf(table: BandTable): Ranks {
  const ranks = RANKS.get(table);
  if (!ranks) throw new RangeError('a band table must be TECHNIQUE_BANDS or TECHNIQUE_BANDS_V1');
  return ranks;
}

/** The band a technique belongs to in a table. */
export const techniqueBand = (technique: Technique, table: BandTable = TECHNIQUE_BANDS): Difficulty =>
  BAND_ORDER[ranksOf(table).of.get(technique) as number];

function findStep(board: Board, ceiling: Difficulty, table: BandTable): SudokuStep | null {
  const top = bandRank(ceiling);
  const { ordered } = ranksOf(table);
  for (let i = 0; i < ORDERED_FINDERS.length; i++) {
    if (ordered[i] > top) break;
    const step = ORDERED_FINDERS[i](board);
    if (step) return step;
  }
  return null;
}

/**
 * Rates a puzzle by solving it with the techniques up to `ceiling` (all by default). A puzzle the
 * techniques cannot finish rates null: the generator never offers one.
 */
export function rateSudoku(
  shape: SudokuShape,
  values: readonly number[],
  ceiling: Difficulty = 'expert',
  table: BandTable = TECHNIQUE_BANDS,
): SudokuRating {
  const board = new Board(geometry(shape), values);
  const rankOf = ranksOf(table).of;
  let hardest: Technique | null = null;
  let hardestRank = -1;
  let steps = 0;
  while (!board.solved()) {
    if (board.broken()) return { difficulty: null, hardest, steps };
    const step = findStep(board, ceiling, table);
    if (!step) return { difficulty: null, hardest, steps };
    const rank = rankOf.get(step.technique) as number;
    if (rank > hardestRank) {
      hardestRank = rank;
      hardest = step.technique;
    }
    board.apply(step);
    steps++;
  }
  return { difficulty: hardestRank < 0 ? 'easy' : BAND_ORDER[hardestRank], hardest, steps };
}

/**
 * Places every naked single the board shows, and every hidden single when `hidden`, pass after
 * pass, until none is left.
 */
function placeSingles(board: Board, hidden: boolean): void {
  const { values, candidates } = board;
  const { units } = board.geo;
  for (let progress = true; progress; ) {
    progress = false;
    for (let cell = 0; cell < values.length; cell++) {
      const mask = candidates[cell];
      if (values[cell] === 0 && mask !== 0 && (mask & (mask - 1)) === 0) {
        board.place(cell, lowestValue(mask));
        progress = true;
      }
    }
    for (let u = 0; hidden && u < units.length; u++) {
      const unit = units[u];
      let once = 0;
      let twice = 0;
      for (let i = 0; i < unit.length; i++) {
        const mask = candidates[unit[i]];
        twice |= once & mask;
        once |= mask;
      }
      for (let single = once & ~twice; single; single &= single - 1) {
        const b = single & -single;
        for (let i = 0; i < unit.length; i++) {
          // A cell an earlier single of this pass filled has no candidates left; the next check
          // of `broken` then finds the clash.
          if (candidates[unit[i]] & b) {
            board.place(unit[i], lowestValue(b));
            progress = true;
            break;
          }
        }
      }
    }
  }
}

/**
 * The grid the techniques up to `ceiling` finish, or null when they cannot: finished exactly when
 * `rateSudoku(...).difficulty !== null`, found faster. Singles reach the same end in any order, so
 * they are placed in batches; a harder technique is still applied one step at a time, after the
 * singles run out, as `rateSudoku` applies it (#380, tablet speed).
 */
export function finishSudoku(
  shape: SudokuShape,
  values: readonly number[],
  ceiling: Difficulty = 'expert',
  table: BandTable = TECHNIQUE_BANDS,
): number[] | null {
  const board = new Board(geometry(shape), values);
  const top = bandRank(ceiling);
  const { ordered, of } = ranksOf(table);
  const hidden = (of.get(HIDDEN_SINGLE) as number) <= top;
  for (;;) {
    placeSingles(board, hidden);
    if (board.broken()) return null;
    if (board.solved()) return board.values;
    let step: SudokuStep | null = null;
    // Singles are spent, so the search starts at the first harder technique.
    for (let i = SINGLES; i < ORDERED_FINDERS.length && !step; i++) {
      if (ordered[i] > top) break;
      step = ORDERED_FINDERS[i](board);
    }
    if (!step) return null;
    board.apply(step);
  }
}

/** Whether the techniques up to `ceiling` finish the puzzle. */
export const solvesWithin = (
  shape: SudokuShape,
  values: readonly number[],
  ceiling: Difficulty,
  table: BandTable = TECHNIQUE_BANDS,
): boolean => finishSudoku(shape, values, ceiling, table) !== null;

/**
 * True when the empty `cell` of `values` must hold `value` by a naked or hidden single read
 * straight from the filled cells: its peers hold every other value, or every other empty cell of
 * one of its units sees `value`; with `hidden` false, only the first, for a band that has no hidden
 * singles (#660). The generator uses it to keep a removal without a full rating:
 * these techniques reach the same end in any order, so a grid the techniques finish stays finished
 * after one such cell is emptied (#380).
 */
export function isSingleAt(shape: SudokuShape, values: readonly number[], cell: number, value: number, hidden = true): boolean {
  const geo = geometry(shape);
  const { peers, units, unitsOf } = geo;
  const b = bit(value);
  const seen = (target: number): number => {
    let mask = 0;
    const around = peers[target];
    for (let i = 0; i < around.length; i++) if (values[around[i]]) mask |= bit(values[around[i]]);
    return mask;
  };
  const all = (1 << shape.size) - 1;
  if ((seen(cell) | b) === all && !(seen(cell) & b)) return true;
  if (!hidden) return false;
  for (const u of unitsOf[cell]) {
    let alone = true;
    for (const other of units[u]) {
      if (other === cell || values[other]) continue;
      if (!(seen(other) & b)) {
        alone = false;
        break;
      }
    }
    if (alone) return true;
  }
  return false;
}

/**
 * The next logical step from a grid in play (0 for an empty cell), for a stepped hint, or null when
 * no technique applies. Entries are taken as written; a wrong one can make the hint wrong too, so a
 * caller checks entries against the solution first.
 */
export function nextSudokuStep(shape: SudokuShape, values: readonly number[]): SudokuStep | null {
  const board = new Board(geometry(shape), values);
  if (board.solved() || board.broken()) return null;
  return findStep(board, 'expert', TECHNIQUE_BANDS);
}

/** A set of cells that holds distinct values with a known sum: a killer cage, or what the rule of 45 leaves (#660). */
export interface SumGroup {
  cells: readonly number[];
  sum: number;
}

/** The rules a killer sudoku adds to the sudoku techniques (#660). */
export const CAGE_COMBINATION = 'cage combination';
export const RULE_OF_45 = 'rule of 45';
export type CageRule = typeof CAGE_COMBINATION | typeof RULE_OF_45;

/**
 * The band of each cage rule (#660): a killer with no givens needs the digit sets of its cages from
 * the first step, so they are Easy; adding a unit's cages up to 45 to find what the cells outside
 * them hold is Medium, beside the hidden single, as killer guides teach it after the cage sets.
 */
export const CAGE_RULE_BANDS: Readonly<Record<CageRule, Difficulty>> = { [CAGE_COMBINATION]: 'easy', [RULE_OF_45]: 'medium' };

export interface KillerTechniqueRating {
  /** The band of the hardest technique or cage rule needed, or null when they cannot finish it. */
  difficulty: Difficulty | null;
  hardest: Technique | CageRule | null;
  steps: number;
}

/** The value sets of `size` distinct values from 1 to `n` that add up to `sum`, as masks (bit v-1 for v). */
function sumSets(n: number, size: number, sum: number): number[] {
  const out: number[] = [];
  for (let mask = 1; mask < 1 << n; mask++) {
    if (popcount(mask) !== size) continue;
    let total = 0;
    for (let v = 1; v <= n; v++) if (mask & bit(v)) total += v;
    if (total === sum) out.push(mask);
  }
  return out;
}

/**
 * The first group whose value sets narrow its cells: each open cell keeps only the values of a set
 * that still fits (holds the placed values, and gives every open cell a value), and a value every
 * fitting set holds that one cell alone can take is placed there.
 */
function groupStep(board: Board, groups: readonly SumGroup[], sets: readonly number[][]): { placements: CellValue[]; eliminations: CellValue[] } | null {
  const { values, candidates } = board;
  for (let g = 0; g < groups.length; g++) {
    const { cells } = groups[g];
    let placed = 0;
    let open = 0;
    for (let i = 0; i < cells.length; i++) {
      if (values[cells[i]]) placed |= bit(values[cells[i]]);
      else open |= candidates[cells[i]];
    }
    let allowed = 0;
    let required = -1;
    for (const set of sets[g]) {
      if ((set & placed) !== placed || set & ~placed & ~open) continue;
      let fits = true;
      for (let i = 0; i < cells.length && fits; i++) fits = values[cells[i]] !== 0 || (candidates[cells[i]] & set & ~placed) !== 0;
      if (!fits) continue;
      allowed |= set;
      required &= set;
    }
    const eliminations: CellValue[] = [];
    for (let i = 0; i < cells.length; i++) {
      if (values[cells[i]]) continue;
      for (const value of valuesOf(candidates[cells[i]] & ~(allowed & ~placed))) eliminations.push({ cell: cells[i], value });
    }
    if (eliminations.length) return { placements: [], eliminations };
    if (allowed === 0) continue; // a contradiction: the board's own check reports it
    for (const value of valuesOf(required & ~placed)) {
      const homes: number[] = [];
      for (let i = 0; i < cells.length; i++) if (!values[cells[i]] && candidates[cells[i]] & bit(value)) homes.push(cells[i]);
      if (homes.length === 1) return { placements: [{ cell: homes[0], value }], eliminations: [] };
      // The group holds the value in one of these cells: when they share a row, column or box,
      // the rest of that unit cannot hold it, as locked candidates read a box.
      for (const u of board.geo.unitsOf[homes[0]]) {
        if (!homes.every(cell => board.geo.unitsOf[cell].includes(u))) continue;
        for (const other of board.geo.units[u]) {
          if (!homes.includes(other) && !values[other] && candidates[other] & bit(value)) eliminations.push({ cell: other, value });
        }
      }
      if (eliminations.length) return { placements: [], eliminations };
    }
  }
  return null;
}

/**
 * Rates a killer sudoku as `rateSudoku` rates a sudoku (#660): the sudoku techniques and the cage
 * rules are tried from the easiest band, the cage combinations over `cages` and the rule of 45 over
 * `inner` (the cells each row, column and box holds outside the cages it holds whole, with their
 * sum), and the hardest one used sets the band.
 */
export function rateKillerSudoku(
  shape: SudokuShape,
  values: readonly number[],
  cages: readonly SumGroup[],
  inner: readonly SumGroup[],
  ceiling: Difficulty = 'expert',
): KillerTechniqueRating {
  const board = new Board(geometry(shape), values);
  const n = shape.size;
  // A cage holds a value once: a placed value leaves its cage mates at once, as a unit's peers.
  const mates: number[][] = Array.from({ length: values.length }, () => []);
  for (const cage of cages) for (const cell of cage.cells) mates[cell] = cage.cells.filter(other => other !== cell);
  const place = (cell: number, value: number): void => {
    board.place(cell, value);
    for (const mate of mates[cell]) board.candidates[mate] &= ~bit(value);
  };
  values.forEach((value, cell) => value && place(cell, value));
  const ruleFinder = (groups: readonly SumGroup[]) => {
    const sets = groups.map(group => sumSets(n, group.cells.length, group.sum));
    return (b: Board) => groupStep(b, groups, sets);
  };
  type Entry = { name: Technique | CageRule; rank: number; find: (b: Board) => { placements: CellValue[]; eliminations: CellValue[] } | null };
  const entries: Entry[] = [
    ...TECHNIQUE_BANDS.map(([technique, band], i): Entry => ({ name: technique, rank: bandRank(band), find: ORDERED_FINDERS[i] })),
    { name: CAGE_COMBINATION, rank: bandRank(CAGE_RULE_BANDS[CAGE_COMBINATION]), find: ruleFinder(cages) },
    { name: RULE_OF_45, rank: bandRank(CAGE_RULE_BANDS[RULE_OF_45]), find: ruleFinder(inner) },
  ];
  // A stable sort keeps each band's sudoku techniques before its cage rules.
  const ordered = entries.sort((a, b) => a.rank - b.rank).filter(entry => entry.rank <= bandRank(ceiling));
  let hardest: Technique | CageRule | null = null;
  let hardestRank = -1;
  let steps = 0;
  while (!board.solved()) {
    if (board.broken()) return { difficulty: null, hardest, steps };
    let found: Entry | null = null;
    let step: { placements: CellValue[]; eliminations: CellValue[] } | null = null;
    for (let i = 0; i < ordered.length && !step; i++) {
      step = ordered[i].find(board);
      if (step) found = ordered[i];
    }
    if (!step || !found) return { difficulty: null, hardest, steps };
    if (found.rank > hardestRank) {
      hardestRank = found.rank;
      hardest = found.name;
    }
    for (const { cell, value } of step.eliminations) board.candidates[cell] &= ~bit(value);
    for (const { cell, value } of step.placements) place(cell, value);
    steps++;
  }
  return { difficulty: hardestRank < 0 ? 'easy' : BAND_ORDER[hardestRank], hardest, steps };
}
