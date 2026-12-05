/**
 * Relay's settings (#98, #307): each receiver's pinned fingerprint by alias, the receiver picked
 * last, listed first, and our own fingerprint for the announce. One small JSON file in the private folder, since a shared path
 * outside PluginHost's whitelist cannot be written (#164); an unreadable file is a fresh start,
 * never a crash.
 */
import {getPluginDirPath, Result} from '@ink-tools/sn-adapter/official';
import {Device, isPrivateAddress, Sender} from '../localsend/protocol';
import {Relay} from '../native';

export function settingsPath(pluginDir: string): string {
  return `${pluginDir}/settings.json`;
}

export type Settings = {
  /** Who we are to a receiver; made once, kept. */
  fingerprint: string;
  /**
   * Each receiver's fingerprint by alias, pinned on the first item it took (#307): a known alias
   * that announces another fingerprint is refused, never pinned again.
   */
  pins: Record<string, string>;
  /** The receiver picked last, listed first on the next send; null before the first pick. */
  last: Device | null;
  /**
   * The saved devices (#670): each receiver that took an item, at the address it took it, the last
   * used first. A send lists only these, with no search before it shows; Settings removes one.
   */
  saved: Device[];
  /** «Receive in the Background» (#289): a receiver started at plugin start; off by default. */
  background: boolean;
  /** The person refused File delete, which only removes a long text's copy; not asked again (#593). */
  deleteRefused: boolean;
  /** «Insert Picture…» on the note toolbar (#710); on by default. */
  insertPicture: boolean;
  /** «Insert PDF Page…» on the note toolbar (#710); on by default. */
  insertPage: boolean;
  /** «Add Page to Note» on the Document toolbar (#710); on by default. */
  addPageToNote: boolean;
};

/** The switches of the three insert buttons (#710), each one button on while it is on. */
export type InsertSwitch = 'insertPicture' | 'insertPage' | 'addPageToNote';

/** Each insert switch before the person turns it, and for a key missing from the file. */
export const INSERT_DEFAULT = true;

/** «Receive in the Background» before the person turns it on, and while the file is not read yet. */
export const BACKGROUND_DEFAULT = false;

/** What a receiver's announced fingerprint is to its pin (#307). */
export type PinCheck = 'new' | 'same' | 'changed';

/** `new` for an alias never sent to, `same` for its pinned fingerprint, else `changed`. */
export function checkPin(settings: Settings, device: Device): PinCheck {
  const pin = Object.prototype.hasOwnProperty.call(settings.pins, device.alias)
    ? settings.pins[device.alias]
    : undefined;
  if (pin === undefined) {
    return 'new';
  }
  return pin === device.fingerprint ? 'same' : 'changed';
}

/**
 * The settings with `device` the last pick and the first saved device, at its current address
 * (#670); an older entry of the same receiver, by fingerprint, is dropped.
 */
export function remember(settings: Settings, device: Device): Settings {
  const saved = [device, ...settings.saved.filter(each => each.fingerprint !== device.fingerprint)];
  return {...settings, saved, last: device};
}

/**
 * The settings once `device` took an item: its fingerprint pinned when its alias is new, and it is
 * the last pick and a saved device (#670). A changed fingerprint keeps the old pin (#307).
 */
export function afterSent(settings: Settings, device: Device): Settings {
  const pins =
    checkPin(settings, device) === 'new'
      ? {...settings.pins, [device.alias]: device.fingerprint}
      : settings.pins;
  return remember({...settings, pins}, device);
}

/**
 * The settings once `device` is picked in Settings: the last pick, and its current fingerprint
 * pinned, so a receiver whose identity changed is trusted again only by this explicit pick (#307).
 */
export function trusted(settings: Settings, device: Device): Settings {
  return remember({...settings, pins: {...settings.pins, [device.alias]: device.fingerprint}}, device);
}

/**
 * The saved devices a send lists (#670): each one still pinned to its own fingerprint, the last
 * used first. A receiver whose pin was removed or changed is no saved device.
 */
export function savedDevices(settings: Settings): Device[] {
  return settings.saved.filter(device => checkPin(settings, device) === 'same');
}

