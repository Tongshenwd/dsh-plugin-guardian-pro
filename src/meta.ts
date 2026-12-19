/**
 * Keep these values in sync with package.json. They are duplicated instead of
 * importing package.json so the host bundle stays a plain ESM module without
 * JSON import assertions. scripts/test.mjs asserts the versions match.
 */
export const PLUGIN_NAME = 'dsh-plugin-guardian-pro'
export const PLUGIN_VERSION = '0.1.0'
