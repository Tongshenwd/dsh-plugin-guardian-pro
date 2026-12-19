import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type {
  SupportLink,
  SupportQrCode,
  SupportSource,
  SupportView,
} from '../shared/types'
import { PLUGIN_NAME } from './meta'

const PLUGIN_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

type UnknownRecord = Record<string, unknown>

function isRecord(value: unknown): value is UnknownRecord {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function parseLinks(value: unknown): SupportLink[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  const links: SupportLink[] = []
  for (const item of value) {
    if (!isRecord(item)) continue
    const label = text(item.label).trim()
    const url = text(item.url).trim()
    if (!label || !/^https?:\/\//i.test(url) || seen.has(url)) continue
    seen.add(url)
    links.push({ label, url })
  }
  return links
}

function parseQrCodes(value: unknown): SupportQrCode[] {
  if (!Array.isArray(value)) return []
  const codes: SupportQrCode[] = []
  for (const item of value) {
    if (!isRecord(item)) continue
    const label = text(item.label).trim()
    const image = text(item.image).trim()
    if (!label || !image) continue
    codes.push({ label, image })
  }
  return codes
}

function parseUsdc(value: unknown): string {
  const address = text(value).trim()
  // The dsh-tip-jar schema accepts a 0x-prefixed EVM address. Be permissive
  // when reading a hand-edited file, but never render obviously non-address
  // garbage as a payment address.
  return /^0x[0-9a-fA-F]{40}$/.test(address) ? address : ''
}

export function emptySupport(source: SupportSource, error: string | null): SupportView {
  return {
    source,
    pluginName: PLUGIN_NAME,
    alias: '插件作者',
    bio: '',
    privacyNote: '',
    fiat: [],
    qrCodes: [],
    usdc: '',
    subscriptions: [],
    configured: false,
    error,
  }
}

interface ParsedSponsors {
  view: SupportView
  /** True when sponsors.json contains a live plugin -> contributor mapping. */
  matched: boolean
}

/**
 * Turn a sponsors.json document into the narrow projection this plugin needs.
 * This deliberately duplicates the tiny amount of channel resolution done by
 * dsh-tip-jar so the fallback UI can work without that package at runtime.
 */
export function parseSponsors(value: unknown, source: SupportSource): ParsedSponsors {
  if (!isRecord(value)) {
    return {
      matched: false,
      view: emptySupport(source, 'sponsors.json 不是合法的 JSON 对象。'),
    }
  }
  const rawContributors = value.contributors
  const rawPlugins = value.plugins
  if (!Array.isArray(rawContributors) || !Array.isArray(rawPlugins)) {
    return {
      matched: false,
      view: emptySupport(source, 'sponsors.json 缺少 contributors 或 plugins 数组。'),
    }
  }

  const plugin = rawPlugins.find(
    (item): item is UnknownRecord => isRecord(item) && text(item.pluginId) === PLUGIN_NAME,
  )
  if (!plugin) {
    return {
      matched: false,
      view: emptySupport(
        source,
        `sponsors.json 中没有 pluginId=${PLUGIN_NAME} 的登记条目。`,
      ),
    }
  }

  const contributorId = text(plugin.contributorId).trim()
  const contributor = rawContributors.find(
    (item): item is UnknownRecord => isRecord(item) && text(item.id) === contributorId,
  )
  if (!contributor) {
    return {
      matched: false,
      view: emptySupport(
        source,
        `sponsors.json 中找不到 contributorId=${contributorId || '(空)'} 对应的贡献者。`,
      ),
    }
  }

  const tips = isRecord(contributor.tips) ? contributor.tips : {}
  const fiat = parseLinks(tips.fiat)
  const qrCodes = parseQrCodes(tips.qrCodes)
  const usdc = parseUsdc(tips.usdc)
  const subscriptions = parseLinks([
    ...(Array.isArray(tips.subscriptions) ? tips.subscriptions : []),
    ...(Array.isArray(contributor.subscriptions) ? contributor.subscriptions : []),
  ])

  return {
    matched: true,
    view: {
      source,
      pluginName: text(plugin.name).trim() || PLUGIN_NAME,
      alias: text(contributor.alias).trim() || '插件作者',
      bio: text(contributor.bio).trim(),
      privacyNote: text(value.privacyNote).trim(),
      fiat,
      qrCodes,
      usdc,
      subscriptions,
      configured: Boolean(usdc || fiat.length || qrCodes.length || subscriptions.length),
      error: null,
    },
  }
}

function supportCandidates(): Array<{ file: string; source: SupportSource }> {
  const candidates: Array<{ file: string; source: SupportSource }> = []
  const override = process.env.DSH_GUARDIAN_SPONSORS?.trim()
  if (override) candidates.push({ file: path.resolve(override), source: 'env' })
  // Installed via `link:` from a workspace, the real path of import.meta.url is
  // <workspace>/dsh-plugin-guardian/lib/index.js, so this finds the workspace
  // sponsors.json. In a published install it simply resolves beside node_modules
  // and is skipped when no file exists.
  candidates.push({ file: path.resolve(PLUGIN_ROOT, '..', 'sponsors.json'), source: 'workspace' })
  candidates.push({ file: path.resolve(process.cwd(), 'sponsors.json'), source: 'workspace' })
  candidates.push({ file: path.join(PLUGIN_ROOT, 'sponsors.json'), source: 'plugin' })

  const seen = new Set<string>()
  return candidates.filter((candidate) => {
    const resolved = path.resolve(candidate.file)
    if (seen.has(resolved)) return false
    seen.add(resolved)
    candidate.file = resolved
    return true
  })
}

/**
 * Read the first sponsors.json candidate that contains this plugin's entry.
 * Every filesystem/JSON failure is absorbed and surfaces as a readable error in
 * the returned SupportView instead of breaking the Host or the panel.
 */
export async function readSupportView(): Promise<SupportView> {
  let lastError: string | null = null
  let foundFileWithoutEntry = false
  for (const candidate of supportCandidates()) {
    let rawText: string
    try {
      rawText = await readFile(candidate.file, 'utf8')
    } catch (error) {
      const code = (error as NodeJS.ErrnoException | null)?.code
      if (code !== 'ENOENT') {
        lastError = `读取 ${path.basename(candidate.file)} 失败：${
          error instanceof Error ? error.message : String(error)
        }`
      }
      continue
    }

    let parsed: unknown
    try {
      parsed = JSON.parse(rawText) as unknown
    } catch (error) {
      lastError = `${path.basename(candidate.file)} 不是合法 JSON：${
        error instanceof Error ? error.message : String(error)
      }`
      continue
    }

    const result = parseSponsors(parsed, candidate.source)
    if (result.matched) return result.view
    if (isRecord(parsed) && Array.isArray(parsed.plugins) && Array.isArray(parsed.contributors)) {
      foundFileWithoutEntry = true
    }
    lastError = result.view.error
  }

  if (foundFileWithoutEntry) {
    return emptySupport('none', `sponsors.json 中没有 ${PLUGIN_NAME} 的打赏登记条目。`)
  }
  return emptySupport('none', lastError ?? '未找到可用的 sponsors.json。')
}
