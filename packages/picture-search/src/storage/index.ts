/**
 * The device tier (#142): plugin-files' files, settings and run log (#623), with the picture
 * calls of the file module, the image module and the picture profile, for every plugin that
 * inserts pictures. Unlike the search core it
 * calls the platform, so it has its own entry, `@ink-tools/picture-search/storage`; each
 * plugin imports it only through its profile module, which sets the PluginProfile first.
 */
export * from "@ink-tools/plugin-files";
export * from "./downloads";
export * from "./image";
export * from "./measures";
export * from "./picturePaths";
export * from "./pictureProfile";
