import semver from 'semver'
import type {
  RegistryEntry,
  RegistrySourceStatus,
} from '../shared/types'
import type { GuardianConfig } from './config'
import { fetchJson } from './http'

type UnknownRecord = Record<string, unknown>

function isRecord(value: unknown): value is UnknownRecord {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function parseEntry(raw: unknown): RegistryEntry | null {
  if (!isRecord(raw)) return null

  const packageName = typeof raw.packageName === 'string' ? raw.packageName.trim() : ''
  const versionRange = typeof raw.versionRange === 'string' ? raw.versionRange.trim() : ''
  const dshBundleValid = raw.dshBundleValid
  const hasDshDependency = raw.hasDshDependency
  const lastVerifiedAt = typeof raw.lastVerifiedAt === 'string' ? raw.lastVerifiedAt.trim() : ''

  if (!packageName || !versionRange) return null
  if (typeof dshBundleValid !== 'boolean' || typeof hasDshDependency !== 'boolean') return null
  if (!semver.validRange(versionRange)) return null
  const verifiedTime = Date.parse(lastVerifiedAt)
  if (Number.isNaN(verifiedTime)) return null

  const fingerprint =
    typeof raw.signatureFingerprint === 'string' && raw.signatureFingerprint.trim()
      ? raw.signatureFingerprint.trim()
      : undefined

  return {
    packageName,
    versionRange,
    dshBundleValid,
    hasDshDependency,
    ...(fingerprint ? { signatureFingerprint: fingerprint } : {}),
    lastVerifiedAt: new Date(verifiedTime).toISOString(),
  }
}

function parsePayload(payload: unknown): { entries: RegistryEntry[]; invalid: number } {
  let list: unknown
  if (Array.isArray(payload)) {
    list = payload
  } else if (isRecord(payload)) {
    list = payload.entries ?? payload.packages ?? payload.plugins
  }
  if (!Array.isArray(list)) {
    throw new Error('registry JSON 必须是条目数组，或包含 entries/packages/plugins 数组')
  }

  const entries: RegistryEntry[] = []
  let invalid = 0
  for (const raw of list) {
    const entry = parseEntry(raw)
    if (entry) entries.push(entry)
    else invalid += 1
  }
  return { entries, invalid }
}

export interface RegistrySnapshot {
  configured: boolean
  sources: RegistrySourceStatus[]
  entryCount: number
  updatedAt: string | null
  refreshing: boolean
}

/**
 * In-memory trusted-index cache. A failed fetch contributes no entries (the
 * documented empty-state degradation) while a successful sibling source keeps
 * working; no network error is ever thrown out of start()/refresh().
 */
export class RegistryStore {
  readonly urls: string[]
  private entries: RegistryEntry[] = []
  private sources: RegistrySourceStatus[] = []
  private updatedAt: string | null = null
  private inflight: Promise<void> | null = null
  private timer: ReturnType<typeof setInterval> | null = null
  private disposed = false

  constructor(private readonly config: GuardianConfig) {
    this.urls = [...config.registryUrls]
  }

  start(): void {
    if (this.urls.length === 0) return
    this.disposed = false
    if (this.timer) {
      clearInterval(this.timer)
      this.timer = null
    }
    void this.refresh()
    this.timer = setInterval(() => {
      void this.refresh()
    }, this.config.refreshIntervalMs)
    ;(this.timer as unknown as { unref?: () => void }).unref?.()
  }

  dispose(): void {
    this.disposed = true
    if (this.timer) {
      clearInterval(this.timer)
      this.timer = null
    }
  }

  refresh(): Promise<void> {
    if (this.inflight) return this.inflight
    const run = this.doRefresh()
    this.inflight = run
    void run.then(
      () => {
        if (this.inflight === run) this.inflight = null
      },
      () => {
        if (this.inflight === run) this.inflight = null
      },
    )
    return run
  }

  private async doRefresh(): Promise<void> {
    const results = await Promise.all(
      this.urls.map(async (url) => {
        const fetchedAt = new Date().toISOString()
        try {
          const payload = await fetchJson(url, this.config.fetchTimeoutMs)
          const { entries, invalid } = parsePayload(payload)
          const warning =
            invalid > 0 ? `已跳过 ${invalid} 条格式无效的 registry 条目` : null
          return {
            entries,
            status: {
              url,
              ok: true,
              fetchedAt,
              entryCount: entries.length,
              error: null,
              warning,
            } satisfies RegistrySourceStatus,
          }
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error)
          console.warn(
            `[dsh-plugin-guardian-pro] registry 拉取失败，已降级为空来源: ${url} — ${message}`,
          )
          return {
            entries: [] as RegistryEntry[],
            status: {
              url,
              ok: false,
              fetchedAt,
              entryCount: 0,
              error: message,
              warning: null,
            } satisfies RegistrySourceStatus,
          }
        }
      }),
    )

    if (this.disposed) return
    this.entries = results.flatMap((result) => result.entries)
    this.sources = results.map((result) => result.status)
    this.updatedAt = new Date().toISOString()
  }

  snapshot(): RegistrySnapshot {
    return {
      configured: this.urls.length > 0,
      sources: this.sources.map((source) => ({ ...source })),
      entryCount: this.entries.length,
      updatedAt: this.updatedAt,
      refreshing: this.inflight !== null,
    }
  }

  /**
   * Choose the most recently verified entry. When a version is supplied, a
   * range that actually matches is preferred over a newer unrelated range.
   */
  findEntry(packageName: string, version?: string): RegistryEntry | undefined {
    const candidates = this.entries
      .filter((entry) => entry.packageName === packageName)
      .sort(
        (left, right) =>
          Date.parse(right.lastVerifiedAt) - Date.parse(left.lastVerifiedAt),
      )
    if (candidates.length === 0) return undefined

    if (version && semver.valid(version)) {
      const matching = candidates.find((entry) => {
        const range = semver.validRange(entry.versionRange)
        return range ? semver.satisfies(version, range, { includePrerelease: true }) : false
      })
      if (matching) return matching
    }
    return candidates[0]
  }

  hasEntry(packageName: string): boolean {
    return this.entries.some((entry) => entry.packageName === packageName)
  }
}
