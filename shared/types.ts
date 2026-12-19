/**
 * Shared wire types between the Host half and the Web Client half.
 * Keep this file free of runtime dependencies: the Web Client bundle imports it
 * only with `import type`, so it compiles to nothing in the browser.
 */

export type CompatibilityStatus = 'compatible' | 'incompatible' | 'unknown'

export type RegistryState =
  | 'unconfigured'
  | 'loading'
  | 'ready'
  | 'partial'
  | 'empty'
  | 'error'

export type ProfileSource = 'ctx' | 'env' | 'fallback' | 'none'

export interface RegistryEntry {
  packageName: string
  /** Semver range, for example ">=0.1.2-rc.1 <0.2.0". */
  versionRange: string
  dshBundleValid: boolean
  hasDshDependency: boolean
  signatureFingerprint?: string
  /** ISO timestamp supplied by the registry. */
  lastVerifiedAt: string
}

export interface RegistrySourceStatus {
  url: string
  ok: boolean
  fetchedAt: string | null
  entryCount: number
  error: string | null
  warning: string | null
}

export interface PluginHealthView {
  packageName: string
  version: string | null
  status: CompatibilityStatus
  reason: string
  /** The registry range that was matched, when any. */
  range: string | null
  lastVerifiedAt: string | null
  /** Per the request: the current version does not satisfy a known registry range. */
  updateAvailable: boolean
  dshBundleValid: boolean | null
  hasDshDependency: boolean | null
  /** Whether the package.json/dsh.bundle or dependency data came from a real manifest. */
  source: 'manifest' | 'name-only'
}

export interface SupportLink {
  label: string
  url: string
}

export interface SupportQrCode {
  label: string
  image: string
}

export type SupportSource = 'env' | 'workspace' | 'plugin' | 'none'

/**
 * Read-only projection of the sponsors.json entry for this plugin. The Host
 * resolves the file from the workspace/package and never touches payments; the
 * Web Client uses this only to render direct links or QR images.
 */
export interface SupportView {
  source: SupportSource
  pluginName: string
  alias: string
  bio: string
  privacyNote: string
  fiat: SupportLink[]
  qrCodes: SupportQrCode[]
  usdc: string
  subscriptions: SupportLink[]
  configured: boolean
  error: string | null
}

export interface HealthView {
  generatedAt: string
  plugin: {
    name: string
    version: string
  }
  registry: {
    configured: boolean
    state: RegistryState
    sources: RegistrySourceStatus[]
    entryCount: number
    updatedAt: string | null
    refreshing: boolean
  }
  profile: {
    name: string | null
    dir: string | null
    source: ProfileSource
    error: string | null
  }
  plugins: PluginHealthView[]
  empty: {
    plugins: boolean
    registry: boolean
  }
}