/**
 * The settings once a saved device is removed in Settings (#670): its pin dropped, so its next send
 * is a first send, and it is no longer saved nor the last pick.
 */
export function forget(settings: Settings, device: Device): Settings {
  const pins = {...settings.pins};
  if (checkPin(settings, device) === 'same') {
    delete pins[device.alias];
  }
  return {
    ...settings,
    pins,
    saved: settings.saved.filter(each => each.fingerprint !== device.fingerprint),
    last: settings.last?.fingerprint === device.fingerprint ? null : settings.last,
  };
}

/** The found receivers that are not saved, for «Other Devices…» (#670). */
export function notSaved(found: Device[], settings: Settings): Device[] {
  const saved = new Set(savedDevices(settings).map(device => device.fingerprint));
  return found.filter(device => !saved.has(device.fingerprint));
}

/** The found receivers with the last pick first, the rest in answer order (#307). */
export function lastFirst(found: Device[], last: Device | null): Device[] {
  const first = last && found.find(each => each.fingerprint === last.fingerprint);
  return first ? [first, ...found.filter(each => each !== first)] : found;
}

/** Only string fingerprints by string alias; anything else in the file is dropped. */
function readPins(value: unknown): Record<string, string> {
  const pins: Record<string, string> = {};
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return pins;
  }
  for (const [alias, fingerprint] of Object.entries(value)) {
    if (typeof fingerprint === 'string' && fingerprint.length > 0) {
      pins[alias] = fingerprint;
    }
  }
  return pins;
}

/**
 * The saved devices in the file, one per fingerprint; a file from before #670 has none, and its
 * last pick is the one saved device it holds an address for.
 */
function readSaved(value: unknown, last: Device | null): Device[] {
  if (!Array.isArray(value)) {
    return last === null ? [] : [last];
  }
  const saved: Device[] = [];
  for (const each of value) {
    const device = readDevice(each);
    if (device !== null && !saved.some(other => other.fingerprint === device.fingerprint)) {
      saved.push(device);
    }
  }
  return saved;
}

function newFingerprint(random: () => number): string {
  let text = '';
  for (let i = 0; i < 32; i++) {
    text += Math.floor(random() * 16).toString(16);
  }
  return text;
}

function readDevice(value: unknown): Device | null {
  if (value === null || typeof value !== 'object') {
    return null;
  }
  const d = value as Record<string, unknown>;
  if (
    typeof d.alias !== 'string' ||
    typeof d.ip !== 'string' ||
    !isPrivateAddress(d.ip) ||
    typeof d.port !== 'number' ||
    (d.protocol !== 'https' && d.protocol !== 'http') ||
    typeof d.fingerprint !== 'string'
  ) {
    return null;
  }
  return {
    alias: d.alias,
    ip: d.ip,
    port: d.port,
    protocol: d.protocol,
    fingerprint: d.fingerprint,
  };
}

/**
 * The saved device as a new discovery finds it, by fingerprint, when its address, port, protocol
 * or name moved; null when it is not found or nothing moved. A receiver keeps its certificate but
 * not its address: on the tablet, a Mac saved at one DHCP address was sent to there after it got
 * another, and every send read «not reachable» (#98).
 */
export function movedDevice(saved: Device | null, found: Device[]): Device | null {
  const now = saved && found.find(each => each.fingerprint === saved.fingerprint);
  if (!saved || !now) {
    return null;
  }
  return now.alias === saved.alias && sameAddress(now, saved)
    ? null
    : readDevice(now);
}

/**
 * The settings once a search finds the last pick or a saved device, by its fingerprint, under a new
 * alias (#98): it takes the current name and address, so the next send, its saved list (#670) and
 * «Sends go to …» show the receiver as it is named now, and the new alias is pinned to the same
 * fingerprint. A saved device keeps its place in the list; a renamed last pick is the first saved
 * device. Null when nothing was renamed. A new alias already pinned to another receiver is never
 * taken over, and the old alias keeps its pin.
 */
