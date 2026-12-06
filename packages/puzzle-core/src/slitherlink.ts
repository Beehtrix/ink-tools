/**
 * Slitherlink (#391): one loop drawn along the dots of a square grid; a number in a cell says how
 * many of its four sides the loop takes. The method is Loopy's (Simon Tatham's Portable Puzzle
 * Collection, MIT): grow a random region of cells with no holes, take its border as the loop, give
 * every cell its count, then remove counts while a solver still finishes the grid alone. The code
 * is our own.
 *
 * Edges are numbered horizontal first: `h:c,r`, the top side of cell c, r (r runs to `height` for
 * the bottom border), at r * width + c; then `v:c,r`, the left side (c runs to `width`), after
 * them at r * (width + 1) + c. The keys are the ones `inkedEdges` reads from the ink.
 *
 * The bands are Loopy's deduction levels (#733): `easy` needs only the rules of one cell, one dot
 * and the loop; `medium` adds pair facts (of a horizontal and a vertical edge meeting at a dot, at
 * least one or at most one is in the loop); `hard` adds edges linked as equal or opposite across
 * the grid. No band needs a trial. A puzzle the solver finishes has one solution: every step it
 * takes is forced. Such a code carries `V2` after its size (`SL-7X7V2-M-…`).
 *
 * A code with no mark names a puzzle of the bands before #733, counted in trials (set an edge,
 * follow the rules, and take the other value when that breaks one): `medium` 1 to 3, `hard` more.
 * It keeps its puzzle (#561), from `generateSlitherlinkBeforeLevels` and `slitherlink-bank-v1.ts`.
 *
 * A new page of a slow size and band comes from `slitherlink-bank.ts` (#552): a 10 x 10 hard took
 * up to 23 s on the tablet.
 */
import { parsePuzzleCode, type Difficulty, type PuzzleId } from './code';
import { childSeed, createRandom, type Random } from './random';
import { bankPair, findInBank, pickFromBank, type SeedBank, type SeedBankEntry } from './seed-bank';
import { SLITHERLINK_BANK } from './slitherlink-bank';
import { SLITHERLINK_BANK_V1 } from './slitherlink-bank-v1';

export interface SlitherlinkSize {
  width: number;
  height: number;
}

export interface Slitherlink {
  id: PuzzleId;
  width: number;
  height: number;
  /** Each cell's count, row by row, or null where no number is shown. */
  clues: (number | null)[];
  /** For each edge, in the order of `slitherlinkEdgeKeys`, true when the loop takes it. */
  solution: boolean[];
  /** How many trials the solver needed: 0 for easy. */
  trials: number;
}

export const SLITHERLINK_BANDS: readonly Difficulty[] = ['easy', 'medium', 'hard'];
/** shortcut: sides past 10 take seconds on the tablet's engine; raise it after a measured device round. */
export const SLITHERLINK_LIMITS = { minSide: 4, maxSide: 10 } as const;
/** The square sides the Puzzles view offers: each one's every band is found for every seed the tests try. */
export const SLITHERLINK_SIDES: readonly number[] = [5, 7, 10];
/** [inference] a medium puzzle needs 1 to this many trials, a hard one more; tuned so every band is found. */
export const MEDIUM_MAX_TRIALS = 3;
/** The region that draws the loop covers this share of the cells, in percent: a base and a seeded spread. */
const REGION_PERCENT = { base: 45, spread: 20 } as const;
const ATTEMPTS = 60;

const UNKNOWN = -1;
const OFF = 0;
const ON = 1;
const CELL_SIDES = 4;
const NONE = -1;

/** The fixed shape of one grid size: which edges each cell and each dot touches. */
interface Board {
  width: number;
  height: number;
  edges: number;
  /** Four edges per cell: top, bottom, left, right. */
  cellEdges: Int32Array;
  /** Four edge slots per dot, NONE where the border has none. */
  dotEdges: Int32Array;
  /** Two dots per edge. */
  edgeDots: Int32Array;
  /** Two cells per edge, NONE outside the grid. */
  edgeCells: Int32Array;
}

const boards = new Map<string, Board>();

