import { crc32 } from 'zlib';
import {
  SUDOKU_SIZES,
  checkSudoku,
  countSudokuSolutions,
  digest,
  drawSudokuPage,
  encodeSudoku,
  generateSudoku,
  hintSudoku,
  nextSudokuStep,
  sudokuAlphabet,
  sudokuExpected,
  sudokuPagePng,
  type Sudoku,
  type SudokuPageOptions,
} from '../src';
import { CELL_PRESETS_MM, pxToMm } from '../src/page/look';
import { withPageLayout } from '../src/page/layout';
import { fakeRecognizer, write, writeNumber } from '../testing/ink';
import { expectOnlyWrong } from '../testing/check';

/** Classic sudoku as a Puzzles game (#383): fixed seeds, its page and its «Check». */
const OPTIONS: SudokuPageOptions = {
  orientation: 'portrait',
  hand: 'right',
  text: { game: 'Sudoku', difficulty: 'Easy', rule: 'Put each value once in each row, each column and each box.' },
};

const offered = Object.values(SUDOKU_SIZES).flatMap(shape => shape.bands.map(band => [shape.size, band] as const));

/**
 * Pinned per size and band for seed G1: the solution count, and the digest of the puzzle. They
 * change only when generation changes on purpose, as the bands of #660 changed them.
 */
const PINNED: Readonly<Record<string, string>> = {
  '4:easy': 'b6f0a51f',
  '6:easy': '98606d28',
  '8:easy': 'f884e14d',
  '8:medium': '2429a229',
  '9:easy': '9982b8c8',
  '9:medium': 'b5a5e2e0',
  '9:hard': 'fa7f02ce',
  '9:expert': 'c547e253',
  '10:easy': 'fd6442d9',
  '10:medium': 'e6a00523',
  '10:hard': '7b262e39',
  '12:easy': '884b4897',
  '12:medium': 'da1c174a',
  '12:hard': 'b6dacc30',
  '16:easy': '2794eb73',
  '16:medium': 'efc66f53',
  '16:hard': '820e08d5',
};

describe('generation for fixed seeds', () => {
  test.each(offered)('size %i, %s, has one solution and a pinned output', (size, band) => {
    const puzzle = generateSudoku('G1', size, band);
    expect(countSudokuSolutions(puzzle.shape, puzzle.givens)).toBe(1);
    expect(digest(puzzle)).toBe(PINNED[`${size}:${band}`]);
  });

  test('a 4 x 4 is pinned cell by cell', () => {
    const puzzle = generateSudoku('G1', 4, 'easy');
    expect(encodeSudoku(puzzle.givens)).toBe('3200140040020041');
    expect(encodeSudoku(puzzle.solution)).toBe('3214142341322341');
  });
});

describe('the sudoku page', () => {
  test('the same seed gives the same page bytes, pinned', () => {
    const bytes = sudokuPagePng(generateSudoku('G1', 9, 'easy'), OPTIONS);
    expect(Buffer.from(bytes).equals(Buffer.from(sudokuPagePng(generateSudoku('G1', 9, 'easy'), OPTIONS)))).toBe(true);
    expect(crc32(bytes)).toBe(1477418882);
  });

  test('the solution is never drawn: a page with the solution blanked has the same pixels', () => {
    const puzzle = generateSudoku('G1', 9, 'medium');
    const blanked: Sudoku = { ...puzzle, solution: puzzle.solution.map(() => 0) };
    const pixels = (p: Sudoku) => Buffer.from(drawSudokuPage(p, OPTIONS).raster.pixels);
    expect(pixels(blanked).equals(pixels(puzzle))).toBe(true);
  });

  test('a grid of two-digit values takes the largest cell that fits, at least 9 mm for 16 x 16 up to layout 3 (#544), 8.8 mm in layout 4 (#577)', () => {
    const cellMm = (size: number, orientation: 'portrait' | 'landscape') =>
      pxToMm(drawSudokuPage(generateSudoku('G1', size, 'easy'), { ...OPTIONS, orientation }).layout.grid.cell);
    expect(withPageLayout(3, () => cellMm(16, 'portrait'))).toBeGreaterThanOrEqual(9);
    // Layout 4's safe area side margins cost a portrait 16 x 16 grid 0.2 mm a cell; the owner accepted it (#577).
    expect(cellMm(16, 'portrait')).toBeGreaterThanOrEqual(8.8);
    // 12 x 12 is computed the same way: past the 10 mm preset it fell to before.
    expect(cellMm(12, 'portrait')).toBeGreaterThan(10);
    for (const size of [10, 12, 16]) {
      for (const orientation of ['portrait', 'landscape'] as const) {
        const mm = cellMm(size, orientation);
        expect(mm).toBeGreaterThanOrEqual(CELL_PRESETS_MM[0]);
        expect(mm).toBeLessThanOrEqual(CELL_PRESETS_MM[CELL_PRESETS_MM.length - 1]);
      }
    }
    // A one-digit grid keeps its preset.
    expect((CELL_PRESETS_MM as readonly number[]).includes(Math.round(cellMm(9, 'portrait')))).toBe(true);
  });

  test.each(Object.keys(SUDOKU_SIZES).map(Number))('size %i fits a portrait and a landscape page', size => {
    const puzzle = generateSudoku('G1', size, 'easy');
    for (const orientation of ['portrait', 'landscape'] as const) {
      const { layout } = drawSudokuPage(puzzle, { ...OPTIONS, orientation });
      expect(layout.grid.columns).toBe(size);
      expect(layout.grid.rows).toBe(size);
    }
  });
});