export function renamed(settings: Settings, found: Device[]): Settings | null {
  let pins = settings.pins;
  const current = (old: Device | null): Device | null => {
    const now = old && found.find(each => each.fingerprint === old.fingerprint);
    if (!old || !now || now.alias === old.alias || checkPin({...settings, pins}, now) === 'changed') {
      return null;
    }
    const device = readDevice(now);
    if (device !== null) {
      pins = {...pins, [device.alias]: device.fingerprint};
    }
    return device;
  };
  const last = current(settings.last);
  let changed = last !== null;
  const saved = settings.saved.map(old => {
    const device = current(old);
    changed = changed || device !== null;
    return device ?? old;
  });
  if (!changed) {
    return null;
  }
  return last === null ? {...settings, pins, saved} : remember({...settings, pins, saved}, last);
}

/** True when two receivers are reached the same way: address, port and protocol. */
export function sameAddress(a: Device, b: Device): boolean {
  return a.ip === b.ip && a.port === b.port && a.protocol === b.protocol;
}

/**
 * The saved settings; a missing or unreadable file gives a new fingerprint, no pin and no last
 * pick. A file from before #307, with one chosen `device`, keeps it as the last pick and its pin.
 */
export async function loadSettings(
  native: Relay,
  pluginDir: () => Promise<Result<string>> = getPluginDirPath,
  random: () => number = Math.random,
): Promise<Settings> {
  const dir = await pluginDir();
  const read = dir.ok ? await native.readText(settingsPath(dir.value)) : dir;
  let parsed: Record<string, unknown> = {};
  if (read.ok && read.value !== null) {
    try {
      const value = JSON.parse(read.value);
      if (value !== null && typeof value === 'object') {
        parsed = value;
      }
    } catch {
      // An unreadable file is a fresh start.
    }
  }
  const fingerprint =
    typeof parsed.fingerprint === 'string' && parsed.fingerprint.length > 0
      ? parsed.fingerprint
      : newFingerprint(random);
  const pins = readPins(parsed.pins);
  const last = readDevice('last' in parsed ? parsed.last : parsed.device);
  if (last !== null && !('pins' in parsed)) {
    pins[last.alias] = last.fingerprint;
  }
  return {fingerprint, pins, last, saved: readSaved(parsed.saved, last), background: typeof parsed.background === 'boolean' ? parsed.background : BACKGROUND_DEFAULT, deleteRefused: parsed.deleteRefused === true, insertPicture: readSwitch(parsed.insertPicture), insertPage: readSwitch(parsed.insertPage), addPageToNote: readSwitch(parsed.addPageToNote)};
}

/** A stored insert switch; a missing or broken value reads as the default. */
function readSwitch(value: unknown): boolean {
  return typeof value === 'boolean' ? value : INSERT_DEFAULT;
}

export async function saveSettings(
  native: Relay,
  settings: Settings,
  pluginDir: () => Promise<Result<string>> = getPluginDirPath,
): Promise<boolean> {
  const dir = await pluginDir();
  if (!dir.ok) {
    return false;
  }
  const written = await native.writeText(
    settingsPath(dir.value),
    JSON.stringify(settings, null, 2),
  );
  return written.ok;
}

/**
 * Who we are on a send: what we announce, and the folder of the certificate that proves it, our
 * TLS client certificate (#98); null when the identity cannot be read.
 */
export type Self = Sender & {identityFolder: string | null};

/**
 * Our identity to a receiver: the receive half's certificate (#49), so the tablet is one
 * LocalSend device both ways, and its folder, for the client certificate (#98); the saved
 * fingerprint, with no certificate, only while the identity cannot be read.
 */
export async function ownIdentity(
  native: Relay,
  settings: Settings,
  pluginDir: () => Promise<Result<string>> = getPluginDirPath,
): Promise<Omit<Self, 'alias'>> {
  const dir = await pluginDir();
  if (dir.ok) {
    const identity = await native.identity(dir.value);
    if (identity.ok) {
      return {fingerprint: identity.value, identityFolder: dir.value};
    }
  }
  return {fingerprint: settings.fingerprint, identityFolder: null};
}

/** Our fingerprint alone, for the announce of the Settings view's search. */
export async function ownFingerprint(
  native: Relay,
  settings: Settings,
  pluginDir: () => Promise<Result<string>> = getPluginDirPath,
): Promise<string> {
  return (await ownIdentity(native, settings, pluginDir)).fingerprint;
}
