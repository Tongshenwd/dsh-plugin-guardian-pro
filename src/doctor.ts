import { access } from 'node:fs/promises'
import path from 'node:path'
import semver from 'semver'
import type { RegistryEntry } from '../shared/types'
import type { GuardianConfig } from './config'
import type { GuardianContext } from './context'
import { fetchJson } from './http'
import {
  inspectDshBundle,
  inspectDshDependencies,
  readPackageFingerprint,
} from './inspect'
import {
  errorMessage,
  findInstalledPackage,
  isRecord,
  resolveLocalPackage,
  type JsonObject,
  type LocalPackage,
} from './profile'
import type { RegistryStore } from './registry'

export type DoctorCheckStatus = 'pass' | 'fail' | 'skip'
export type DoctorSource = 'local-path' | 'profile' | 'npm' | 'none'

export interface DoctorCheck {
  id: 'target' | 'dsh_bundle' | 'dsh_dependency' | 'registry_compatibility' | 'signature_fingerprint'
  title: string
  status: DoctorCheckStatus
  passed: boolean
  reason: string
}

export interface DoctorResult {
  passed: boolean
  packageName: string | null
  version: string | null
  source: DoctorSource
  checks: DoctorCheck[]
  summary: string
  registry: {
    configured: boolean
    matched: boolean
    range: string | null
    lastVerifiedAt: string | null
  }
}

interface ResolvedTarget {
  packageName: string
  version: string | null
  manifest: JsonObject
  dir: string | null
  source: Exclude<DoctorSource, 'none'>
}

function check(
  id: DoctorCheck['id'],
  title: string,
  status: DoctorCheckStatus,
  reason: string,
): DoctorCheck {
  return { id, title, status, passed: status === 'pass', reason }
}

function emptyResult(
  message: string,
  registryStore: RegistryStore,
  extra: Partial<Pick<DoctorResult, 'packageName' | 'version' | 'source'>> = {},
): DoctorResult {
  const snapshot = registryStore.snapshot()
  return {
    passed: false,
    packageName: extra.packageName ?? null,
    version: extra.version ?? null,
    source: extra.source ?? 'none',
    checks: [check('target', '目标解析', 'fail', message)],
    summary: `未执行体检：${message}`,
    registry: {
      configured: snapshot.configured,
      matched: false,
      range: null,
      lastVerifiedAt: null,
    },
  }
}

function targetFromPackage(
  name: string,
  manifest: JsonObject,
  dir: string | null,
  source: Exclude<DoctorSource, 'none'>,
): ResolvedTarget {
  const manifestName = typeof manifest.name === 'string' && manifest.name.trim()
    ? manifest.name.trim()
    : name
  const version = typeof manifest.version === 'string' && manifest.version.trim()
    ? manifest.version.trim()
    : null
  return { packageName: manifestName, version, manifest, dir, source }
}

function npmBaseUrl(packageName: string): string {
  return `https://registry.npmjs.org/${encodeURIComponent(packageName)}`
}

async function resolveNpmTarget(
  packageName: string,
  version: string | undefined,
  timeoutMs: number,
): Promise<ResolvedTarget> {
  if (version) {
    const range = semver.validRange(version)
    if (!range) throw new Error(`version 不是合法的 semver 版本或范围: ${version}`)
    if (!semver.valid(version)) {
      // A range: fetch the packument once and select the highest matching version.
      const packument = await fetchJson(npmBaseUrl(packageName), timeoutMs)
      if (!isRecord(packument) || !isRecord(packument.versions)) {
        throw new Error('npm packument 缺少 versions 字段')
      }
      const versions = Object.keys(packument.versions)
      const selected = semver.maxSatisfying(versions, range, { includePrerelease: true })
      if (!selected) throw new Error(`npm 上没有满足 ${version} 的版本`)
      const manifest = packument.versions[selected]
      if (!isRecord(manifest)) throw new Error('npm packument 中目标版本不是合法 manifest')
      return targetFromPackage(packageName, manifest, null, 'npm')
    }
    const manifest = await fetchJson(
      `${npmBaseUrl(packageName)}/${encodeURIComponent(version)}`,
      timeoutMs,
    )
    if (!isRecord(manifest)) throw new Error('npm 返回的版本 manifest 不是 JSON 对象')
    return targetFromPackage(packageName, manifest, null, 'npm')
  }

  const manifest = await fetchJson(`${npmBaseUrl(packageName)}/latest`, timeoutMs)
  if (!isRecord(manifest)) throw new Error('npm 返回的 latest manifest 不是 JSON 对象')
  return targetFromPackage(packageName, manifest, null, 'npm')
}

