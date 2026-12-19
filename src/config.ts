export interface GuardianConfig {
  registryUrls: string[]
  fetchTimeoutMs: number
  refreshIntervalMs: number
}

export const DEFAULT_FETCH_TIMEOUT_MS = 8_000
export const DEFAULT_REFRESH_INTERVAL_MS = 15 * 60_000

function boundedNumber(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return Math.min(max, Math.max(min, Math.floor(value)))
}

/**
 * Read configuration defensively. A bad URL is dropped with a log line instead
 * of failing the whole plugin: an unreachable registry must never block loading.
 */
export function normalizeConfig(raw: unknown): GuardianConfig {
  const source =
    raw !== null && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const urlsInput = source.registryUrls
  const candidates =
    typeof urlsInput === 'string'
      ? [urlsInput]
      : Array.isArray(urlsInput)
        ? urlsInput
        : []

  const seen = new Set<string>()
  const registryUrls: string[] = []
  for (const candidate of candidates) {
    if (typeof candidate !== 'string') {
      console.warn('[dsh-plugin-guardian-pro] 忽略非字符串类型的 registry URL')
      continue
    }
    const trimmed = candidate.trim()
    if (!trimmed) continue
    try {
      const url = new URL(trimmed)
      if (url.protocol !== 'http:' && url.protocol !== 'https:') {
        console.warn(`[dsh-plugin-guardian-pro] 忽略非 http(s) registry URL: ${trimmed}`)
        continue
      }
      const normalized = url.toString()
      if (seen.has(normalized)) continue
      seen.add(normalized)
      registryUrls.push(normalized)
    } catch {
      console.warn(`[dsh-plugin-guardian-pro] 忽略无法解析的 registry URL: ${trimmed}`)
    }
  }

  return {
    registryUrls,
    fetchTimeoutMs: boundedNumber(
      source.fetchTimeoutMs,
      DEFAULT_FETCH_TIMEOUT_MS,
      1_000,
      60_000,
    ),
    refreshIntervalMs: boundedNumber(
      source.refreshIntervalMs,
      DEFAULT_REFRESH_INTERVAL_MS,
      15_000,
      24 * 60 * 60_000,
    ),
  }
}
