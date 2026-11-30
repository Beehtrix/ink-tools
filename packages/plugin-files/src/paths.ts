/** The device's shared storage root, owned by sn-adapter (#101). */
import { SHARED_ROOT } from "@ink-tools/sn-adapter/official";
import { pluginProfile } from "./profile";

export { SHARED_ROOT };

/** `<root>/<the profile's folder>/<name>`, a folder or a file (brief section 6.6, #142). */
export function pluginPath(name: string, externalRoot = SHARED_ROOT): string {
  return `${externalRoot.replace(/\/+$/, "")}/${
    pluginProfile().folder
  }/${name}`;
}

/** A file name safe on the device: letters, digits, dot, dash and underscore only. */
export function safeFileName(name: string): string {
  return (
    name.replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "") || "file"
  );
}

/**
 * `<root>/<folder>/settings.json`, where builds before #22 kept the person's settings (#68): read
 * once to move them into the private folder, and the fallback when there is none (`settingsFile`).
 */
export function settingsPath(externalRoot = SHARED_ROOT): string {
  return pluginPath("settings.json", externalRoot);
}

