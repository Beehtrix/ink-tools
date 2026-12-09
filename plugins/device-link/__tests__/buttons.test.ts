/**
 * Every button index.js registers follows the button kinds of `docs/product.md` › Button kinds
 * (#666): sn-adapter's `registerButton` refuses a name that breaks them before the host sees it, so
 * each button reaching the host, with its name, is the proof. The timers index.js starts are fake,
 * so none outlives the test.
 */
test('index.js registers every button, each name by its kind', async () => {
  jest.useFakeTimers({doNotFake: ['setImmediate', 'nextTick']});
  const errors = jest.spyOn(console, 'error').mockImplementation(() => {});
  let register!: jest.Mock;
  jest.isolateModules(() => {
    register = require('sn-plugin-lib').PluginManager.registerButton;
    register.mockResolvedValue(true);
    require('../index');
  });
  await new Promise(resolve => setImmediate(resolve));

  jest.clearAllTimers();
  jest.useRealTimers();

  const names = register.mock.calls.map(([, , config]) => config.name);
  expect(names).toEqual(['Send Page…', 'Send Selection…', 'Send Text…', 'Send Note…', 'Send File…', 'Receive…', 'Insert Picture…', 'Insert PDF Page…', 'Add Page to Note']);
  expect(errors.mock.calls.flat().filter(line => String(line).includes('registerButton refused'))).toEqual([]);
});
