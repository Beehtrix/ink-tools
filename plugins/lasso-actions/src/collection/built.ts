/**
 * Whether this build has Collection (#671): it is left out of the default build, as Handwriting
 * Language's floating button is (#617). `bash buildPlugin.sh --collection` or `LASSO_COLLECTION=1`
 * builds it in: metro.config.js then bundles `built.on.ts` in this file's place. Its code and tests stay.
 */
export const COLLECTION_BUILT: boolean = false;