/** Writes the solution in every cell the player fills, with `wrong` cells holding another value. */
function solve(puzzle: Sudoku, layout: ReturnType<typeof drawSudokuPage>['layout'], wrong: ReadonlySet<number>) {
  const side = puzzle.shape.size;
  return [...sudokuExpected(puzzle)].flatMap(([i, value]) => {
    const text = wrong.has(i) ? String((Number(value) % side) + 1) : value;
    return text.length > 1
      ? writeNumber(layout.grid, i % side, Math.floor(i / side), text)
      : write(layout.grid, i % side, Math.floor(i / side), text);
  });
}

describe('«Check» on a page solved in inkctl ink', () => {
  test.each([
    [9, 'hard'],
    [16, 'easy'],
  ] as const)('size %i, %s, with one wrong entry marks exactly that entry', async (size, band) => {
    const puzzle = generateSudoku('G1', size, band);
    const { layout } = drawSudokuPage(puzzle, OPTIONS);
    const open = [...sudokuExpected(puzzle).keys()];
    const wrongCell = open[Math.floor(open.length / 2)];
    const { recognize } = fakeRecognizer();
    const result = await checkSudoku(puzzle, layout, solve(puzzle, layout, new Set([wrongCell])), recognize);
    expectOnlyWrong(result, wrongCell, open.length);
  });

  test('a blank page reads every open cell empty, and a given is never checked', async () => {
    const puzzle = generateSudoku('G1', 6, 'easy');
    const { layout } = drawSudokuPage(puzzle, OPTIONS);
    const { recognize, calls } = fakeRecognizer();
    const result = await checkSudoku(puzzle, layout, [], recognize);
    expect(result.empty).toEqual([...sudokuExpected(puzzle).keys()]);
    expect(calls).toEqual([]);
    puzzle.givens.forEach((value, i) => value && expect(sudokuExpected(puzzle).has(i)).toBe(false));
  });

  test('a cell holds a digit up to 9 x 9 and a number beyond', () => {
    expect(sudokuAlphabet(generateSudoku('G1', 9, 'easy'))).toBe('digit');
    expect(sudokuAlphabet(generateSudoku('G1', 12, 'easy'))).toBe('number');
  });
});

/** Writes `cells` of the solution as a player would, in inkctl ink. */
function writeCells(puzzle: Sudoku, layout: ReturnType<typeof drawSudokuPage>['layout'], cells: Iterable<number>) {
  const side = puzzle.shape.size;
  return [...cells].flatMap(i => write(layout.grid, i % side, Math.floor(i / side), String(puzzle.solution[i])));
}

