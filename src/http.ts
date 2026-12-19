/**
 * Small fetch helper used by both registry polling and the doctor's optional
 * npm lookup. Every request is bounded by a timeout and a response size limit.
 */
export async function fetchJson(
  url: string,
  timeoutMs: number,
  maxBytes = 5_000_000,
): Promise<unknown> {
  if (typeof fetch !== 'function') {
    throw new Error('当前环境不支持 fetch')
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  ;(timer as unknown as { unref?: () => void }).unref?.()

  try {
    const response = await fetch(url, {
      headers: {
        accept: 'application/json',
        'user-agent': 'dsh-plugin-guardian-pro/0.1.0',
      },
      redirect: 'follow',
      signal: controller.signal,
    })
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} ${response.statusText}`.trim())
    }
    const text = await response.text()
    if (Buffer.byteLength(text, 'utf8') > maxBytes) {
      throw new Error(`响应超过 ${Math.round(maxBytes / 1_000_000)}MB 上限`)
    }
    try {
      return JSON.parse(text) as unknown
    } catch {
      throw new Error('响应不是合法 JSON')
    }
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error(`请求超时（${timeoutMs}ms）`)
    }
    throw error instanceof Error ? error : new Error(String(error))
  } finally {
    clearTimeout(timer)
  }
}
