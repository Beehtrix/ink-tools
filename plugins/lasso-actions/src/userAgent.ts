/**
 * Lookup's User-Agent, the one Wikimedia's policy asks for: the plugin, its version and a contact
 * page. It imports nothing native, so the dictionaries and the lab under plain Node read it as the
 * profile does (#295).
 */
import {version} from '../package.json';

export const REPOSITORY_URL = 'https://github.com/martonpaulo/ink-tools';

export const USER_AGENT = `Lookup/${version} (+${REPOSITORY_URL})`;
