/* eslint-env jest */
/**
 * Unmount every test renderer when its test ends, so a screen whose measure resolves late (ui-kit's
 * StorageGroup) never renders after the suite's environment is torn down, which fails the run (#702).
 */
const renderer = require('react-test-renderer');

const mounted = [];
const create = renderer.create;
renderer.create = (...args) => {
  const tree = create(...args);
  mounted.push(tree);
  return tree;
};

afterEach(() => {
  renderer.act(() => {
    for (const tree of mounted.splice(0)) {
      tree.unmount();
    }
  });
});