function boardOf(width: number, height: number): Board {
  const key = `${width}x${height}`;
  const known = boards.get(key);
  if (known) return known;
  const horizontal = (height + 1) * width;
  const edges = horizontal + height * (width + 1);
  const h = (c: number, r: number): number => r * width + c;
  const v = (c: number, r: number): number => horizontal + r * (width + 1) + c;
  const dot = (x: number, y: number): number => y * (width + 1) + x;
  const cellEdges = new Int32Array(width * height * CELL_SIDES);
  const edgeCells = new Int32Array(edges * 2).fill(NONE);
  const edgeDots = new Int32Array(edges * 2);
  const dotEdges = new Int32Array((width + 1) * (height + 1) * CELL_SIDES).fill(NONE);
  const addCell = (edge: number, cell: number): void => {
    edgeCells[edge * 2 + (edgeCells[edge * 2] === NONE ? 0 : 1)] = cell;
  };
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      const cell = r * width + c;
      const sides = [h(c, r), h(c, r + 1), v(c, r), v(c + 1, r)];
      sides.forEach((edge, i) => {
        cellEdges[cell * CELL_SIDES + i] = edge;
        addCell(edge, cell);
      });
    }
  }
  const link = (edge: number, a: number, b: number): void => {
    edgeDots[edge * 2] = a;
    edgeDots[edge * 2 + 1] = b;
    for (const d of [a, b]) {
      let slot = d * CELL_SIDES;
      while (dotEdges[slot] !== NONE) slot++;
      dotEdges[slot] = edge;
    }
  };
  for (let r = 0; r <= height; r++) for (let c = 0; c < width; c++) link(h(c, r), dot(c, r), dot(c + 1, r));
  for (let r = 0; r < height; r++) for (let c = 0; c <= width; c++) link(v(c, r), dot(c, r), dot(c, r + 1));
  const board = { width, height, edges, cellEdges, dotEdges, edgeDots, edgeCells };
  boards.set(key, board);
  return board;
}

/** The ink keys of every edge of a grid, in the order of a puzzle's `solution`. */
export function slitherlinkEdgeKeys(width: number, height: number): string[] {
  const keys: string[] = [];
  for (let r = 0; r <= height; r++) for (let c = 0; c < width; c++) keys.push(`h:${c},${r}`);
  for (let r = 0; r < height; r++) for (let c = 0; c <= width; c++) keys.push(`v:${c},${r}`);
  return keys;
}

/** The ink keys of the loop's edges. */
export function slitherlinkLoop(puzzle: Slitherlink): string[] {
  const keys = slitherlinkEdgeKeys(puzzle.width, puzzle.height);
  return keys.filter((_, i) => puzzle.solution[i]);
}

// ---------------------------------------------------------------------------------------------
// The rules

/** Union-find over the dots, for the loop rule. */
function findRoot(parent: Int32Array, x: number): number {
  let root = x;
  while (parent[root] !== root) root = parent[root];
  while (parent[x] !== root) {
    const next = parent[x];
    parent[x] = root;
    x = next;
  }
  return root;
}

/** Sets one edge and queues the cells and dots it touches; false on a clash with a set value. */
function setEdge(board: Board, state: Int8Array, edge: number, value: number, queue: number[]): boolean {
  if (state[edge] === value) return true;
  if (state[edge] !== UNKNOWN) return false;
  state[edge] = value;
  const dots = (board.width + 1) * (board.height + 1);
  for (let k = 0; k < 2; k++) {
    queue.push(board.edgeDots[edge * 2 + k]);
    const cell = board.edgeCells[edge * 2 + k];
    if (cell !== NONE) queue.push(dots + cell);
  }
  return true;
}

/** The rules of one cell and one dot, until nothing changes; false on a contradiction. */
function localRules(board: Board, clues: readonly (number | null)[], state: Int8Array, queue: number[]): boolean {
  const dots = (board.width + 1) * (board.height + 1);
  while (queue.length > 0) {
    const item = queue.pop() as number;
    const isDot = item < dots;
    const base = (isDot ? item : item - dots) * CELL_SIDES;
    const list = isDot ? board.dotEdges : board.cellEdges;
    const need = isDot ? null : clues[item - dots];
    if (!isDot && need === null) continue;
    let on = 0;
    let unknown = 0;
    for (let k = 0; k < CELL_SIDES; k++) {
      const edge = list[base + k];
      if (edge === NONE) continue;
      if (state[edge] === ON) on++;
      else if (state[edge] === UNKNOWN) unknown++;
    }
    let fill = NONE;
    if (isDot) {
      // A dot has 0 or 2 loop edges.
      if (on > 2 || (on === 1 && unknown === 0)) return false;
      if (on === 2 && unknown > 0) fill = OFF;
      else if (on === 1 && unknown === 1) fill = ON;
      else if (on === 0 && unknown === 1) fill = OFF;
    } else {
      const count = need as number;
      if (on > count || on + unknown < count) return false;
      if (unknown > 0 && on === count) fill = OFF;
      else if (unknown > 0 && on + unknown === count) fill = ON;
    }
    if (fill === NONE) continue;
    for (let k = 0; k < CELL_SIDES; k++) {
      const edge = list[base + k];
      if (edge !== NONE && state[edge] === UNKNOWN && !setEdge(board, state, edge, fill, queue)) return false;
    }
  }
  return true;
}

/** True when every count is met with the edges set on, all unknown edges taken as off, plus `extra`. */
function cluesMet(board: Board, clues: readonly (number | null)[], state: Int8Array, extra: number): boolean {
  for (let cell = 0; cell < clues.length; cell++) {
    const need = clues[cell];
    if (need === null) continue;
    let on = 0;
    for (let k = 0; k < CELL_SIDES; k++) {
      const edge = board.cellEdges[cell * CELL_SIDES + k];
      if (state[edge] === ON || edge === extra) on++;
    }
    if (on !== need) return false;
  }
  return true;
}

