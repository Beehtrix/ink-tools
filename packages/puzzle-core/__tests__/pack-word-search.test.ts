/**
 * A word search made from a language pack of `scripts/build_pack.py` (#484). By default the pack is
 * a synthetic fixture; `PUZZLE_PACK=<pack.json>` runs the same test over a pack built from public
 * data, which carries its sources' licences and so is never a file of the repository.
 */
// The package has no @types/node; these declarations are all this test needs from it.
declare const __dirname: string;
declare const process: { env: Record<string, string | undefined> };
declare function require(name: string): any;
const fs = require('node:fs');
const path = require('node:path');

import { findWord, generateWordSearch } from '../src/word-search';

interface Pack {
  alphabet: string;
  words: string[];
  avoid: string[];
}

const pack: Pack = JSON.parse(fs.readFileSync(process.env.PUZZLE_PACK ?? path.join(__dirname, 'fixtures', 'pack.json'), 'utf8'));

/** The most frequent words that fit the side, none inside another one, forwards or backwards. */
function pick(count: number, side: number): string[] {
  const chosen: string[] = [];
  const holds = (a: string, b: string) => a.includes(b) || a.includes([...b].reverse().join(''));
  for (const word of pack.words) {
    if (chosen.length === count) break;
    const length = [...word].length;
    if (length >= 3 && length <= side && !chosen.some(other => holds(other, word) || holds(word, other))) chosen.push(word);
  }
  return chosen;
}

test.each(['easy', 'medium', 'hard'] as const)('a %s word search of the pack’s words finds each once in its alphabet', band => {
  const words = pick(8, 12);
  const puzzle = generateWordSearch('7K2Q9X', 12, band, words, { alphabet: pack.alphabet, avoid: pack.avoid });
  expect(puzzle.words.map(w => w.word).sort()).toEqual(words.slice().sort());
  expect(words.filter(word => findWord(12, puzzle.letters, word).length !== 1)).toEqual([]);
  expect(puzzle.letters.filter(letter => !pack.alphabet.includes(letter))).toEqual([]);
});
