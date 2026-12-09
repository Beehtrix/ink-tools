import {PluginManager} from 'sn-plugin-lib';
// registerSettingsEntry, which Bridge calls, tested beside its code (#101, #302).
import {onConfigClick, registerSettingsEntry} from '../src/official';

const lib = PluginManager as unknown as Record<string, jest.Mock>;

beforeEach(() => jest.resetAllMocks());

test('registers only the Settings entry and never a note button', async () => {
  lib.init.mockResolvedValue(true);
  lib.registerConfigButton.mockResolvedValue(true);
  const click = jest.fn();
  await registerSettingsEntry(click);
  expect(lib.registerConfigButton).toHaveBeenCalledTimes(1);
  expect(lib.registerButton).not.toHaveBeenCalled();
  lib.registerConfigButtonListener.mock.calls[0][0].onClick();
  expect(click).toHaveBeenCalled();
});

test('a refused Settings registration is an error, not a success', async () => {
  lib.init.mockResolvedValue(true);
  lib.registerConfigButton.mockResolvedValue(false);
  await expect(registerSettingsEntry(jest.fn())).rejects.toThrow(
    'registerConfigButton answered false',
  );
});

test('the Settings click also reaches a mounted view, which hears no lifecycle 2 on a reopen (#737)', async () => {
  lib.init.mockResolvedValue(true);
  lib.registerConfigButton.mockResolvedValue(true);
  const click = jest.fn();
  await registerSettingsEntry(click);
  const view = jest.fn();
  const stop = onConfigClick(view);
  lib.registerConfigButtonListener.mock.calls[0][0].onClick();
  stop();
  expect(view).toHaveBeenCalledTimes(1);
  expect(click).toHaveBeenCalledTimes(1);
});
