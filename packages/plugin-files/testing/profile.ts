/**
 * The PluginProfile the package's own tests run with (#142, #623): a plugin sets its own at start,
 * so a test sets this one before calling the file store, the settings store or the logs.
 */
import {setPluginProfile, type PluginProfile} from '../src';

export const TEST_PROFILE: PluginProfile = {
  name: 'Test',
  folder: 'MyStyle/Test',
  filesModule: 'TestFiles',
  build: '1',
};

setPluginProfile(TEST_PROFILE);
