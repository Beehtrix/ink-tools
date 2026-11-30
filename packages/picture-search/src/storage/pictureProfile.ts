/**
 * The picture tools' part of a plugin's profile (#623): the image module's name and the download
 * User-Agent, beside plugin-files' `PluginProfile`. A picture plugin sets it with
 * `setPictureProfile`, which sets the `PluginProfile` too; a plugin with no pictures sets only that.
 */
import {setPluginProfile, type PluginProfile} from "@ink-tools/plugin-files";

export type PictureProfile = PluginProfile & {
  /** The React module name of the native image module, such as `Ink2PicImage`. */
  imageModule: string;
  /** The User-Agent of every download. */
  userAgent: string;
};

let current: PictureProfile | null = null;

/** Sets the plugin's whole profile; the picture plugin's entry calls it before any other call. */
export function setPictureProfile(profile: PictureProfile): void {
  setPluginProfile(profile);
  current = profile;
}

/** The picture profile; throws when none was set, as `pluginProfile` does. */
export function pictureProfile(): PictureProfile {
  if (!current) {
    throw new Error(
      "picture-search/storage: no picture profile; import the device tier through the plugin profile module"
    );
  }
  return current;
}
