/**
 * What makes the files and settings tier one plugin's (#142, #623): its folder in shared storage
 * and the name its native files module registers. picture-search's `PictureProfile` adds the
 * image module and the download User-Agent. Each
 * plugin sets its profile once, in the module its code imports this tier through
 * (`plugins/lasso-actions/src/profile.ts`), so two plugins in one host never share a folder or a module.
 */

export type PluginProfile = {
  /** The name the console log tags each line with, such as `Lookup`. */
  name: string;
  /** The plugin's folder under the shared root, such as `MyStyle/Lookup`. */
  folder: string;
  /** The React module name of the native file module, such as `LookupFiles`. */
  filesModule: string;
  /**
   * The build, the plugin's PluginConfig.json versionCode: the search cache keeps only this
   * build's answers, so an update searches again (#210).
   */
  build: string;
};

let current: PluginProfile | null = null;

/** Sets the plugin's profile; the plugin's entry into this tier calls it before any other call. */
export function setPluginProfile(profile: PluginProfile): void {
  current = profile;
}

/** The plugin's profile; throws when none was set, so no call reaches another plugin's files. */
export function pluginProfile(): PluginProfile {
  if (!current) {
    throw new Error(
      "plugin-files: no plugin profile; import the files tier through the plugin profile module"
    );
  }
  return current;
}

/** The profile's name, or null before one is set: the log works before the profile does. */
export function profileName(): string | null {
  return current ? current.name : null;
}
