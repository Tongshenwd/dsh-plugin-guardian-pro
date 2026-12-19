import { isRecord, type JsonObject } from './profile'

export interface DshBundleInspection {
  present: boolean
  valid: boolean
  /** Declared patch entrypoints, relative to the package directory. */
  patchRefs: string[]
  reason: string
}

function nonEmptyString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

/**
 * A valid dsh.bundle declaration is either a non-empty string, or an object
 * whose `patch` is a non-empty string / non-empty array of non-empty strings.
 * This mirrors the shapes observed in published DSH bundles; without a local
 * package directory we can only validate the declared shape.
 */
export function inspectDshBundle(manifest: JsonObject): DshBundleInspection {
  const dsh = isRecord(manifest.dsh) ? manifest.dsh : null
  if (!dsh || dsh.bundle === undefined || dsh.bundle === null) {
    return {
      present: false,
      valid: false,
      patchRefs: [],
      reason: 'package.json 缺少 dsh.bundle 字段',
    }
  }

  const bundle = dsh.bundle
  if (typeof bundle === 'string') {
    const ref = nonEmptyString(bundle)
    if (!ref) {
      return {
        present: true,
        valid: false,
        patchRefs: [],
        reason: 'dsh.bundle 是空字符串',
      }
    }
    return {
      present: true,
      valid: true,
      patchRefs: [ref],
      reason: `dsh.bundle 指定了 patch 文件 ${ref}`,
    }
  }

  if (!isRecord(bundle)) {
    return {
      present: true,
      valid: false,
      patchRefs: [],
      reason: 'dsh.bundle 必须是字符串或包含 patch 的对象',
    }
  }

  const patch = bundle.patch
  let refs: string[] = []
  if (typeof patch === 'string') {
    const ref = nonEmptyString(patch)
    if (!ref) {
      return {
        present: true,
        valid: false,
        patchRefs: [],
        reason: 'dsh.bundle.patch 是空字符串',
      }
    }
    refs = [ref]
  } else if (Array.isArray(patch)) {
    const invalid = patch.some((item) => !nonEmptyString(item))
    if (patch.length === 0 || invalid) {
      return {
        present: true,
        valid: false,
        patchRefs: [],
        reason: 'dsh.bundle.patch 必须是非空字符串数组',
      }
    }
    refs = patch.map((item) => (item as string).trim())
  } else {
    return {
      present: true,
      valid: false,
      patchRefs: [],
      reason: 'dsh.bundle.patch 必须是字符串或字符串数组',
    }
  }

  return {
    present: true,
    valid: true,
    patchRefs: refs,
    reason: `dsh.bundle.patch 声明了 ${refs.length} 个文件`,
  }
}

export interface DshDependencyInspection {
  found: boolean
  names: string[]
  reason: string
}

const DSH_PACKAGE_PATTERN = /^(?:@deepseek-ai\/|dsh(?:-|$)|deepseek-harness(?:-|$))/

/**
 * DSH-related packages are recognized in runtime dependency sections:
 * dependencies, peerDependencies and optionalDependencies. devDependencies are
 * deliberately excluded because they are not installed for consumers and would
 * create false positives in pre-install checks.
 */
export function inspectDshDependencies(manifest: JsonObject): DshDependencyInspection {
  const sections = ['dependencies', 'peerDependencies', 'optionalDependencies'] as const
  const found = new Set<string>()
  for (const section of sections) {
    const value = manifest[section]
    if (!isRecord(value)) continue
    for (const name of Object.keys(value)) {
      if (DSH_PACKAGE_PATTERN.test(name)) found.add(name)
    }
  }
  const names = [...found].sort()
  if (names.length === 0) {
    return {
      found: false,
      names: [],
      reason: 'dependencies / peerDependencies / optionalDependencies 中未找到 DSH 相关包',
    }
  }
  return {
    found: true,
    names,
    reason: `检测到 DSH 相关依赖: ${names.join(', ')}`,
  }
}

/**
 * Where a local/registry fingerprint may live. npm's dist.integrity is included
 * because it is available in npm registry metadata and exposed in package.json
 * for some published packages.
 */
export function readPackageFingerprint(manifest: JsonObject): string | null {
  const dsh = isRecord(manifest.dsh) ? manifest.dsh : null
  const bundle = dsh && isRecord(dsh.bundle) ? dsh.bundle : null
  const dist = isRecord(manifest.dist) ? manifest.dist : null
  const dshDist = dsh && isRecord(dsh.dist) ? dsh.dist : null

  const candidates: unknown[] = [
    manifest.signatureFingerprint,
    manifest.fingerprint,
    dsh?.signatureFingerprint,
    dsh?.fingerprint,
    bundle?.signatureFingerprint,
    dist?.integrity,
    dshDist?.integrity,
  ]
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim()) return candidate.trim()
  }
  return null
}
