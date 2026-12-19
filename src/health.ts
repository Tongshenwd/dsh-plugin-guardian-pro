import semver from 'semver'
import type {
  HealthView,
  PluginHealthView,
  RegistryState,
} from '../shared/types'
import type { GuardianContext } from './context'
import { inspectDshBundle, inspectDshDependencies, type DshBundleInspection, type DshDependencyInspection } from './inspect'
import { PLUGIN_NAME, PLUGIN_VERSION } from './meta'
import { loadProfile, type LoadedPlugin } from './profile'
import type { RegistrySnapshot, RegistryStore } from './registry'
import type { RegistryEntry } from '../shared/types'

export function registryState(snapshot: RegistrySnapshot): RegistryState {
  if (!snapshot.configured) return 'unconfigured'
  if (snapshot.sources.length === 0) return 'loading'
  const okCount = snapshot.sources.filter((source) => source.ok).length
  if (okCount === 0) return 'error'
  if (okCount < snapshot.sources.length) return 'partial'
  if (snapshot.entryCount === 0) return 'empty'
  return 'ready'
}

interface LocalFacts {
  bundle: DshBundleInspection | null
  dependencies: DshDependencyInspection | null
}

function localFacts(manifest: LoadedPlugin['manifest']): LocalFacts {
  if (!manifest) return { bundle: null, dependencies: null }
  return {
    bundle: inspectDshBundle(manifest),
    dependencies: inspectDshDependencies(manifest),
  }
}

function pluginHealth(
  plugin: LoadedPlugin,
  entry: RegistryEntry | undefined,
): PluginHealthView {
  const facts = localFacts(plugin.manifest)
  const version = plugin.version
  const range = entry ? semver.validRange(entry.versionRange) : null
  const inRange =
    range && version && semver.valid(version)
      ? semver.satisfies(version, range, { includePrerelease: true })
      : null

  let status: PluginHealthView['status']
  let reason: string

  if (!entry) {
    status = 'unknown'
    reason = 'registry 中没有该包的条目'
  } else if (!version) {
    status = 'unknown'
    reason = '无法确定当前插件版本'
  } else if (!semver.valid(version)) {
    status = 'unknown'
    reason = `当前版本 ${version} 不是合法的 semver`
  } else if (inRange === null) {
    status = 'unknown'
    reason = 'registry 条目的 versionRange 无法解析'
  } else if (!inRange) {
    status = 'incompatible'
    reason = `当前版本 ${version} 不在 registry 兼容范围 ${entry.versionRange} 内`
  } else if (!entry.dshBundleValid) {
    status = 'incompatible'
    reason = `版本在范围 ${entry.versionRange} 内，但 registry 标记 dsh.bundle 无效`
  } else if (!entry.hasDshDependency) {
    status = 'incompatible'
    reason = `版本在范围 ${entry.versionRange} 内，但 registry 标记缺少 DSH 相关依赖`
  } else {
    status = 'compatible'
    reason = `当前版本 ${version} 在 registry 兼容范围 ${entry.versionRange} 内`
  }

  return {
    packageName: plugin.packageName,
    version,
    status,
    reason,
    range: entry?.versionRange ?? null,
    lastVerifiedAt: entry?.lastVerifiedAt ?? null,
    updateAvailable: Boolean(entry && version && range && inRange === false),
    dshBundleValid: facts.bundle ? facts.bundle.valid : (entry?.dshBundleValid ?? null),
    hasDshDependency: facts.dependencies
      ? facts.dependencies.found
      : (entry?.hasDshDependency ?? null),
    source: plugin.manifest ? 'manifest' : 'name-only',
  }
}

/**
 * Build the single JSON payload used by the health panel. It never throws on
 * missing profile/registry data: those become empty states with a reason.
 */
export async function buildHealthView(
  ctx: GuardianContext,
  registry: RegistryStore,
): Promise<HealthView> {
  const snapshot = registry.snapshot()
  const profile = await loadProfile(ctx)
  const plugins = profile.plugins.map((plugin) =>
    pluginHealth(plugin, registry.findEntry(plugin.packageName, plugin.version ?? undefined)),
  )

  return {
    generatedAt: new Date().toISOString(),
    plugin: { name: PLUGIN_NAME, version: PLUGIN_VERSION },
    registry: {
      configured: snapshot.configured,
      state: registryState(snapshot),
      sources: snapshot.sources,
      entryCount: snapshot.entryCount,
      updatedAt: snapshot.updatedAt,
      refreshing: snapshot.refreshing,
    },
    profile: {
      name: profile.name,
      dir: profile.dir,
      source: profile.source,
      error: profile.error,
    },
    plugins,
    empty: {
      plugins: plugins.length === 0,
      registry: snapshot.entryCount === 0,
    },
  }
}
