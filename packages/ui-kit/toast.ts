/**
 * The entry `@ink-tools/ui-kit/toast` (#775): the one native toast, without the views, for a
 * plugin module that shows no screen (a lasso action, the plugin's `index.js`). Metro reads this
 * file; Jest and tsc map the name to `src/toast.ts`, as the `/problem` entry does.
 */
export * from './src/toast';