/**
 * The loop rule: one loop only. An edge that would close a chain is off unless that closes the
 * whole loop and meets every count; a closed loop that is not the whole loop is a contradiction, and
 * the whole loop closed turns every other edge off. Returns false on a contradiction, and queues
 * what it sets.
 */
function loopRule(board: Board, clues: readonly (number | null)[], state: Int8Array, queue: number[]): boolean {
  const dots = (board.width + 1) * (board.height + 1);
  const parent = new Int32Array(dots);
  for (let i = 0; i < dots; i++) parent[i] = i;
  const size = new Int32Array(dots);
  let total = 0;
  for (let edge = 0; edge < board.edges; edge++) {
    if (state[edge] !== ON) continue;
    total++;
    const a = findRoot(parent, board.edgeDots[edge * 2]);
    const b = findRoot(parent, board.edgeDots[edge * 2 + 1]);
    if (a !== b) {
      parent[a] = b;
      size[b] += size[a] + 1;
    } else size[b]++;
  }
  if (total === 0) return true;
  // A part with no open end is closed: each dot of a chain has two loop edges but its two ends.
  const open = new Uint8Array(dots);
  for (let d = 0; d < dots; d++) {
    let on = 0;
    for (let k = 0; k < CELL_SIDES; k++) {
      const edge = board.dotEdges[d * CELL_SIDES + k];
      if (edge !== NONE && state[edge] === ON) on++;
    }
    if (on === 1) open[findRoot(parent, d)] = 1;
  }
  for (let d = 0; d < dots; d++) {
    if (findRoot(parent, d) !== d || size[d] === 0 || open[d]) continue;
    if (size[d] !== total) return false;
    for (let edge = 0; edge < board.edges; edge++) {
      if (state[edge] === UNKNOWN && !setEdge(board, state, edge, OFF, queue)) return false;
    }
    return true;
  }
  for (let edge = 0; edge < board.edges; edge++) {
    if (state[edge] !== UNKNOWN) continue;
    const a = findRoot(parent, board.edgeDots[edge * 2]);
    if (a !== findRoot(parent, board.edgeDots[edge * 2 + 1])) continue;
    if (size[a] === total && cluesMet(board, clues, state, edge)) continue;
    if (!setEdge(board, state, edge, OFF, queue)) return false;
  }
  return true;
}

/** Every rule until nothing changes; false on a contradiction. */
function propagate(board: Board, clues: readonly (number | null)[], state: Int8Array, queue: number[]): boolean {
  for (;;) {
    if (!localRules(board, clues, state, queue)) return false;
    if (!loopRule(board, clues, state, queue)) return false;
    if (queue.length === 0) return true;
  }
}

/** Every item the local rules read, so a fresh state is checked in full. */
function everything(board: Board): number[] {
  const dots = (board.width + 1) * (board.height + 1);
  return Array.from({ length: dots + board.width * board.height }, (_, i) => i);
}

/** A finished grid: every edge set, every count met, and the loop edges one closed loop. */
function isSolution(board: Board, clues: readonly (number | null)[], state: Int8Array): boolean {
  if (state.some(value => value === UNKNOWN)) return false;
  if (!cluesMet(board, clues, state, NONE)) return false;
  const dots = (board.width + 1) * (board.height + 1);
  const parent = new Int32Array(dots);
  for (let i = 0; i < dots; i++) parent[i] = i;
  let total = 0;
  for (let d = 0; d < dots; d++) {
    let on = 0;
    for (let k = 0; k < CELL_SIDES; k++) {
      const edge = board.dotEdges[d * CELL_SIDES + k];
      if (edge !== NONE && state[edge] === ON) on++;
    }
    if (on !== 0 && on !== 2) return false;
  }
  for (let edge = 0; edge < board.edges; edge++) {
    if (state[edge] !== ON) continue;
    total++;
    parent[findRoot(parent, board.edgeDots[edge * 2])] = findRoot(parent, board.edgeDots[edge * 2 + 1]);
  }
  if (total === 0) return false;
  const roots = new Set<number>();
  for (let edge = 0; edge < board.edges; edge++) if (state[edge] === ON) roots.add(findRoot(parent, board.edgeDots[edge * 2]));
  return roots.size === 1;
}

