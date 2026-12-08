/**
 * The platform's language facts (#500): `native/com/inktools/languages`' `LanguagesModule`, which
 * each plugin registers under its own name, answers from the tablet's android.icu, since the
 * tablet's JavaScript engine lacks those Intl parts. `names` is a synchronous call for the
 * languages a screen offers, made once when it opens; `iso3`, `plural` and `list` are promises.
 */
import {NativeModules} from 'react-native';
import {fail, MODULE_CODE, ok, Result} from './result';

type LanguagesNative = {
  names(tags: string[]): Record<string, string>;
  iso3(tag: string): Promise<string>;
  plural(tag: string, count: number): Promise<string>;
  list(tag: string, items: string[]): Promise<string>;
};

const missing = (name: string) => fail(MODULE_CODE, `MISSING: ${name} is not loaded; check reactPackages`, 'MISSING');

function moduleOf(name: string, modules: Record<string, unknown>): LanguagesNative | undefined {
  const module = modules[name] as LanguagesNative | undefined;
  return module?.plural ? module : undefined;
}

async function call(name: string, modules: Record<string, unknown>, run: (module: LanguagesNative) => Promise<string>) {
  const module = moduleOf(name, modules);
  if (!module) {
    return missing(name);
  }
  try {
    return ok(await run(module));
  } catch (error) {
    const code = (error as {code?: string}).code ?? 'IO';
    return fail(MODULE_CODE, (error as {message?: string}).message ?? code, code);
  }
}

/**
 * {tag: own name} of the languages, from the module `name`; a language the platform cannot name is
 * left out. MISSING when the plugin did not register it, never an empty table.
 */
export function languageNames(
  name: string,
  tags: readonly string[],
  modules: Record<string, unknown> = NativeModules,
): Result<Readonly<Record<string, string>>> {
  const module = moduleOf(name, modules);
  if (!module) {
    return missing(name);
  }
  try {
    const names = module.names([...tags]);
    return names && typeof names === 'object' ? ok(names) : fail(MODULE_CODE, `${name}: names answered no table`, 'IO');
  } catch (error) {
    const code = (error as {code?: string}).code ?? 'IO';
    return fail(MODULE_CODE, (error as {message?: string}).message ?? code, code);
  }
}

/** The ISO 639-3 code of a language: `por`. */
export const languageIso3 = (name: string, tag: string, modules: Record<string, unknown> = NativeModules) =>
  call(name, modules, module => module.iso3(tag));

/** The CLDR plural category of a count in a language: `one`, `few`, `other`. */
export const pluralCategory = (
  name: string,
  tag: string,
  count: number,
  modules: Record<string, unknown> = NativeModules,
) => call(name, modules, module => module.plural(tag, count));

/** The items joined as a language joins a list. */
export const formatList = (
  name: string,
  tag: string,
  items: readonly string[],
  modules: Record<string, unknown> = NativeModules,
) => call(name, modules, module => module.list(tag, [...items]));
