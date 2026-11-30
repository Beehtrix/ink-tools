/**
 * Picture Search folds through the language registry's Latin-ASCII table, its own copy (#500,
 * D115 A): the same answers as every other reader, from the shared case table.
 */
import cases from '../../../registry/languages/cases.json';
import LATIN_ASCII_COPY from '../src/data/latin-ascii.json';
import {pickKey} from '../src/picks';
import {withoutAccents} from '../src/query';
import {fold} from '../src/adapters/openmoji';

describe('withoutAccents', () => {
  it.each(cases.accents)('reads «$text» as «$plain», as every registry reader does', ({text, plain}) => {
    expect(withoutAccents(text)).toBe(plain);
  });

  it('keeps the case of a letter that grows: «æ» is «ae», «Æ» is «AE»', () => {
    expect(withoutAccents('æ Æ')).toBe('ae AE');
  });

  it('keeps a character the table does not list and that has no mark', () => {
    expect(withoutAccents('7-a 猫')).toBe('7-a 猫');
  });

  it('folds a mark typed apart like the composed letter', () => {
    expect(withoutAccents('ã')).toBe(withoutAccents('ã'));
  });

  it('reads a curly apostrophe as the one typed on a keyboard', () => {
    expect(fold('O’Clock')).toBe(fold("o'clock"));
  });

  it('gives a pick the same key for «Ærø» and «aero»', () => {
    expect(pickKey('Ærø')).toBe(pickKey('aero'));
  });
});

describe('the Latin-ASCII copy', () => {
  it('holds the table alone, no other language data', () => {
    expect(Object.keys(LATIN_ASCII_COPY)).toEqual(['latinAscii']);
  });
});