describe('«Hint» (#661)', () => {
  const puzzle = generateSudoku('G1', 9, 'expert');
  const { layout } = drawSudokuPage(puzzle, OPTIONS);
  const open = [...sudokuExpected(puzzle).keys()];

  test('names the cell and technique of the next step from the givens and the right entries', async () => {
    const filled = open.slice(0, Math.floor(open.length / 3));
    const values = puzzle.givens.slice();
    for (const cell of filled) values[cell] = puzzle.solution[cell];
    const step = nextSudokuStep(puzzle.shape, values);
    expect(step).not.toBeNull();
    const hint = await hintSudoku(puzzle, layout, writeCells(puzzle, layout, filled), fakeRecognizer().recognize);
    expect(hint).toEqual({
      kind: 'step',
      cell: step?.placements[0].cell,
      value: step?.placements[0].value,
      placed: true,
      technique: step?.technique,
      unit: step?.unit,
      cells: [],
    });
  });

  test('a step that only rules a value out names the cell it leaves, and says it places nothing', async () => {
    // The singles placed one by one until the next step is a harder technique, which only removes candidates.
    const values = puzzle.givens.slice();
    let step = nextSudokuStep(puzzle.shape, values);
    while (step && step.placements.length > 0) {
      for (const { cell, value } of step.placements) values[cell] = value;
      step = nextSudokuStep(puzzle.shape, values);
    }
    expect(step?.eliminations.length).toBeGreaterThan(0);
    const filled = open.filter(cell => values[cell] !== 0);
    const hint = await hintSudoku(puzzle, layout, writeCells(puzzle, layout, filled), fakeRecognizer().recognize);
    expect(hint).toMatchObject({ kind: 'step', placed: false, cell: step?.eliminations[0].cell, value: step?.eliminations[0].value, technique: step?.technique, cells: step?.cells, unit: step?.unit });
  });

  test('a step that rules a value out gives the cells its technique uses and its unit, never the target among them (#661)', () => {
    const seen = new Set<string>();
    for (const seed of ['G1', 'G2', 'G3', 'G4', 'G5', 'G6']) {
      const made = generateSudoku(seed, 9, 'expert');
      const values = made.givens.slice();
      let step = nextSudokuStep(made.shape, values);
      while (step && step.placements.length > 0) {
        for (const { cell, value } of step.placements) values[cell] = value;
        step = nextSudokuStep(made.shape, values);
      }
      if (!step) continue;
      seen.add(step.technique);
      const cells = step.cells ?? [];
      expect(cells.length).toBeGreaterThanOrEqual(2);
      expect(new Set(cells).size).toBe(cells.length);
      expect(cells).not.toContain(step.eliminations[0].cell);
      expect(cells.every(cell => values[cell] === 0)).toBe(true);
      expect(step.unit !== undefined).toBe(step.technique !== 'xy-wing');
    }
    expect(seen.size).toBeGreaterThan(0);
  });


  test('every hidden single names its unit, which holds its cell and not yet its value, and no other step names one', () => {
    const side = puzzle.shape.size;
    const inUnit = (unit: string, a: number, b: number) =>
      unit === 'row' ? Math.floor(a / side) === Math.floor(b / side) : unit === 'column' ? a % side === b % side : boxOf(a) === boxOf(b);
    const boxOf = (i: number) =>
      Math.floor(Math.floor(i / side) / puzzle.shape.boxRows) * (side / puzzle.shape.boxCols) + Math.floor((i % side) / puzzle.shape.boxCols);
    // The placing steps from the givens, until the first that only removes candidates.
    const values = puzzle.givens.slice();
    let hidden = 0;
    for (let step = nextSudokuStep(puzzle.shape, values); step && step.placements.length > 0; step = nextSudokuStep(puzzle.shape, values)) {
      expect(step.unit !== undefined).toBe(step.technique === 'hidden single');
      const { cell, value } = step.placements[0];
      const unit = step.unit;
      if (unit) {
        hidden++;
        expect(values.some((v, i) => v === value && inUnit(unit, i, cell))).toBe(false);
      }
      values[cell] = value;
    }
    expect(hidden).toBeGreaterThan(0);
  });

  test('a wrong entry comes first, with no step', async () => {
    const wrongCell = open[0];
    const hint = await hintSudoku(puzzle, layout, solve(puzzle, layout, new Set([wrongCell])), fakeRecognizer().recognize);
    expect(hint.kind).toBe('mistakes');
    expect(hint.kind === 'mistakes' && hint.check.wrong).toEqual([wrongCell]);
  });

  test('a page filled right is solved, and a grid the techniques cannot start says so', async () => {
    expect(await hintSudoku(puzzle, layout, solve(puzzle, layout, new Set()), fakeRecognizer().recognize)).toEqual({ kind: 'solved' });
    const empty: Sudoku = { ...generateSudoku('G1', 4, 'easy'), givens: new Array(16).fill(0) };
    const blank = drawSudokuPage(empty, OPTIONS).layout;
    expect(await hintSudoku(empty, blank, [], fakeRecognizer().recognize)).toEqual({ kind: 'stuck' });
  });
});
