/**
 * The built Puzzles core a script runs against: the first argument names the folder `tsc` wrote,
 * as each script's header shows. Prints the usage and exits on a missing argument.
 */
const path = require('path');

/**
 * `tsc` emits no file it reached through `node_modules`, so a workspace entry the core imports
 * (`@ink-tools/ink-core/languages`) is missing from the build: Node finds it in the packages'
 * `node_modules` wherever the build was written, and loads its TypeScript transpiled.
 */
function loadWorkspaceTypeScript() {
  if (require.extensions['.ts']) return;
  const fs = require('fs');
  const Module = require('module');
  const ts = require('typescript');
  const packages = path.resolve(__dirname, '..', '..');
  require.extensions['.ts'] = (module, filename) => {
    const options = { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 };
    module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: options, fileName: filename }).outputText, filename);
  };
  const resolve = Module._resolveFilename;
  Module._resolveFilename = function (request, ...rest) {
    try {
      return resolve.call(this, request, ...rest);
    } catch (error) {
      if (!request.startsWith('@ink-tools/')) throw error;
      return require.resolve(request, { paths: [packages] });
    }
  };
}

function builtCore(usage) {
  const [, , built, ...rest] = process.argv;
  if (!built) {
    console.error(`usage: ${usage}`);
    process.exit(2);
  }
  loadWorkspaceTypeScript();
  return { core: require(path.resolve(built, 'index.js')), rest };
}

/** One key of a bank's generated record: its entries as quoted strings, one a line. */
function bankEntry(key, texts) {
  return `  ${key}: [\n${[...texts].map(text => `    '${text}',`).join('\n')}\n  ],`;
}

module.exports = { bankEntry, builtCore };