async function verifyPatchFiles(
  dir: string,
  refs: string[],
): Promise<{ ok: boolean; reason: string }> {
  const missing: string[] = []
  for (const ref of refs) {
    const target = path.resolve(dir, ref)
    const relative = path.relative(dir, target)
    if (relative.startsWith('..') || path.isAbsolute(relative)) {
      return { ok: false, reason: `dsh.bundle 引用了包目录之外的路径: ${ref}` }
    }
    try {
      await access(target)
    } catch {
      missing.push(ref)
    }
  }
  if (missing.length > 0) {
    return { ok: false, reason: `dsh.bundle.patch 指向的文件不存在: ${missing.join(', ')}` }
  }
  return { ok: true, reason: 'dsh.bundle 声明形态正确，且引用的 patch 文件存在' }
}

function entryFor(
  registry: RegistryStore,
  packageName: string,
  version: string | null,
): RegistryEntry | undefined {
  return registry.findEntry(packageName, version ?? undefined)
}

const DOCTOR_OUTPUT_SCHEMA = {
  type: 'object',
  additionalProperties: true,
} as const

const DOCTOR_PARAMETERS_SCHEMA = {
  type: 'object',
  description: '安装前结构校验。packageName 与 path 二选一。',
  properties: {
    packageName: {
      type: 'string',
      description: '要检查的 npm 包名（例如 dsh-some-plugin）。与 path 二选一。',
    },
    path: {
      type: 'string',
      description: '本地插件包目录或 package.json 路径（相对路径按当前会话工作目录解析）。与 packageName 二选一。',
    },
    version: {
      type: 'string',
      description: '可选的 semver 版本或范围，仅用于 packageName 模式；缺省时使用已安装版本或 npm latest。',
    },
  },
  additionalProperties: false,
} as const

function statusLabel(status: DoctorCheckStatus): string {
  if (status === 'pass') return '通过'
  if (status === 'fail') return '不通过'
  return '未检查'
}

function renderDoctorResult(
  _args: unknown,
  value: unknown,
): Array<{ type: 'text'; text: string }> {
  if (!isRecord(value) || !Array.isArray(value.checks)) {
    return [{ type: 'text', text: JSON.stringify(value, null, 2) }]
  }
  const result = value as unknown as DoctorResult
  const lines: string[] = [
    `## 插件安装前诊断：${result.passed ? '通过' : '不通过'}`,
    '',
    `- 包：${result.packageName ?? '未知'}`,
    `- 版本：${result.version ?? '未知'}`,
    `- 来源：${result.source}`,
    `- 摘要：${result.summary}`,
    '',
    '### 逐项检查',
  ]
  for (const item of result.checks) {
    lines.push(`- [${statusLabel(item.status)}] ${item.title} — ${item.reason}`)
  }
  if (result.registry?.matched) {
    lines.push(
      '',
      `- registry 范围：${result.registry.range ?? '未知'}`,
      `- registry 最近校验：${result.registry.lastVerifiedAt ?? '未知'}`,
    )
  }
  return [{ type: 'text', text: lines.join('\n') }]
}

