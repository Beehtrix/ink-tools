/** The My languages file (#502): the shared case table, then reading, writing and creating it. */
import cases from '../../../registry/languages/cases.json';
import {
  MY_LANGUAGE_NAMES,
  MY_LANGUAGES_PATH,
  languageTag,
  MyLanguagesHost,
  myLanguagesStore,
  ensureMyLanguages,
  parseMyLanguages,
  readMyLanguages,
  serializeMyLanguages,
  writeMyLanguages,
} from '../languages';

type Cases = {
  myLanguages: {text: string; languages: string[] | null}[];
  myLanguagesWritten: {languages: string[]; text: string}[];
};

const CASES: Cases = cases;

test.each(CASES.myLanguages)('«$text» reads as $languages', ({text, languages}) => {
  const read = parseMyLanguages(text);
  expect(read.ok ? read.value : null).toEqual(languages);
});

test.each(CASES.myLanguagesWritten)('$languages is written as its stored text', ({languages, text}) => {
  expect(serializeMyLanguages(languages)).toEqual({ok: true, value: text});
});

/** A host over one map of files, which records each write. */
function memoryHost(files: Record<string, string> = {}): MyLanguagesHost & {writes: string[]} {
  const writes: string[] = [];
  return {
    writes,
    readText: async path => ({ok: true, value: files[path] ?? null}),
    writeText: async (path, text) => {
      writes.push(path);
      files[path] = text;
      return {ok: true, value: null};
    },
  };
}

test('the file lives in the shared folder, named by the registry', () => {
  expect(MY_LANGUAGES_PATH).toBe('/storage/emulated/0/.data/plugin/inktools-shared/my-languages.json');
});

test('a missing file reads as null, not as an empty list', async () => {
  expect(await readMyLanguages(memoryHost())).toEqual({ok: true, value: null});
});

test('a broken file is a failure that names the file', async () => {
  const read = await readMyLanguages(memoryHost({[MY_LANGUAGES_PATH]: 'not json'}));
  expect(read).toEqual({ok: false, message: `${MY_LANGUAGES_PATH}: not JSON`});
});

test('a failed host read is a failure, not a missing file', async () => {
  const host: MyLanguagesHost = {
    readText: async () => ({ok: false, message: 'no permission'}),
    writeText: async () => ({ok: true, value: null}),
  };
  expect(await readMyLanguages(host)).toEqual({ok: false, message: `read ${MY_LANGUAGES_PATH}: no permission`});
  expect((await ensureMyLanguages(host, ['pt'])).ok).toBe(false);
});

test('a written list reads back in the same order', async () => {
  const host = memoryHost();
  expect(await writeMyLanguages(host, ['de', 'pt', 'en'])).toEqual({ok: true, value: ['de-DE', 'pt-BR', 'en-US']});
  expect(await readMyLanguages(host)).toEqual({ok: true, value: ['de-DE', 'pt-BR', 'en-US']});
});

test('a language outside the registry is refused before any write', async () => {
  const host = memoryHost();
  expect((await writeMyLanguages(host, ['pt', 'xx'])).ok).toBe(false);
  expect(host.writes).toEqual([]);
});

test('the first tool that needs the file creates it with its own default; later ones read it', async () => {
  const host = memoryHost();
  expect(await ensureMyLanguages(host, ['pt'])).toEqual({ok: true, value: ['pt-BR']});
  expect(await ensureMyLanguages(host, ['en'])).toEqual({ok: true, value: ['pt-BR']});
  expect(host.writes).toEqual([MY_LANGUAGES_PATH]);
});

test('an empty list is kept, not replaced by a default', async () => {
  const host = memoryHost({[MY_LANGUAGES_PATH]: '{"languages": []}'});
  expect(await ensureMyLanguages(host, ['pt'])).toEqual({ok: true, value: []});
  expect(host.writes).toEqual([]);
});

test('the store offers every named language by its own name and in its stored form (#726)', async () => {
  let file: string | null = null;
  const store = myLanguagesStore({
    readText: async () => ({ok: true, value: file}),
    writeText: async (_path, text) => {
      file = text;
      return {ok: true, value: null};
    },
  });
  expect(store.offered).toEqual(expect.arrayContaining([{value: 'pt-BR', label: 'Português'}, {value: 'en-US', label: 'English'}]));
  expect(store.nameOf('es-ES')).toBe('Español');
  // The Add Language page lists them by name, in alphabetical order.
  const labels = store.offered.map(choice => choice.label);
  expect(labels).toEqual([...labels].sort((a, b) => a.localeCompare(b)));
  // A language outside the table shows its tag, never an empty row.
  expect(store.nameOf('ja-JP')).toBe('ja-JP');
  expect(await store.read()).toEqual({ok: true, value: null});
  expect(await store.write(['pt', 'en'])).toEqual({ok: true, value: ['pt-BR', 'en-US']});
  expect(await store.read()).toEqual({ok: true, value: ['pt-BR', 'en-US']});
});

test('the store shows the platform\'s own name when it is given one, and its table otherwise (#500)', () => {
  const host = memoryHost({});
  const tag = languageTag('pt');
  const asked: string[][] = [];
  const store = myLanguagesStore(host, tags => {
    asked.push([...tags]);
    return {[tag]: 'Platform name'};
  });
  // The platform is asked once, for the offered languages only.
  expect(asked).toEqual([Object.keys(MY_LANGUAGE_NAMES).map(code => languageTag(code))]);
  expect(store.nameOf('pt')).toBe('Platform name');
  expect(store.nameOf(tag)).toBe('Platform name');
  expect(store.offered).toEqual(expect.arrayContaining([{value: tag, label: 'Platform name'}]));
  // A language the platform did not name keeps the table's name; one outside the registry, its tag.
  expect(store.offered).toEqual(expect.arrayContaining([{value: 'en-US', label: 'English'}]));
  expect(store.nameOf('ja-JP')).toBe('ja-JP');
  expect(store.offered).toHaveLength(Object.keys(MY_LANGUAGE_NAMES).length);
});