function checkClues(width: number, height: number, clues: readonly (number | null)[]): void {
  for (const side of [width, height]) {
    if (!Number.isInteger(side) || side < SLITHERLINK_LIMITS.minSide || side > SLITHERLINK_LIMITS.maxSide) {
      throw new RangeError(`a slitherlink side is ${SLITHERLINK_LIMITS.minSide} to ${SLITHERLINK_LIMITS.maxSide} cells, not ${side}`);
    }
  }
  if (clues.length !== width * height) throw new RangeError(`a ${width} x ${height} slitherlink has ${width * height} cells, not ${clues.length}`);
  for (const clue of clues) {
    if (clue !== null && !(Number.isInteger(clue) && clue >= 0 && clue <= CELL_SIDES - 1)) throw new RangeError(`a count is 0 to 3, not ${clue}`);
  }
}

/**
 * How many solutions the counts allow, up to `limit`: a search over the edges, each branch first
 * followed by the rules. Independent of the rating, so a test can prove the rating's one solution.
 */
export function countSlitherlinkSolutions(width: number, height: number, clues: readonly (number | null)[], limit = 2): number {
  checkClues(width, height, clues);
  const board = boardOf(width, height);
  const search = (state: Int8Array, queue: number[], room: number): number => {
    if (!propagate(board, clues, state, queue)) return 0;
    let branch = NONE;
    for (let edge = 0; edge < board.edges && branch === NONE; edge++) if (state[edge] === UNKNOWN) branch = edge;
    if (branch === NONE) return isSolution(board, clues, state) ? 1 : 0;
    let found = 0;
    for (const value of [ON, OFF]) {
      if (found >= room) break;
      const next = state.slice();
      const nextQueue: number[] = [];
      setEdge(board, next, branch, value, nextQueue);
      found += search(next, nextQueue, room - found);
    }
    return found;
  };
  return search(new Int8Array(board.edges).fill(UNKNOWN), everything(board), limit);
}

/**
 * The solver that rates: the rules, then, while edges stay unknown and `maxTrials` allows, a trial
 * on each unknown edge in turn. Returns the solved edges and the trials used, or null when it stops
 * short or the counts contradict.
 */
function rate(board: Board, clues: readonly (number | null)[], maxTrials: number): { state: Int8Array; trials: number } | null {
  const state = new Int8Array(board.edges).fill(UNKNOWN);
  if (!propagate(board, clues, state, everything(board))) return null;
  let trials = 0;
  let progress = true;
  while (progress && state.includes(UNKNOWN)) {
    progress = false;
    // One sweep over the edges, going on after each forced one instead of starting again.
    for (let edge = 0; edge < board.edges; edge++) {
      if (state[edge] !== UNKNOWN) continue;
      for (const value of [ON, OFF]) {
        const trial = state.slice();
        const queue: number[] = [];
        setEdge(board, trial, edge, value, queue);
        if (propagate(board, clues, trial, queue)) continue;
        if (trials === maxTrials) return null;
        trials++;
        const forced: number[] = [];
        setEdge(board, state, edge, value === ON ? OFF : ON, forced);
        if (!propagate(board, clues, state, forced)) return null;
        progress = true;
        break;
      }
    }
  }
  return isSolution(board, clues, state) ? { state, trials } : null;
}

/** The trials the rating solver needs for these counts, or null when it cannot finish them. */
export function rateSlitherlink(width: number, height: number, clues: readonly (number | null)[]): number | null {
  checkClues(width, height, clues);
  return rate(boardOf(width, height), clues, Number.MAX_SAFE_INTEGER)?.trials ?? null;
}

// ---------------------------------------------------------------------------------------------
// Deduction levels (#733), after Loopy's Easy, Normal and Tricky

/** Each band's deduction level: 0 the rules of one cell, one dot and the loop; 1 adds pair facts; 2 adds linked edges. */
export const SLITHERLINK_LEVELS: Readonly<Record<string, number>> = { easy: 0, medium: 1, hard: 2 };
const BAND_OF_LEVEL: readonly Difficulty[] = ['easy', 'medium', 'hard'];
const HARDEST_LEVEL = 2;

/** A pair fact: at least one of the two edges is in the loop. */
const AT_LEAST_ONE = 1;
/** A pair fact: at most one of the two edges is in the loop. */
const AT_MOST_ONE = 2;

/** A pair's seen sums, one bit each: none of the two in the loop, or both. */
const SUM_NONE = 1 << 0;
const SUM_BOTH = 1 << 2;
/** A pair's seen kinds, one bit each: the two edges equal, or different. */
const SEEN_EQUAL = 1;
const SEEN_DIFFERENT = 2;

/** One small rule over a few edges: a cell's count, or a dot's 0 or 2 (`need` null). */
interface Constraint {
  edges: number[];
  need: number | null;
  /** The pairs of its edges, as indexes into `edges`, and whether each is a corner (a horizontal and a vertical edge). */
  pairs: { a: number; b: number; corner: boolean }[];
}