export function createDoctorTool(
  ctx: GuardianContext,
  registry: RegistryStore,
  config: GuardianConfig,
): Record<string, unknown> {
  return {
    name: 'plugin_doctor',
    description:
      '安装前结构校验（pre-install structural validation）。在建议用户安装、启用或交付某个 DSH 插件包之前调用：检查目标包是否有合法的 dsh.bundle 声明、是否包含 DSH 相关依赖、当前版本是否落在 registry 的兼容 versionRange 内，并在可读取时比对 signatureFingerprint。返回“通过/不通过”和每一项检查的具体原因。本工具只做读取和诊断，不安装、不修改 profile。出现以下情况应调用：用户给了一个插件仓库或本地包路径、用户询问某个插件能不能装、或安装前需要先排除明显不可用的包。',
    parameters: DOCTOR_PARAMETERS_SCHEMA,
    output: {
      schema: DOCTOR_OUTPUT_SCHEMA,
      render: renderDoctorResult,
    },
    async execute(args: unknown): Promise<DoctorResult> {
      try {
        if (!isRecord(args)) {
          return emptyResult('参数必须是对象', registry)
        }
        const packageNameArg =
          typeof args.packageName === 'string' ? args.packageName.trim() : ''
        const pathArg = typeof args.path === 'string' ? args.path.trim() : ''
        const versionArg = typeof args.version === 'string' ? args.version.trim() : ''
        if (!packageNameArg && !pathArg) {
          return emptyResult('必须提供 packageName 或 path 之一', registry)
        }
        if (packageNameArg && pathArg) {
          return emptyResult('packageName 与 path 只能提供其中一个', registry)
        }

        let resolved: ResolvedTarget
        let targetReason: string
        try {
          if (pathArg) {
            const local: LocalPackage = await resolveLocalPackage(pathArg)
            resolved = targetFromPackage(
              typeof local.manifest.name === 'string' ? local.manifest.name : path.basename(local.dir),
              local.manifest,
              local.dir,
              'local-path',
            )
            targetReason = `已读取本地包 ${local.manifestPath}`
          } else {
            const installed = await findInstalledPackage(ctx, packageNameArg)
            const installedVersion =
              installed && typeof installed.manifest.version === 'string'
                ? installed.manifest.version
                : null
            let useInstalled = false
            if (installed) {
              if (!versionArg) {
                useInstalled = true
              } else if (semver.valid(versionArg)) {
                useInstalled = installedVersion === versionArg
              } else {
                const requestedRange = semver.validRange(versionArg)
                useInstalled = Boolean(
                  requestedRange &&
                    installedVersion &&
                    semver.satisfies(installedVersion, requestedRange, {
                      includePrerelease: true,
                    }),
                )
              }
            }
            if (installed && useInstalled) {
              resolved = targetFromPackage(
                packageNameArg,
                installed.manifest,
                installed.dir,
                'profile',
              )
              targetReason = `使用当前 profile 已安装的包 ${installed.manifestPath}`
            } else {
              resolved = await resolveNpmTarget(
                packageNameArg,
                versionArg || undefined,
                config.fetchTimeoutMs,
              )
              targetReason = `从 npm registry 读取 ${resolved.packageName}@${resolved.version ?? 'latest'} 的 manifest`
            }
          }
        } catch (error) {
          return emptyResult(`无法解析目标包：${errorMessage(error)}`, registry, {
            packageName: packageNameArg || null,
          })
        }

        const checks: DoctorCheck[] = [
          check('target', '目标解析', 'pass', targetReason),
        ]

        const bundle = inspectDshBundle(resolved.manifest)
        if (!bundle.valid) {
          checks.push(check('dsh_bundle', 'dsh.bundle 声明', 'fail', bundle.reason))
        } else if (resolved.dir) {
          const files = await verifyPatchFiles(resolved.dir, bundle.patchRefs)
          checks.push(
            check(
              'dsh_bundle',
              'dsh.bundle 声明',
              files.ok ? 'pass' : 'fail',
              files.reason,
            ),
          )
        } else {
          checks.push(
            check(
              'dsh_bundle',
              'dsh.bundle 声明',
              'pass',
              `${bundle.reason}（npm manifest 只校验声明形态，未下载包文件）`,
            ),
          )
        }

        const deps = inspectDshDependencies(resolved.manifest)
        checks.push(
          check(
            'dsh_dependency',
            'DSH 相关依赖',
            deps.found ? 'pass' : 'fail',
            deps.reason,
          ),
        )

        let snapshot = registry.snapshot()
        if (
          snapshot.configured &&
          (snapshot.sources.length === 0 || !snapshot.sources.some((source) => source.ok))
        ) {
          try {
            await registry.refresh()
          } catch {
            // Registry failures are absorbed by RegistryStore; reflect them below.
          }
          snapshot = registry.snapshot()
        }
        const entry = entryFor(registry, resolved.packageName, resolved.version)
        if (!snapshot.configured) {
          checks.push(
            check(
              'registry_compatibility',
              'registry 版本兼容范围',
              'skip',
              'registry 未配置，未进行版本范围检查',
            ),
          )
        } else if (snapshot.sources.length === 0 || !snapshot.sources.some((source) => source.ok)) {
          checks.push(
            check(
              'registry_compatibility',
              'registry 版本兼容范围',
              'skip',
              'registry 当前不可用或拉取失败，未进行版本范围检查',
            ),
          )
        } else if (!entry) {
          checks.push(
            check(
              'registry_compatibility',
              'registry 版本兼容范围',
              'skip',
              'registry 中没有该包的条目',
            ),
          )
        } else if (!resolved.version) {
          checks.push(
            check(
              'registry_compatibility',
              'registry 版本兼容范围',
              'skip',
              `registry 声明范围为 ${entry.versionRange}，但无法确定目标版本`,
            ),
          )
        } else if (!semver.valid(resolved.version)) {
          checks.push(
            check(
              'registry_compatibility',
              'registry 版本兼容范围',
              'skip',
              `目标版本 ${resolved.version} 不是合法的 semver`,
            ),
          )
        } else {
          const range = semver.validRange(entry.versionRange)
          if (!range) {
            checks.push(
              check(
                'registry_compatibility',
                'registry 版本兼容范围',
                'skip',
                `registry 中的 versionRange 无法解析: ${entry.versionRange}`,
              ),
            )
          } else {
            const matches = semver.satisfies(resolved.version, range, {
              includePrerelease: true,
            })
            checks.push(
              check(
                'registry_compatibility',
                'registry 版本兼容范围',
                matches ? 'pass' : 'fail',
                matches
                  ? `版本 ${resolved.version} 在兼容范围 ${entry.versionRange} 内`
                  : `版本 ${resolved.version} 不在兼容范围 ${entry.versionRange} 内`,
              ),
            )
          }
        }

        if (!entry?.signatureFingerprint) {
          checks.push(
            check(
              'signature_fingerprint',
              '签名指纹比对',
              'skip',
              'registry 条目没有提供 signatureFingerprint',
            ),
          )
        } else {
          const actual = readPackageFingerprint(resolved.manifest)
          if (!actual) {
            checks.push(
              check(
                'signature_fingerprint',
                '签名指纹比对',
                'skip',
                'registry 条目提供了指纹，但目标包未暴露可读取的指纹字段',
              ),
            )
          } else if (actual === entry.signatureFingerprint) {
            checks.push(
              check(
                'signature_fingerprint',
                '签名指纹比对',
                'pass',
                '目标包指纹与 registry 条目一致',
              ),
            )
          } else {
            checks.push(
              check(
                'signature_fingerprint',
                '签名指纹比对',
                'fail',
                `指纹不一致：registry=${entry.signatureFingerprint}，目标包=${actual}`,
              ),
            )
          }
        }

        const failed = checks.filter((item) => item.status === 'fail')
        const passed = failed.length === 0
        const skipped = checks.filter((item) => item.status === 'skip').length
        const summary = passed
          ? `通过（${checks.length - skipped}/${checks.length} 项通过，${skipped} 项未检查）`
          : `不通过（${failed.length} 项失败，${failed.map((item) => item.title).join('、')}）`

        return {
          passed,
          packageName: resolved.packageName,
          version: resolved.version,
          source: resolved.source,
          checks,
          summary,
          registry: {
            configured: snapshot.configured,
            matched: Boolean(entry),
            range: entry?.versionRange ?? null,
            lastVerifiedAt: entry?.lastVerifiedAt ?? null,
          },
        }
      } catch (error) {
        return emptyResult(`诊断过程出错：${errorMessage(error)}`, registry)
      }
    },
  }
}
