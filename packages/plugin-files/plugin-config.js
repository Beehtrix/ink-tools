/**
 * How a plugin reads `@ink-tools/plugin-files` (#623), for its Metro and Jest configs, as
 * `picture-search/plugin-config.js` does: Metro bundles the package's TypeScript from this folder
 * into the .snplg, and Jest maps the name to its source. The plugin's tsconfig.json maps the same
 * name by `paths`. Its tests run in the packages gate.
 */
const path = require('path');

const NAME = '@ink-tools/plugin-files';
const SOURCE = path.join(__dirname, 'src');

/**
 * Adds the package to another Metro config part: Metro's mergeConfig replaces `watchFolders` and
 * `extraNodeModules` rather than joining them.
 */
exports.metro = part => ({
  ...part,
  watchFolders: [...(part.watchFolders || []), __dirname],
  resolver: {
    ...part.resolver,
    extraNodeModules: {...(part.resolver || {}).extraNodeModules, [NAME]: __dirname},
  },
});

/** The Jest moduleNameMapper part. */
exports.jestModuleNameMapper = {[`^${NAME}$`]: SOURCE};