function constraintsOf(board: Board, clues: readonly (number | null)[]): Constraint[] {
  const horizontal = (board.height + 1) * board.width;
  const make = (edges: number[], need: number | null): Constraint => {
    const pairs: Constraint['pairs'] = [];
    for (let a = 0; a < edges.length; a++) {
      for (let b = a + 1; b < edges.length; b++) pairs.push({ a, b, corner: edges[a] < horizontal !== edges[b] < horizontal });
    }
    return { edges, need, pairs };
  };
  const out: Constraint[] = [];
  clues.forEach((need, cell) => {
    if (need !== null) out.push(make(Array.from(board.cellEdges.subarray(cell * CELL_SIDES, cell * CELL_SIDES + CELL_SIDES)), need));
  });
  for (let d = 0; d < (board.width + 1) * (board.height + 1); d++) {
    out.push(make(Array.from(board.dotEdges.subarray(d * CELL_SIDES, d * CELL_SIDES + CELL_SIDES)).filter(edge => edge !== NONE), null));
  }
  return out;
}

/** Edges linked as equal or opposite: a union-find whose `parity` is each edge's difference from its parent. */
class Links {
  readonly parent: Int32Array;
  readonly parity: Uint8Array;
  constructor(edges: number) {
    this.parent = Int32Array.from({ length: edges }, (_, i) => i);
    this.parity = new Uint8Array(edges);
  }
  /** The edge's root and its difference from it; each edge on the way then points at the root. */
  find(edge: number): [number, number] {
    const path: number[] = [];
    let root = edge;
    while (this.parent[root] !== root) {
      path.push(root);
      root = this.parent[root];
    }
    let difference = 0;
    for (let i = path.length - 1; i >= 0; i--) {
      difference ^= this.parity[path[i]];
      this.parent[path[i]] = root;
      this.parity[path[i]] = difference;
    }
    return [root, path.length > 0 ? this.parity[edge] : 0];
  }
  /** Links two edges with this difference: true when it is new. */
  link(a: number, b: number, difference: number): boolean {
    const [ra, pa] = this.find(a);
    const [rb, pb] = this.find(b);
    if (ra === rb) return false;
    this.parent[ra] = rb;
    this.parity[ra] = pa ^ pb ^ difference;
    return true;
  }
}

/**
 * Applies the level's deductions to one constraint: its assignments are enumerated, filtered by its
 * rule, the pair facts and the links. An edge they all agree on is set, a pair kept within a bound
 * gets that fact, and at level 2 two edges kept equal or opposite are linked. Returns null on a
 * contradiction, else whether anything was learnt.
 */
function examine(
  board: Board,
  state: Int8Array,
  c: Constraint,
  facts: Uint8Array,
  links: Links | null,
  queue: number[],
): boolean | null {
  const n = c.edges.length;
  const unknown: number[] = [];
  for (let i = 0; i < n; i++) if (state[c.edges[i]] === UNKNOWN) unknown.push(i);
  if (unknown.length === 0) return false;
  const values = new Int8Array(n);
  const roots = new Int32Array(n);
  const parities = new Uint8Array(n);
  if (links) {
    for (let i = 0; i < n; i++) [roots[i], parities[i]] = links.find(c.edges[i]);
  }
  const key = (a: number, b: number): number => Math.min(c.edges[a], c.edges[b]) * board.edges + Math.max(c.edges[a], c.edges[b]);
  let agreeOn = (1 << n) - 1;
  let agreeOff = (1 << n) - 1;
  // Per pair: seen sums 0, 1, 2 and seen equal, different.
  const sums = new Uint8Array(c.pairs.length);
  const kinds = new Uint8Array(c.pairs.length);
  let valid = 0;
  for (let mask = 0; mask < 1 << unknown.length; mask++) {
    let on = 0;
    for (let i = 0; i < n; i++) values[i] = state[c.edges[i]];
    unknown.forEach((i, bit) => {
      values[i] = (mask >> bit) & 1;
    });
    for (let i = 0; i < n; i++) on += values[i];
    if (c.need === null ? on !== 0 && on !== 2 : on !== c.need) continue;
    let ok = true;
    for (const pair of c.pairs) {
      const sum = values[pair.a] + values[pair.b];
      const fact = pair.corner ? facts[key(pair.a, pair.b)] : 0;
      if ((fact & AT_LEAST_ONE && sum < 1) || (fact & AT_MOST_ONE && sum > 1)) ok = false;
      if (links && roots[pair.a] === roots[pair.b] && (values[pair.a] ^ values[pair.b]) !== (parities[pair.a] ^ parities[pair.b])) ok = false;
      if (!ok) break;
    }
    if (!ok) continue;
    valid++;
    let onBits = 0;
    for (let i = 0; i < n; i++) if (values[i] === ON) onBits |= 1 << i;
    agreeOn &= onBits;
    agreeOff &= ~onBits;
    c.pairs.forEach((pair, p) => {
      sums[p] |= 1 << (values[pair.a] + values[pair.b]);
      kinds[p] |= values[pair.a] === values[pair.b] ? SEEN_EQUAL : SEEN_DIFFERENT;
    });
  }
  if (valid === 0) return null;
  let learnt = false;
  for (const i of unknown) {
    const value = agreeOn & (1 << i) ? ON : agreeOff & (1 << i) ? OFF : UNKNOWN;
    if (value === UNKNOWN) continue;
    if (!setEdge(board, state, c.edges[i], value, queue)) return null;
    learnt = true;
  }
  c.pairs.forEach((pair, p) => {
    if (state[c.edges[pair.a]] !== UNKNOWN || state[c.edges[pair.b]] !== UNKNOWN) return;
    if (pair.corner) {
      const k = key(pair.a, pair.b);
      const fact = (sums[p] & SUM_NONE ? 0 : AT_LEAST_ONE) | (sums[p] & SUM_BOTH ? 0 : AT_MOST_ONE);
      if ((facts[k] | fact) !== facts[k]) {
        facts[k] |= fact;
        learnt = true;
      }
    }
    if (links && kinds[p] !== (SEEN_EQUAL | SEEN_DIFFERENT) && links.link(c.edges[pair.a], c.edges[pair.b], kinds[p] === SEEN_EQUAL ? 0 : 1)) learnt = true;
  });
  return learnt;
}

