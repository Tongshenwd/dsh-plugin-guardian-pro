import { access, readFile, stat } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import type { ProfileSource } from '../shared/types'
import { getService, type GuardianContext } from './context'

export type JsonObject = Record<string, unknown>

export interface ProfileLocation {
  name: string | null
  dir: string | null
  source: ProfileSource
}

export interface LoadedPlugin {
  packageName: string
  version: string | null
  manifest: JsonObject | null
  manifestPath: string | null
}

export interface ProfileSnapshot extends ProfileLocation {
  error: string | null
  plugins: LoadedPlugin[]
}

export interface LocalPackage {
  dir: string
  manifest: JsonObject
  manifestPath: string
}

export function isRecord(value: unknown): value is JsonObject {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export async function readPackageJsonAt(dir: string): Promise<LocalPackage> {
  const manifestPath = path.join(dir, 'package.json')
  const text = await readFile(manifestPath, 'utf8')
  let parsed: unknown
  try {
    parsed = JSON.parse(text) as unknown
  } catch {
    throw new Error(`无法解析 ${manifestPath}（不是合法 JSON）`)
  }
  if (!isRecord(parsed)) {
    throw new Error(`${manifestPath} 必须是 JSON 对象`)
  }
  return { dir, manifest: parsed, manifestPath }
}

/**
 * Resolve a local package from a directory or a direct package.json path.
 * Used by plugin_doctor so a relative path keeps working from the session cwd.
 */
export async function resolveLocalPackage(inputPath: string): Promise<LocalPackage> {
  const absolute = path.resolve(inputPath)
  let info: Awaited<ReturnType<typeof stat>>
  try {
    info = await stat(absolute)
  } catch {
    throw new Error(`路径不存在: ${absolute}`)
  }
  if (info.isFile()) {
    if (path.basename(absolute) !== 'package.json') {
      throw new Error(`路径必须是包目录或 package.json: ${absolute}`)
    }
    const dir = path.dirname(absolute)
    const text = await readFile(absolute, 'utf8')
    let parsed: unknown
    try {
      parsed = JSON.parse(text) as unknown
    } catch {
      throw new Error(`无法解析 ${absolute}（不是合法 JSON）`)
    }
    if (!isRecord(parsed)) throw new Error(`${absolute} 必须是 JSON 对象`)
    return { dir, manifest: parsed, manifestPath: absolute }
  }
  if (!info.isDirectory()) {
    throw new Error(`路径不是目录: ${absolute}`)
  }
  return readPackageJsonAt(absolute)
}

/**
 * Preferred path: the launcher-provided `profileContext` service. Fallback:
 * DSH_PROFILE_DIR / DSH_PROFILE / DSH_HOME. The final desktop guess only wins
 * when that directory actually exists, so a non-profile CLI boot stays honest.
 */
export async function resolveProfile(ctx: GuardianContext): Promise<ProfileLocation> {
  const contextProfile = getService<{ name?: unknown; dir?: unknown }>(ctx, 'profileContext')
  if (
    contextProfile &&
    typeof contextProfile.name === 'string' &&
    contextProfile.name &&
    typeof contextProfile.dir === 'string' &&
    contextProfile.dir
  ) {
    return { name: contextProfile.name, dir: contextProfile.dir, source: 'ctx' }
  }

  const envDir = process.env.DSH_PROFILE_DIR
  const envName = process.env.DSH_PROFILE
  if (envDir) {
    return {
      name: envName || path.basename(envDir),
      dir: envDir,
      source: 'env',
    }
  }
  if (envName) {
    const home = process.env.DSH_HOME || path.join(os.homedir(), '.dsh')
    return {
      name: envName,
      dir: path.join(home, 'profiles', envName),
      source: 'env',
    }
  }

  const home = process.env.DSH_HOME || path.join(os.homedir(), '.dsh')
  const guessed = path.join(home, 'profiles', 'desktop')
  try {
    await access(guessed)
    return { name: 'desktop', dir: guessed, source: 'fallback' }
  } catch {
    return { name: null, dir: null, source: 'none' }
  }
}

function readStringArray(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null
  const strings = value.filter((item): item is string => typeof item === 'string')
  return strings
}

/**
 * Approximate plugin-list extraction from cordis.patch.yml.
 * This is only a fallback when the profile package.json is unavailable or has
 * no dsh.profile.bundles. Names from @deepseek-ai/* are skipped (host bundles);
 * names without a resolvable package.json in this profile are discarded by the
 * caller, which keeps the approximation conservative.
 */
function parsePatchPackageNames(text: string): string[] {
  const names: string[] = []
  const seen = new Set<string>()
  for (const line of text.split(/\r?\n/)) {
    const match = /^\s*(?:-\s*)?name:\s*['"]?([^'"\s#]+)['"]?/.exec(line)
    if (!match) continue
    const name = match[1]
    if (!name || name.startsWith('@deepseek-ai/')) continue
    if (seen.has(name)) continue
    seen.add(name)
    names.push(name)
  }
  return names
}

function isCoreBundleName(name: string): boolean {
  return (
    name === '@deepseek-ai/dsh-base' ||
    name === '@deepseek-ai/dsh-web-app' ||
    name === '@deepseek-ai/dsh'
  )
}

function packageManifestPath(profileDir: string, packageName: string): string | null {
  const parts = packageName.split('/')
  if (
    parts.length === 0 ||
    parts.length > 2 ||
    parts.some(
      (part) =>
        !part || part === '.' || part === '..' || part.includes('\\') || part.includes('\0'),
    )
  ) {
    return null
  }
  return path.join(profileDir, 'node_modules', ...parts, 'package.json')
}

/**
 * Load the current profile's declared bundles and their package.json files.
 * The `dsh.profile.bundles` manifest is authoritative. If it is missing (or the
 * manifest cannot be read), cordis.patch.yml is used as the documented
 * fallback and only package names that resolve to an installed package are kept.
 */
export async function loadProfile(ctx: GuardianContext): Promise<ProfileSnapshot> {
  const location = await resolveProfile(ctx)
  const errors: string[] = []
  if (!location.dir) {
    return {
      ...location,
      error: '未找到当前 profile 目录（profileContext 与 DSH_PROFILE_DIR 均不可用）',
      plugins: [],
    }
  }

  const profileDir = location.dir
  let manifest: JsonObject | null = null
  try {
    manifest = (await readPackageJsonAt(profileDir)).manifest
  } catch (error) {
    errors.push(`读取 profile manifest 失败: ${errorMessage(error)}`)
  }

  let candidateNames: string[] = []
  let usedPatchFallback = false
  let manifestHasBundles = false
  if (manifest) {
    const dsh = isRecord(manifest.dsh) ? manifest.dsh : null
    const profileInfo = dsh && isRecord(dsh.profile) ? dsh.profile : null
    const bundles = readStringArray(profileInfo?.bundles)
    if (bundles !== null) {
      manifestHasBundles = true
      candidateNames = bundles
    } else {
      const dependencies = isRecord(manifest.dependencies)
        ? Object.keys(manifest.dependencies)
        : []
      if (dependencies.length > 0) {
        candidateNames = dependencies
        errors.push('profile manifest 缺少 dsh.profile.bundles，已降级使用 dependencies')
      }
    }
  }

  if (!manifestHasBundles && candidateNames.length === 0) {
    try {
      const patchText = await readFile(path.join(profileDir, 'cordis.patch.yml'), 'utf8')
      candidateNames = parsePatchPackageNames(patchText)
      usedPatchFallback = true
      if (candidateNames.length === 0) {
        errors.push('cordis.patch.yml 中未解析出插件包名')
      } else {
        errors.push('已降级使用 cordis.patch.yml 近似获取已加载插件列表')
      }
    } catch (error) {
      errors.push(`读取 cordis.patch.yml 失败: ${errorMessage(error)}`)
    }
  }

  const seen = new Set<string>()
  const plugins: LoadedPlugin[] = []
  for (const rawName of candidateNames) {
    const packageName = rawName.trim()
    if (!packageName || seen.has(packageName)) continue
    seen.add(packageName)
    if (isCoreBundleName(packageName)) continue

    const manifestPath = packageManifestPath(profileDir, packageName)
    let pluginManifest: JsonObject | null = null
    let resolvedPath: string | null = manifestPath
    if (manifestPath) {
      try {
        pluginManifest = (await readPackageJsonAt(path.dirname(manifestPath))).manifest
      } catch {
        pluginManifest = null
      }
    }
    if (!pluginManifest && usedPatchFallback) continue
    if (!pluginManifest) resolvedPath = null

    const version =
      pluginManifest && typeof pluginManifest.version === 'string'
        ? pluginManifest.version
        : null
    plugins.push({
      packageName,
      version,
      manifest: pluginManifest,
      manifestPath: resolvedPath,
    })
  }

  return {
    ...location,
    error: errors.length > 0 ? errors.join('；') : null,
    plugins,
  }
}

/** Find a package in the current profile's node_modules, if an invocation has one. */
export async function findInstalledPackage(
  ctx: GuardianContext,
  packageName: string,
): Promise<LocalPackage | null> {
  const location = await resolveProfile(ctx)
  if (!location.dir) return null
  const manifestPath = packageManifestPath(location.dir, packageName)
  if (!manifestPath) return null
  try {
    return await readPackageJsonAt(path.dirname(manifestPath))
  } catch {
    return null
  }
}
