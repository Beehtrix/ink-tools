/** The tablet's ContentRows over BridgeProviders' write calls (#28, #44). */
import {NativeModules} from 'react-native';
import {deviceRows, ProviderRows} from '../src/deviceRows';

afterEach(() => {
  delete NativeModules.BridgeProviders;
});

function loadedModule(): ProviderRows {
  return {
    query: jest.fn(async () => [{id: 1}]),
    insert: jest.fn(async () => '9'),
    update: jest.fn(async () => 1),
    updateIn: jest.fn(async () => 3),
    remove: jest.fn(async () => 2),
  };
}

test('each call goes to the module PluginHost loaded, with its own arguments in order', async () => {
  const module = loadedModule();
  NativeModules.BridgeProviders = module;
  const rows = deviceRows();
  expect(await rows.query('content://x/q', {tag: 'task'})).toEqual([{id: 1}]);
  expect(await rows.insert('content://x/i', {title: 'a'})).toBe('9');
  expect(await rows.update('content://x/u', {id: 9}, {title: 'b'})).toBe(1);
  expect(await rows.updateIn('content://x/u', 'id', [1, 2, 3], {deleted: 1})).toBe(3);
  expect(await rows.remove('content://x/r', {id: 8})).toBe(2);
  expect(module.query).toHaveBeenCalledWith('content://x/q', {tag: 'task'});
  expect(module.insert).toHaveBeenCalledWith('content://x/i', {title: 'a'});
  expect(module.update).toHaveBeenCalledWith('content://x/u', {id: 9}, {title: 'b'});
  expect(module.updateIn).toHaveBeenCalledWith('content://x/u', 'id', [1, 2, 3], {deleted: 1});
  expect(module.remove).toHaveBeenCalledWith('content://x/r', {id: 8});
});

test('a module PluginHost loads later is read at the call, not when the rows are made', async () => {
  const rows = deviceRows();
  NativeModules.BridgeProviders = loadedModule();
  expect(await rows.insert('content://x/i', {})).toBe('9');
});

test('no module, or one without every write call, rejects with the calls it lacks', async () => {
  await expect(deviceRows().query('content://x/t', {})).rejects.toThrow(
    'the BridgeProviders module cannot write yet: no query, insert, update, updateIn, remove',
  );
  const partial: Partial<ProviderRows> = loadedModule();
  delete partial.remove;
  NativeModules.BridgeProviders = partial;
  await expect(deviceRows().query('content://x/t', {})).rejects.toThrow(
    'cannot write yet: no remove',
  );
  expect(partial.query).not.toHaveBeenCalled();
});