/** Sets each unknown edge linked to a set one; null on two set edges whose link they break. */
function followLinks(board: Board, state: Int8Array, links: Links, queue: number[]): boolean | null {
  const known = new Int8Array(board.edges).fill(UNKNOWN);
  for (let edge = 0; edge < board.edges; edge++) {
    if (state[edge] === UNKNOWN) continue;
    const [root, parity] = links.find(edge);
    const value = state[edge] ^ parity;
    if (known[root] !== UNKNOWN && known[root] !== value) return null;
    known[root] = value;
  }
  let learnt = false;
  for (let edge = 0; edge < board.edges; edge++) {
    if (state[edge] !== UNKNOWN) continue;
    const [root, parity] = links.find(edge);
    if (known[root] === UNKNOWN) continue;
    if (!setEdge(board, state, edge, known[root] ^ parity, queue)) return null;
    learnt = true;
  }
  return learnt;
}

/** The solved edges when the deductions up to `level` finish the counts, else null. */
function solveAtLevel(board: Board, clues: readonly (number | null)[], level: number): Int8Array | null {
  const state = new Int8Array(board.edges).fill(UNKNOWN);
  if (!propagate(board, clues, state, everything(board))) return null;
  if (level > 0) {
    const constraints = constraintsOf(board, clues);
    const facts = new Uint8Array(board.edges * board.edges);
    const links = level >= HARDEST_LEVEL ? new Links(board.edges) : null;
    let learnt = true;
    while (learnt && state.includes(UNKNOWN)) {
      learnt = false;
      const queue: number[] = [];
      for (const c of constraints) {
        const found = examine(board, state, c, facts, links, queue);
        if (found === null) return null;
        learnt ||= found;
      }
      if (links) {
        const found = followLinks(board, state, links, queue);
        if (found === null) return null;
        learnt ||= found;
      }
      if (!propagate(board, clues, state, queue)) return null;
    }
  }
  return isSolution(board, clues, state) ? state : null;
}

/**
 * The deduction level these counts need (#733): 0, 1 or 2, the lowest that finishes them, or null
 * when even level 2 stops short and the grid needs a trial.
 */
export function slitherlinkLevel(width: number, height: number, clues: readonly (number | null)[]): number | null {
  checkClues(width, height, clues);
  const board = boardOf(width, height);
  for (let level = 0; level <= HARDEST_LEVEL; level++) if (solveAtLevel(board, clues, level)) return level;
  return null;
}

// ---------------------------------------------------------------------------------------------
// Generation

/** Two cells across one dot inside and the other two outside: the loop would touch itself there. */
function pinches(inside: Uint8Array, width: number, height: number, cell: number): boolean {
  const at = (c: number, r: number): number => (c < 0 || r < 0 || c >= width || r >= height ? 0 : inside[r * width + c]);
  const c0 = cell % width;
  const r0 = Math.floor(cell / width);
  for (const [dc, dr] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) {
    const a = at(c0 + dc, r0 + dr);
    const b = at(c0 + dc + 1, r0 + dr);
    const c = at(c0 + dc, r0 + dr + 1);
    const d = at(c0 + dc + 1, r0 + dr + 1);
    if (a === d && b === c && a !== b) return true;
  }
  return false;
}

