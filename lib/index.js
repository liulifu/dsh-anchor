//#region lib/types/index.js
/** Host loader entry for the browser-only Anchor plugin. */
/**
 * Host half is intentionally empty. Registering the "anchor" settings
 * namespace would require importing @deepseek-ai/dsh-settings and
 * @deepseek-ai/schemastery, but this plugin is installed as a `link:`
 * dependency whose real path (D:\deepseekharness\anchor) has no node_modules
 * — Node ESM resolution fails with ERR_MODULE_NOT_FOUND and the whole
 * profile boot fails loud. The client card still registers into the keyed
 * `settings.plugin.item` slot with `key: "anchor"`; without a host-side
 * namespace it simply is not enumerated by the Plugins page (the minimap
 * itself never depended on the card).
 */
function apply() {}
//#endregion
export { apply };
