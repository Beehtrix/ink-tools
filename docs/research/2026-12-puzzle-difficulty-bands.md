# Puzzles difficulty bands against common standards

Status: research for [#660](https://github.com/martonpaulo/ink-tools/issues/660), 2026-12-05. The review the issue asks for:
every game of `PUZZLE_GAMES` in `plugins/puzzles/src/games.ts`, its band rule today, the common
standard for that game with its source, and the change. Read from `main` at `926b0e9`
(`packages/puzzle-core/src/*.ts`). No tablet round was run for this note; generation time on the
Manta is [#660](https://github.com/martonpaulo/ink-tools/issues/660)'s device check.

## How the standard was chosen

- For the games Simon Tatham's Portable Puzzle Collection (MIT) also has, its generator is the
  standard: each level there is a set of deductions, and a puzzle is made at the lowest level
  whose deductions finish it. Its source was read from the
  [ghewgill/puzzles mirror](https://github.com/ghewgill/puzzles) (`DIFFLIST` and the solver of each
  game).
- For the other games, the standard is what puzzle publishers and solving guides describe, as cited
  in each row.
- A game whose bands already follow its standard keeps them. A game that differs gets its own issue,
  as [#660](https://github.com/martonpaulo/ink-tools/issues/660)'s Clarify allows.

## Review table

| Game | Today's rule | Common standard and source | Change |
| --- | --- | --- | --- |
| Sudoku | Easy naked singles, Medium hidden singles, Hard locked candidates and pairs, Expert triples, X-wing, XY-wing, swordfish; 9 x 9 minimum givens 36, 30, 26, 22 | Technique bands of common apps; Tatham's Solo grades Trivial, Basic, Intermediate (locked candidates), Advanced (sets), Extreme, Unreasonable ([`solo.c`](https://github.com/ghewgill/puzzles/blob/master/solo.c)) | Recalibrated in [#660](https://github.com/martonpaulo/ink-tools/issues/660) (`10a83bc`, `c915ef3`) |
| Jigsaw Sudoku | Sudoku's technique table and minimum givens; new codes carry `V2` | Same as Sudoku | Recalibrated in [#660](https://github.com/martonpaulo/ink-tools/issues/660) (`e41fc430`) |
| Killer Sudoku | Sudoku's technique table plus cage-sum rules; no minimum of givens (owner, D172 A) | Solo's Killer levels grade the cage rules: single, min-max, sums, intersect ([`solo.c`](https://github.com/ghewgill/puzzles/blob/master/solo.c)) | Recalibrated in [#660](https://github.com/martonpaulo/ink-tools/issues/660) (`7d5a7c47`) |
| Maze | Carving algorithm per band; Hard keeps the tree whose path has the most junctions | Junctions on the solution path, the choices a solver makes | Recalibrated in [#660](https://github.com/martonpaulo/ink-tools/issues/660) (`34e0fba`, `1b5d055d`) |
| Calcudoku | Easy each cage's digit sets, Medium where each digit can go in its cage, Hard a digit a cage forces into a row or column, Expert Latin-square sets; the lowest that finishes the grid, never a guess; new codes carry `V2` | Tatham's Keen grades by technique: Easy (each cage's digit sets), Normal (where each digit can go in the cage), Hard (a digit a cage forces into a row or column), Extreme (Latin-square sets), Unreasonable (backtracking) ([`keen.c`](https://github.com/ghewgill/puzzles/blob/master/keen.c)) | Recalibrated in [#732](https://github.com/martonpaulo/ink-tools/issues/732) |
| Futoshiki | Easy bounds and singles, Medium pairs, Hard subsets of three or more | Tatham's Unequal: Trivial (no signs), Easy (singles and sign bounds), Tricky (sets), Extreme, Recursive ([`unequal.c`](https://github.com/ghewgill/puzzles/blob/master/unequal.c)) | None: the same technique ladder |
| Kakuro | Easy run sums alone, Medium sums against the crossing cells, Hard a trial | Publishers rate by the techniques needed; unique combinations are the beginner technique ([KrazyDad's tips](https://krazydad.com/kakuro/tips.php), [Kakuro Conquest](https://www.kakuroconquest.com/blog/kakuro-combinations)) | None |
| Slitherlink | Easy the rules of one cell, one dot and the loop; Medium adds pair facts at a corner; Hard adds edges linked as equal or opposite; the lowest that finishes the grid, never a trial; new codes carry `V2` | Tatham's Loopy reaches every level without trials: Easy (cell, dot and loop rules), Normal (pair deductions at a dot or corner), Tricky and Hard (edges linked as equal or opposite) ([`loopy.c`](https://github.com/ghewgill/puzzles/blob/master/loopy.c)) | Recalibrated in [#733](https://github.com/martonpaulo/ink-tools/issues/733) |
| Bridges | Easy each island's count, Medium also connection, Hard also probing | Tatham's Bridges: Easy (island as a whole), Medium (each connection), Hard (groups of islands) ([`bridges.c`](https://github.com/ghewgill/puzzles/blob/master/bridges.c)) | None: the same three stages |
| Nonogram | Easy line solving in few sweeps, Medium more sweeps, Hard also probing | Difficulty as the number of line sweeps (Batenburg and Kosters, [Leiden](https://liacs.leidenuniv.nl/home/kosters/nvti2012.pdf)); contradictions are the advanced technique ([Nonograms Katana wiki](https://nonograms-katana.fandom.com/wiki/Tips_for_solving)); Tatham's Pattern offers line-solvable grids only | None |
| Star Battle | Easy unit rules, look-ahead and single confinement; Medium confinement over sets of units; Hard also probing | Confinement over rows and regions is the core technique, harder as more units join it ([KrazyDad's guide](https://krazydad.com/how-to-solve-star-battle), [UK Puzzle Association guide](https://www.ukpuzzles.org/ukpl/library/Star%20Battle%20Puzzle%20Guide.pdf)) | None |
| Binairo | Easy pairs, gaps and half-full lines; Medium line solving; Hard probing | Tatham's Unruly: Easy (local rules), Normal (more line reasoning) ([`unruly.c`](https://github.com/ghewgill/puzzles/blob/master/unruly.c)) | None: Hard adds probing past Unruly's two levels |
| Hitori | Easy the basic rules, Medium the pair rules, Hard probing | Tatham's Singles: Easy and Tricky ([`singles.c`](https://github.com/ghewgill/puzzles/blob/master/singles.c)) | None: Hard adds probing past Singles' two levels |
| Light Up | Easy the direct rules, Medium probing, Hard many probes | Tatham's Light Up: Easy (direct rules), Tricky (sets of cells a number shares), Hard (recursion) ([`lightup.c`](https://github.com/ghewgill/puzzles/blob/master/lightup.c)) | None: Hard reaches further than Tricky and never guesses |
| Word Search | Easy right and down, Medium adds forward diagonals, Hard all eight directions | Easy horizontal and vertical forwards, Medium diagonals, Hard backwards words ([PuzzleDepot](https://puzzledepot.com/word-search/), [Brainzilla](https://www.brainzilla.com/word-games/word-search/tv/friends/)) | None |
| Fill-In | Easy 9 x 9 and Medium 11 x 11 with a starter word; Hard 13 x 13 without one | A starter word is the usual help, and hard puzzles start from nothing ([Fill-In on Wikipedia](https://en.wikipedia.org/wiki/Fill-In_(puzzle))) | None |

Crossword ([#400](https://github.com/martonpaulo/ink-tools/issues/400)), Arrowword ([#401](https://github.com/martonpaulo/ink-tools/issues/401)) and Codeword ([#399](https://github.com/martonpaulo/ink-tools/issues/399)) take the same rule
when they land: a band is the lowest level whose techniques finish the grid. The pass-and-play
boards have no difficulty.

## Seed banks and older codes

No band rule changed in this review, so no seed bank is rebuilt here and every page code decodes as
before. [#732](https://github.com/martonpaulo/ink-tools/issues/732) and [#733](https://github.com/martonpaulo/ink-tools/issues/733) each carry their own seed bank and older-code
acceptance criteria.