/** Every outside cell still reaches the grid's border through outside cells, so the region has no hole. */
function outsideConnected(inside: Uint8Array, width: number, height: number): boolean {
  const seen = new Uint8Array(width * height);
  const stack: number[] = [];
  let outside = 0;
  for (let cell = 0; cell < width * height; cell++) {
    if (inside[cell]) continue;
    outside++;
    const c = cell % width;
    const r = Math.floor(cell / width);
    if (c === 0 || r === 0 || c === width - 1 || r === height - 1) {
      seen[cell] = 1;
      stack.push(cell);
    }
  }
  let reached = stack.length;
  while (stack.length > 0) {
    const cell = stack.pop() as number;
    const c = cell % width;
    const r = Math.floor(cell / width);
    const next = [c > 0 ? cell - 1 : NONE, c < width - 1 ? cell + 1 : NONE, r > 0 ? cell - width : NONE, r < height - 1 ? cell + width : NONE];
    for (const n of next) {
      if (n === NONE || inside[n] || seen[n]) continue;
      seen[n] = 1;
      reached++;
      stack.push(n);
    }
  }
  return reached === outside;
}

/** A region of cells, joined and with no hole, whose border is one simple loop. */
function growRegion(random: Random, width: number, height: number): Uint8Array {
  const cells = width * height;
  const inside = new Uint8Array(cells);
  inside[random.int(cells)] = 1;
  const target = Math.floor((cells * (REGION_PERCENT.base + random.int(REGION_PERCENT.spread + 1))) / 100);
  for (let count = 1; count < target; count++) {
    const frontier: number[] = [];
    for (let cell = 0; cell < cells; cell++) {
      if (inside[cell]) continue;
      const c = cell % width;
      const r = Math.floor(cell / width);
      if ((c > 0 && inside[cell - 1]) || (c < width - 1 && inside[cell + 1]) || (r > 0 && inside[cell - width]) || (r < height - 1 && inside[cell + width])) {
        frontier.push(cell);
      }
    }
    random.shuffle(frontier);
    let added = false;
    for (const cell of frontier) {
      inside[cell] = 1;
      if (!pinches(inside, width, height, cell) && outsideConnected(inside, width, height)) {
        added = true;
        break;
      }
      inside[cell] = 0;
    }
    if (!added) break;
  }
  return inside;
}

/** Each cell's count: its sides between the region and the rest, the outside of the grid outside. */
function countsOf(inside: Uint8Array, width: number, height: number): number[] {
  const at = (c: number, r: number): number => (c < 0 || r < 0 || c >= width || r >= height ? 0 : inside[r * width + c]);
  const counts: number[] = [];
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      const own = at(c, r);
      counts.push([at(c, r - 1), at(c, r + 1), at(c - 1, r), at(c + 1, r)].filter(n => n !== own).length);
    }
  }
  return counts;
}

/** The trials a band's removal may reach, before #733. */
const BAND_TRIALS: Record<string, number> = { easy: 0, medium: MEDIUM_MAX_TRIALS, hard: Number.MAX_SAFE_INTEGER };

/** The mark a code of a puzzle banded by deduction level carries after its size (#733). */
const LEVELS_MARK = 'V2';

/** Throws on a side outside 4 to 10 or a band not offered. */
function checkRequest(width: number, height: number, difficulty: Difficulty): void {
  checkClues(width, height, new Array<null>(width * height).fill(null));
  if (!SLITHERLINK_BANDS.includes(difficulty)) {
    throw new RangeError(`a slitherlink offers ${SLITHERLINK_BANDS.join(', ')}, not ${difficulty}`);
  }
}

/**
 * A slitherlink of the given size and band from the seed, banded by deduction level (#733): clues
 * are removed while the band's level still finishes the grid, and a grid is kept only at its band's
 * level, so none needs a trial. Throws on a side outside 4 to 10, a band not offered, or when the
 * attempts run out.
 */
export function generateSlitherlink(seed: string, size: SlitherlinkSize, difficulty: Difficulty): Slitherlink {
  const { width, height } = size;
  checkRequest(width, height, difficulty);
  const board = boardOf(width, height);
  const cap = SLITHERLINK_LEVELS[difficulty];
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const random = createRandom(childSeed(seed, attempt));
    const inside = growRegion(random, width, height);
    const clues: (number | null)[] = countsOf(inside, width, height);
    let state = solveAtLevel(board, clues, cap);
    if (!state) continue;
    for (const cell of random.shuffle(Array.from({ length: clues.length }, (_, i) => i))) {
      const kept = clues[cell];
      clues[cell] = null;
      const next = solveAtLevel(board, clues, cap);
      if (next) state = next;
      else clues[cell] = kept;
    }
    // The band is the lowest level that finishes the grid; a lower one is another band's grid.
    if (cap > 0 && solveAtLevel(board, clues, cap - 1)) continue;
    return {
      id: { game: 'slitherlink', size: `${width}X${height}${LEVELS_MARK}`, difficulty, seed },
      width,
      height,
      clues,
      solution: Array.from(state, value => value === ON),
      trials: 0,
    };
  }
  throw new Error(`no ${difficulty} ${width} x ${height} slitherlink from seed «${seed}» in ${ATTEMPTS} attempts`);
}

/**
 * The slitherlink a code with no mark named before #733, banded by its trials (#561). Throws on a
 * side outside 4 to 10, a band not offered, or when the attempts run out.
 */
