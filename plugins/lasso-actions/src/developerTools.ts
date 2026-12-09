/**
 * Lasso Actions' Developer Tools (#766): plugin-files' store, run log and export over its profile's
 * file module, `LookupFiles`, whose folders include the private one and EXPORT (#302). Read through
 * `./profile`, so the profile is set before any call.
 */
import plugin from '../PluginConfig.json';
import {developerTools, PROFILE_DEVELOPER_FILES} from './profile';

export const DEVELOPER_TOOLS = developerTools(plugin, PROFILE_DEVELOPER_FILES);
