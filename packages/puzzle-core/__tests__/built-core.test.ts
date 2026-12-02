import { spawnSync } from 'child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

/**
 * The bank scripts run on a `tsc` build written anywhere, which lacks the workspace entries `tsc`
 * reached through `node_modules` (`@ink-tools/ink-core/languages`, #660): `built-core.cjs` still
 * loads them. Run in a child Node, as Jest's own `require` replaces Node's.
 */
test('a built core loads a workspace entry tsc left out of the build', () => {
  const built = mkdtempSync(join(tmpdir(), 'built-core-'));
  try {
    writeFileSync(join(built, 'index.js'), "module.exports = require('@ink-tools/ink-core/languages');\n");
    const script = `const { core } = require(${JSON.stringify(join(__dirname, '..', 'scripts', 'built-core.cjs'))}).builtCore('usage');
process.stdout.write(core.withoutAccents('Ação'));`;
    const run = spawnSync(process.execPath, ['-e', script, '--', 'built-core', built], { encoding: 'utf8' });
    expect(run.stderr).toBe('');
    expect(run.stdout).toBe('Acao');
  } finally {
    rmSync(built, { recursive: true, force: true });
  }
});
