/**
 * The native module's path guard, `RelayPaths.java` (#302, owner D179 A), allows the plugin's own
 * private folder by its `PLUGIN_ID`: it must be PluginConfig.json's `pluginID`, the name of that
 * folder, or every private path the module is given is refused on the tablet.
 */
import fs from 'node:fs';
import path from 'node:path';

const PLUGIN = path.join(__dirname, '..');

describe('the native path guard', () => {
  it("names the plugin's own private folder", () => {
    const source = fs.readFileSync(
      path.join(PLUGIN, 'native/src/com/relay/localsend/RelayPaths.java'),
      'utf8',
    );
    const config = JSON.parse(fs.readFileSync(path.join(PLUGIN, 'PluginConfig.json'), 'utf8')) as {
      pluginID: string;
    };
    expect(/static final String PLUGIN_ID = "([^"]+)";/.exec(source)?.[1]).toBe(config.pluginID);
  });
});
