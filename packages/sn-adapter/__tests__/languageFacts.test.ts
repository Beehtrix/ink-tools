/** The platform's language facts module (#500), through the plugin's own module name. */
import {formatList, languageIso3, languageNames, pluralCategory} from '../src/official/languageFacts';

const tag = 'xx-XX';
const module = {
  names: jest.fn(() => ({[tag]: 'Own name'})),
  iso3: jest.fn(async () => 'xxx'),
  plural: jest.fn(async () => 'one'),
  list: jest.fn(async (_tag: string, items: string[]) => items.join(' + ')),
};

test('reads the names constant and each call of the plugin\'s own module', async () => {
  const modules = {PuzzlesLanguages: module};
  expect(languageNames('PuzzlesLanguages', [tag], modules)).toEqual({ok: true, value: {[tag]: 'Own name'}});
  expect(module.names).toHaveBeenCalledWith([tag]);
  await expect(languageIso3('PuzzlesLanguages', tag, modules)).resolves.toEqual({ok: true, value: 'xxx'});
  await expect(pluralCategory('PuzzlesLanguages', tag, 1, modules)).resolves.toEqual({ok: true, value: 'one'});
  expect(module.plural).toHaveBeenCalledWith(tag, 1);
  await expect(formatList('PuzzlesLanguages', tag, ['A', 'B'], modules)).resolves.toEqual({ok: true, value: 'A + B'});
});

test('a missing module is a failure, never an empty table, and a rejection keeps its code', async () => {
  expect(languageNames('PuzzlesLanguages', [tag], {})).toMatchObject({ok: false, moduleCode: 'MISSING'});
  const throwing = {
    ...module,
    names: () => {
      throw new Error('names failed');
    },
  };
  expect(languageNames('PuzzlesLanguages', [tag], {PuzzlesLanguages: throwing})).toMatchObject({ok: false, message: 'names failed'});
  const refused = await pluralCategory('PuzzlesLanguages', 'zz-ZZ', 1, {
    PuzzlesLanguages: {
      ...module,
      plural: async () => {
        throw Object.assign(new Error('zz-ZZ: not in the language registry'), {code: 'BAD_LANGUAGE'});
      },
    },
  });
  expect(refused).toMatchObject({ok: false, moduleCode: 'BAD_LANGUAGE', message: 'zz-ZZ: not in the language registry'});
});
