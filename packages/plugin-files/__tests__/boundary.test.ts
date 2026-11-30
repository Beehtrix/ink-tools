/**
 * plugin-files holds a plugin's files, settings and log and nothing about pictures (owner D154 A,
 * #623): it imports only its own folder, React Native and sn-adapter's official tier and registry,
 * never picture-search, so a change in the picture search cannot reach a plugin without pictures.
 */
import {readdirSync, readFileSync} from 'fs';
import {join} from 'path';

const SRC = join(__dirname, '..', 'src');
const IMPORT = /(?:from|import|require\()\s*['"]([^'"]+)['"]/g;
const ALLOWED = ['react-native', '@ink-tools/sn-adapter/official', '@ink-tools/sn-adapter/registry'];

it('imports only its folder, React Native and the official tier (#623)', () => {
  const files = readdirSync(SRC).filter(name => name.endsWith('.ts'));
  expect(files.length).toBeGreaterThan(0);
  const offenders = files.flatMap(name =>
    [...readFileSync(join(SRC, name), 'utf8').matchAll(IMPORT)]
      .map(match => match[1])
      .filter(target => (target.startsWith('.') ? target.startsWith('..') : !ALLOWED.includes(target)))
      .map(target => `${name} imports ${target}`),
  );
  expect(offenders).toEqual([]);
});