export function generateSlitherlinkBeforeLevels(seed: string, size: SlitherlinkSize, difficulty: Difficulty): Slitherlink {
  const { width, height } = size;
  checkRequest(width, height, difficulty);
  const board = boardOf(width, height);
  const cap = BAND_TRIALS[difficulty];
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const random = createRandom(childSeed(seed, attempt));
    const inside = growRegion(random, width, height);
    const clues: (number | null)[] = countsOf(inside, width, height);
    let result = rate(board, clues, cap);
    if (!result) continue;
    for (const cell of random.shuffle(Array.from({ length: clues.length }, (_, i) => i))) {
      const kept = clues[cell];
      clues[cell] = null;
      const next = rate(board, clues, cap);
      if (next) result = next;
      else clues[cell] = kept;
    }
    const band = result.trials === 0 ? 'easy' : result.trials <= MEDIUM_MAX_TRIALS ? 'medium' : 'hard';
    if (band !== difficulty) continue;
    return {
      id: { game: 'slitherlink', size: `${width}X${height}`, difficulty, seed },
      width,
      height,
      clues,
      solution: Array.from(result.state, value => value === ON),
      trials: result.trials,
    };
  }
  throw new Error(`no ${difficulty} ${width} x ${height} slitherlink from seed «${seed}» in ${ATTEMPTS} attempts`);
}

/** A seed bank entry's no-number mark among the clues. */
const NO_CLUE = '.';

/**
 * A seed bank entry's text (#552): the clues row by row, `.` for none, then each edge of the loop
 * as 1 or 0 in `slitherlinkEdgeKeys` order, then the trials, joined by «/».
 */
export function encodeSlitherlink(puzzle: Pick<Slitherlink, 'clues' | 'solution' | 'trials'>): string {
  const clues = puzzle.clues.map(clue => (clue === null ? NO_CLUE : String(clue))).join('');
  return [clues, puzzle.solution.map(on => (on ? '1' : '0')).join(''), String(puzzle.trials)].join('/');
}

/** One way a seed made a slitherlink: its size token's mark, its bank and its generator. */
interface Generation {
  mark: string;
  bank: SeedBank;
  generate: (seed: string, size: SlitherlinkSize, difficulty: Difficulty) => Slitherlink;
}

const CURRENT: Generation = { mark: LEVELS_MARK, bank: SLITHERLINK_BANK, generate: generateSlitherlink };
const BEFORE_LEVELS: Generation = { mark: '', bank: SLITHERLINK_BANK_V1, generate: generateSlitherlinkBeforeLevels };

function slitherlinkOfEntry(generation: Generation, entry: SeedBankEntry, width: number, height: number, difficulty: Difficulty): Slitherlink {
  const [clueText, edgeText, trialText] = entry.text.split('/');
  const edges = slitherlinkEdgeKeys(width, height).length;
  if (clueText?.length !== width * height || edgeText?.length !== edges) throw new RangeError(`a ${width} x ${height} slitherlink entry has ${width * height} clues and ${edges} edges`);
  return {
    id: { game: 'slitherlink', size: `${width}X${height}${generation.mark}`, difficulty, seed: entry.seed },
    width,
    height,
    clues: [...clueText].map(ch => (ch === NO_CLUE ? null : Number(ch))),
    solution: [...edgeText].map(ch => ch === '1'),
    trials: Number(trialText),
  };
}

/**
 * The slitherlink a new page shows: at a size and band in the bank, the entry the seed picks,
 * ready at once and named by its own seed (#552); elsewhere `generateSlitherlink`'s, made live.
 */
export function newSlitherlink(seed: string, size: SlitherlinkSize, difficulty: Difficulty): Slitherlink {
  const { width, height } = size;
  const entry = pickFromBank(CURRENT.bank, bankPair(`${width}x${height}`, difficulty), seed);
  return entry ? slitherlinkOfEntry(CURRENT, entry, width, height, difficulty) : generateSlitherlink(seed, size, difficulty);
}

/**
 * The slitherlink a puzzle code names (`SL-7X7V2-M-7K2Q9X`, or `SL-7X7-M-…` before #733), the same
 * one every time (#391), banked or not.
 */
export function slitherlinkFromCode(code: string): Slitherlink {
  const id = parsePuzzleCode(code);
  const sides = id.size.match(/^(\d+)X(\d+)(V2)?$/);
  if (id.game !== 'slitherlink' || !sides) throw new RangeError(`«${code}» is not a slitherlink code`);
  const generation = sides[3] ? CURRENT : BEFORE_LEVELS;
  const [width, height] = [Number(sides[1]), Number(sides[2])];
  const entry = findInBank(generation.bank, bankPair(`${width}x${height}`, id.difficulty), id.seed);
  return entry ? slitherlinkOfEntry(generation, entry, width, height, id.difficulty) : generation.generate(id.seed, { width, height }, id.difficulty);
}
