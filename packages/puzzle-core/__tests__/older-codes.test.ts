import { binairoFromCode, bridgesFromCode, calcudokuFromCode, digest, jigsawFromCode, kakuroFromCode, killerFromCode, mazeFromCode, slitherlinkFromCode, starBattleFromCode, sudokuFromCode } from '../src';

/**
 * Page codes made before a game's generation changed keep their puzzle (#561). The seed banks of
 * #552 (a2c78677 for kakuro, slitherlink and Bridges, 531bde0f for binairo and star battle) changed
 * which puzzle a new page gets, so each value below is the digest the code decoded to at a2c78677^,
 * before either bank: a page already in a note must still check against the puzzle it printed.
 * The codes are banked sizes and bands, one live seed and one bank seed (B0) each, since only a
 * bank entry could answer a code differently. Hitori had no page codes before its bank.
 *
 * A changed value here is never updated to the new digest: give the new generation a mark in the
 * code and keep the old codes drawing as before, as `nonogramFromCode` reads `V2` (#384).
 */
const OLDER: readonly [string, (code: string) => unknown, string][] = [
  ['KK-6-H-7K2Q9X', kakuroFromCode, 'f1e81c14'],
  ['KK-12-H-7K2Q9X', kakuroFromCode, 'a01918b8'],
  ['KK-6-H-B0', kakuroFromCode, '78a5f5d5'],
  ['SL-7X7-H-7K2Q9X', slitherlinkFromCode, '7b4c1407'],
  ['SL-7X7-H-B0', slitherlinkFromCode, '347fadc3'],
  ['BR-7X7-H-7K2Q9X', bridgesFromCode, '0a02d242'],
  ['BR-7X7-H-B0', bridgesFromCode, '4f0cc908'],
  ['BI-6-H-7K2Q9X', binairoFromCode, 'c841654c'],
  ['BI-12-H-7K2Q9X', binairoFromCode, '709ed119'],
  ['BI-6-H-B0', binairoFromCode, '3df95b7d'],
  ['SB-5S1-H-7K2Q9X', starBattleFromCode, 'f30e7faa'],
  ['SB-8S2-M-7K2Q9X', starBattleFromCode, '6dc0e81a'],
  ['SB-5S1-H-B0', starBattleFromCode, '07545bfe'],
  // The sudoku bands of #660 changed the bank and the rating; these decoded so at 5d70ce50, before
  // them. Killer Sudoku draws its grid from that older sudoku bank, so it keeps its puzzles too.
  ['SU-9-E-7K2Q9X', sudokuFromCode, '9307cc6b'],
  ['SU-9-H-7K2Q9X', sudokuFromCode, 'f2c27e64'],
  ['SU-9-X-B0', sudokuFromCode, '1c0dfbb7'],
  ['SU-16-M-7K2Q9X', sudokuFromCode, 'eaabcf77'],
  ['SU-4-E-B0', sudokuFromCode, '4261ccff'],
  ['KS-9-M-7K2Q9X', killerFromCode, '3d2c8db6'],
  // The Killer Sudoku bands by technique of #660 changed the bank; an unmarked code reads the frozen one.
  ['KS-9-E-B0', killerFromCode, '43deb386'],
  ['KS-9-X-7K2Q9X', killerFromCode, '7cb17a8e'],
  // The Hard maze pick of #660 changed Hard mazes; these decoded so at 549b7dc6, before it.
  ['MZ-18X24-H-7K2Q9X', mazeFromCode, 'a5f1ad97'],
  ['MZ-C9-H-7K2Q9X', mazeFromCode, 'ada1f11a'],
  ['MZ-14X18-M-7K2Q9X', mazeFromCode, '175bfa2c'],
  // The Jigsaw Sudoku bands by technique of #660 changed the bank and the digging; these decoded so
  // at bcbd624f, before them.
  ['JS-9-E-7K2Q9X', jigsawFromCode, '5025001e'],
  ['JS-9-H-7K2Q9X', jigsawFromCode, 'f4f96ee5'],
  ['JS-9-M-B0', jigsawFromCode, 'e864e0d7'],
  // The Calcudoku bands by Keen's techniques of #732 changed every band; these decoded so at
  // 657908e0, before them, as `calcudoku.test.ts` pinned them.
  ['CD-4-E-P1', calcudokuFromCode, 'ba9e482e'],
  ['CD-6-M-P1', calcudokuFromCode, 'c7ecd04a'],
  ['CD-7-H-P1', calcudokuFromCode, '3c777dee'],
  ['CD-6-X-P1', calcudokuFromCode, 'a0bb0e3b'],
];

describe('a page code made before a generation change keeps its puzzle (#561)', () => {
  test.each(OLDER)('%s', (code, read, expected) => {
    expect(digest(read(code))).toBe(expected);
  });
});
