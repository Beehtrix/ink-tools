/**
 * Smart Pen's Developer Tools (#766): plugin-files' store, run log and export over its profile's
 * file module, `SmartPenFiles`, whose folders include the private one and EXPORT (#302). `./profile`
 * is imported first, so the profile is set before any call.
 */
import './profile';
import {developerTools, PROFILE_DEVELOPER_FILES} from '@ink-tools/plugin-files';
import plugin from '../PluginConfig.json';

export const DEVELOPER_TOOLS = developerTools(plugin, PROFILE_DEVELOPER_FILES);
