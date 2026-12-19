import * as React from 'react'
import { TipJarEmbed } from 'dsh-tip-jar/embed'
import type {
  CompatibilityStatus,
  HealthView,
  PluginHealthView,
  RegistrySourceStatus,
  SupportLink,
  SupportQrCode,
  SupportView,
} from '../shared/types'
import sponsorsData from '../sponsors.json'

export const name = 'dsh-plugin-guardian-pro'

/**
 * Client-side Cordis services are deliberately resolved through ctx.get instead
 * of a long static inject list, because sidebar-right is an optional surface in
 * older DSH releases. `slots` is the only hard dependency.
 */
export const inject = ['slots']

const PLUGIN_ID = 'dsh-plugin-guardian-pro'
const PLUGIN_NAME = 'DSH Plugin Guardian Pro'
const TAB_ID = `${PLUGIN_ID}/health`
const TAB_KIND = 'plugin-guardian'
const STATE_PATH = 'plugin-guardian/state'
const REFRESH_PATH = 'plugin-guardian/state/refresh'
const SUPPORT_PATH = 'plugin-guardian/support'
const HEADER_SLOT = 'conversation.session.header.utilities'
const SIDEBAR_TAB_SLOT = 'sidebar.right.pane.tab'

interface SlotsService {
  inject(name: string, callback: () => unknown): unknown
  register(
    meta: Record<string, unknown>,
    component: (props?: Record<string, unknown>) => React.ReactNode,
  ): unknown
}

interface SidebarRightTabsService {
  register(definition: Record<string, unknown>): unknown
}

interface SidebarRightService {
  openTab(kind: string): unknown
}

interface RemoteNamespaceLike {
  service?: unknown
}

interface RemoteLike {
  namespaces?: {
    get?: (name: string) => RemoteNamespaceLike | undefined
  }
}

interface ClientContextLike {
  slots?: SlotsService
  get?: (name: string) => unknown
  effect?: (execute: () => void | (() => void), label?: string) => unknown
  remote?: RemoteLike
}

interface SponsorsFile {
  privacyNote?: string
  contributors?: Array<{
    id: string
    alias: string
    bio?: string
    subscriptions?: SupportLink[]
    tips?: {
      fiat?: SupportLink[]
      qrCodes?: SupportQrCode[]
      usdc?: string
      subscriptions?: SupportLink[]
    }
  }>
  plugins?: Array<{
    pluginId: string
    name?: string
    contributorId: string
  }>
}

const SPONSORS = sponsorsData as unknown as SponsorsFile

/**
 * The same helper shape used by DSH's own Web plugins: resolve against the
 * document base (the desktop shell can use a non-http scheme), then fetch the
 * resulting path on the current origin. We keep the full URL's pathname so the
 * host's exact webServer route matches in both desktop and browser shells.
 */
function apiUrl(path: string): string {
  const relative = path.replace(/^\/+/, '')
  try {
    if (typeof document !== 'undefined' && document.baseURI) {
      return new URL(relative, document.baseURI).pathname
    }
  } catch {
    // Fall through to an origin-relative path.
  }
  return `/${relative}`
}

const STATE_URL = apiUrl(STATE_PATH)
const REFRESH_URL = apiUrl(REFRESH_PATH)
const SUPPORT_URL = apiUrl(SUPPORT_PATH)

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function toDisposer(value: unknown): () => void {
  if (typeof value === 'function') return value as () => void
  if (value !== null && typeof value === 'object') {
    const candidate = (value as { dispose?: unknown }).dispose
    if (typeof candidate === 'function') return () => candidate.call(value)
  }
  return () => undefined
}

function applyEffect(
  ctx: ClientContextLike,
  execute: () => void | (() => void),
  label: string,
): void {
  if (typeof ctx.effect === 'function') {
    try {
      ctx.effect(execute, label)
      return
    } catch (error) {
      console.warn(
        `[dsh-plugin-guardian-pro] 客户端 ctx.effect 注册失败（${label}），改为直接执行: ${errorMessage(error)}`,
      )
    }
  }
  execute()
}

function isHealthView(value: unknown): value is HealthView {
  if (value === null || typeof value !== 'object') return false
  const candidate = value as Partial<HealthView>
  return (
    typeof candidate.generatedAt === 'string' &&
    Array.isArray(candidate.plugins) &&
    candidate.registry !== null &&
    typeof candidate.registry === 'object' &&
    candidate.profile !== null &&
    typeof candidate.profile === 'object'
  )
}

function isSupportView(value: unknown): value is SupportView {
  if (value === null || typeof value !== 'object') return false
  const candidate = value as Partial<SupportView>
  return (
    typeof candidate.alias === 'string' &&
    Array.isArray(candidate.fiat) &&
    Array.isArray(candidate.qrCodes) &&
    Array.isArray(candidate.subscriptions) &&
    typeof candidate.usdc === 'string' &&
    typeof candidate.configured === 'boolean' &&
    (candidate.error === null || typeof candidate.error === 'string')
  )
}

async function requestJson(
  url: string,
  method: 'GET' | 'POST',
  label: string,
): Promise<unknown> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), 12_000)
  try {
    const response = await fetch(url, {
      method,
      headers: { accept: 'application/json' },
      cache: 'no-store',
      signal: controller.signal,
    })
    const text = await response.text()
    let payload: unknown
    try {
      payload = JSON.parse(text) as unknown
    } catch {
      throw new Error(`HTTP ${response.status}：响应不是 JSON`)
    }
    if (!response.ok) {
      const message =
        payload !== null &&
        typeof payload === 'object' &&
        typeof (payload as { error?: unknown }).error === 'string'
          ? (payload as { error: string }).error
          : `HTTP ${response.status}`
      throw new Error(message)
    }
    return payload
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error(`请求${label}超时`)
    }
    throw error instanceof Error ? error : new Error(String(error))
  } finally {
    window.clearTimeout(timer)
  }
}

async function requestHealth(url: string, method: 'GET' | 'POST'): Promise<HealthView> {
  const payload = await requestJson(url, method, '健康面板数据')
  if (!isHealthView(payload)) {
    throw new Error('健康面板接口返回了意外结构')
  }
  return payload
}

async function requestSupport(url: string): Promise<SupportView> {
  const payload = await requestJson(url, 'GET', '打赏入口配置')
  if (!isSupportView(payload)) {
    throw new Error('打赏入口接口返回了意外结构')
  }
  return payload
}

function formatTime(value: string | null): string {
  if (!value) return '未知'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  try {
    return date.toLocaleString('zh-CN', { hour12: false })
  } catch {
    return value
  }
}

function textValue(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function uniqueLinks(value: unknown): SupportLink[] {
  if (!Array.isArray(value)) return []
  const links: SupportLink[] = []
  const seen = new Set<string>()
  for (const item of value) {
    if (item === null || typeof item !== 'object') continue
    const label = textValue((item as { label?: unknown }).label)
    const url = textValue((item as { url?: unknown }).url)
    if (!label || !/^https?:\/\//i.test(url) || seen.has(url)) continue
    seen.add(url)
    links.push({ label, url })
  }
  return links
}

function uniqueQrCodes(value: unknown): SupportQrCode[] {
  if (!Array.isArray(value)) return []
  const codes: SupportQrCode[] = []
  for (const item of value) {
    if (item === null || typeof item !== 'object') continue
    const label = textValue((item as { label?: unknown }).label)
    const image = textValue((item as { image?: unknown }).image)
    if (!label || !image) continue
    codes.push({ label, image })
  }
  return codes
}

/**
 * Build the same SupportView shape from the JSON snapshot bundled at build
 * time. This is only the last-resort fallback when the Host support route is
 * unreachable (older Host build or a transient network error). The live route
 * reads the workspace sponsors.json so edits do not require rebuilding.
 */
function resolveBundledSupport(): SupportView {
  const plugins = Array.isArray(SPONSORS.plugins) ? SPONSORS.plugins : []
  const plugin = plugins.find((item) => item && item.pluginId === PLUGIN_ID)
  const contributors = Array.isArray(SPONSORS.contributors) ? SPONSORS.contributors : []
  const contributor = plugin
    ? contributors.find((item) => item && item.id === plugin.contributorId)
    : undefined
  const tips = contributor && contributor.tips ? contributor.tips : {}
  const fiat = uniqueLinks(tips.fiat)
  const qrCodes = uniqueQrCodes(tips.qrCodes)
  const usdc = textValue(tips.usdc).trim()
  const subscriptions = uniqueLinks([
    ...(Array.isArray(tips.subscriptions) ? tips.subscriptions : []),
    ...(Array.isArray(contributor?.subscriptions) ? contributor.subscriptions : []),
  ])
  return {
    source: 'plugin',
    pluginName: plugin && textValue(plugin.name) ? textValue(plugin.name) : PLUGIN_NAME,
    alias: contributor && textValue(contributor.alias) ? textValue(contributor.alias) : '插件作者',
    bio: contributor ? textValue(contributor.bio) : '',
    privacyNote: textValue(SPONSORS.privacyNote),
    fiat,
    qrCodes,
    usdc,
    subscriptions,
    configured: Boolean(fiat.length || qrCodes.length || usdc || subscriptions.length),
    error: plugin && contributor ? null : '内置 sponsors.json 中没有本插件的登记条目。',
  }
}

const BUNDLED_SUPPORT = resolveBundledSupport()

const statusTheme: Record<
  CompatibilityStatus,
  { label: string; color: string; background: string; border: string }
> = {
  compatible: {
    label: '兼容',
    color: '#2da44e',
    background: 'rgba(46, 160, 67, 0.14)',
    border: 'rgba(46, 160, 67, 0.35)',
  },
  incompatible: {
    label: '不兼容',
    color: '#d1242f',
    background: 'rgba(209, 36, 47, 0.13)',
    border: 'rgba(209, 36, 47, 0.35)',
  },
  unknown: {
    label: '未知',
    color: '#bf8700',
    background: 'rgba(191, 135, 0, 0.14)',
    border: 'rgba(191, 135, 0, 0.35)',
  },
}

const ui: Record<string, React.CSSProperties> = {
  root: {
    boxSizing: 'border-box',
    width: '100%',
    minWidth: 0,
    padding: '14px 14px 22px',
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 12.5,
    lineHeight: 1.5,
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  titleRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    minWidth: 0,
  },
  titleIcon: {
    width: 28,
    height: 28,
    borderRadius: 9,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#4f8cff',
    background: 'rgba(79, 140, 255, 0.13)',
    flex: '0 0 auto',
  },
  title: {
    margin: 0,
    fontSize: 16,
    lineHeight: 1.25,
    fontWeight: 700,
    letterSpacing: 0.1,
  },
  button: {
    border: '1px solid rgba(127, 127, 127, 0.35)',
    background: 'rgba(127, 127, 127, 0.06)',
    color: 'inherit',
    borderRadius: 8,
    padding: '5px 10px',
    fontFamily: 'inherit',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  },
  headerButton: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    border: '1px solid rgba(127, 127, 127, 0.28)',
    background: 'transparent',
    color: 'inherit',
    borderRadius: 8,
    padding: '4px 9px',
    fontFamily: 'inherit',
    fontSize: 12,
    lineHeight: 1.2,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  },
  muted: {
    opacity: 0.72,
    fontSize: 11.5,
    lineHeight: 1.45,
    overflowWrap: 'anywhere',
  },
  metaLine: {
    opacity: 0.62,
    fontSize: 11,
    lineHeight: 1.45,
    overflowWrap: 'anywhere',
  },
  summaryGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    gap: 8,
  },
  summaryCard: {
    minWidth: 0,
    border: '1px solid rgba(127, 127, 127, 0.22)',
    borderRadius: 10,
    padding: '8px 9px',
    background: 'rgba(127, 127, 127, 0.06)',
    display: 'flex',
    flexDirection: 'column',
    gap: 1,
  },
  summaryNumber: {
    fontSize: 20,
    lineHeight: 1.15,
    fontWeight: 700,
    fontVariantNumeric: 'tabular-nums',
  },
  summaryLabel: {
    fontSize: 11,
    opacity: 0.75,
  },
  section: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    minWidth: 0,
  },
  sectionTitle: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 12,
    fontWeight: 700,
    letterSpacing: 0.2,
    opacity: 0.9,
  },
  count: {
    fontWeight: 500,
    opacity: 0.6,
    fontVariantNumeric: 'tabular-nums',
  },
  card: {
    boxSizing: 'border-box',
    minWidth: 0,
    border: '1px solid rgba(127, 127, 127, 0.22)',
    borderRadius: 10,
    padding: '10px 11px',
    background: 'rgba(127, 127, 127, 0.06)',
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
  },
  empty: {
    borderStyle: 'dashed',
    background: 'rgba(127, 127, 127, 0.03)',
  },
  emptyTitle: {
    fontWeight: 700,
    fontSize: 12.5,
  },
  emptyText: {
    opacity: 0.75,
    fontSize: 11.5,
    lineHeight: 1.5,
  },
  pluginHead: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  pluginName: {
    minWidth: 0,
    fontSize: 12.5,
    fontWeight: 700,
    overflowWrap: 'anywhere',
  },
  badge: {
    display: 'inline-flex',
    alignItems: 'center',
    border: '1px solid transparent',
    borderRadius: 999,
    padding: '1px 7px',
    fontSize: 11,
    lineHeight: 1.5,
    fontWeight: 600,
    whiteSpace: 'nowrap',
    flex: '0 0 auto',
  },
  updateBadge: {
    marginLeft: 6,
    color: '#4f8cff',
    background: 'rgba(79, 140, 255, 0.12)',
    borderColor: 'rgba(79, 140, 255, 0.32)',
  },
  reason: {
    fontSize: 11.5,
    lineHeight: 1.45,
    opacity: 0.86,
    overflowWrap: 'anywhere',
  },
  kv: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: 10,
    fontSize: 11,
    lineHeight: 1.45,
    opacity: 0.8,
  },
  kvValue: {
    textAlign: 'right',
    minWidth: 0,
    overflowWrap: 'anywhere',
    fontVariantNumeric: 'tabular-nums',
  },
  code: {
    margin: 0,
    padding: '8px 10px',
    borderRadius: 8,
    background: 'rgba(127, 127, 127, 0.1)',
    fontSize: 10.5,
    lineHeight: 1.55,
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere',
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
  },
  details: {
    marginTop: 2,
    fontSize: 11,
    opacity: 0.85,
  },
  sourceRow: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 7,
    padding: '5px 0',
    borderTop: '1px solid rgba(127, 127, 127, 0.15)',
    minWidth: 0,
  },
  sourceUrl: {
    fontSize: 11,
    lineHeight: 1.4,
    overflowWrap: 'anywhere',
  },
  notice: {
    border: '1px solid transparent',
    borderRadius: 9,
    padding: '8px 10px',
    fontSize: 11.5,
    lineHeight: 1.45,
    overflowWrap: 'anywhere',
  },
  footer: {
    borderTop: '1px solid rgba(127, 127, 127, 0.16)',
    paddingTop: 10,
    marginTop: 2,
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  supportTitle: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 12.5,
    fontWeight: 700,
  },
  supportBody: {
    fontSize: 11.5,
    lineHeight: 1.55,
    opacity: 0.78,
  },
  supportChannelLabel: {
    marginTop: 2,
    fontSize: 11,
    fontWeight: 600,
    opacity: 0.72,
  },
  addressRow: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 7,
    minWidth: 0,
  },
  addressCode: {
    minWidth: 0,
    padding: '3px 6px',
    borderRadius: 6,
    background: 'rgba(127, 127, 127, 0.12)',
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    fontSize: 10.5,
    lineHeight: 1.45,
    overflowWrap: 'anywhere',
  },
  linkRow: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 7,
  },
  linkButton: {
    display: 'inline-flex',
    alignItems: 'center',
    border: '1px solid rgba(79, 140, 255, 0.35)',
    background: 'rgba(79, 140, 255, 0.08)',
    color: 'inherit',
    textDecoration: 'none',
    borderRadius: 8,
    padding: '5px 9px',
    fontSize: 11.5,
    lineHeight: 1.35,
    fontWeight: 600,
    wordBreak: 'break-word',
  },
  qrGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))',
    gap: 8,
  },
  qrCard: {
    border: '1px solid rgba(127, 127, 127, 0.2)',
    borderRadius: 8,
    padding: 7,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 5,
    fontSize: 10.5,
    textAlign: 'center',
  },
  qrImage: {
    width: 80,
    height: 80,
    objectFit: 'contain',
    borderRadius: 4,
  },
  embedWrap: {
    marginTop: 2,
    minWidth: 0,
  },
}

function ShieldIcon(props: { size?: number }): React.ReactElement {
  const size = props.size ?? 18
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      style={{ display: 'block' }}
    >
      <path
        d="M12 3 20 6v6c0 4.5-3.2 7.8-8 10-4.8-2.2-8-5.5-8-10V6l8-3Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="m8.7 12 2.2 2.2 4.4-4.6"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function Notice(props: { tone: 'info' | 'warn' | 'error'; children: React.ReactNode }): React.ReactElement {
  const colors =
    props.tone === 'error'
      ? { border: 'rgba(209, 36, 47, 0.35)', background: 'rgba(209, 36, 47, 0.09)', color: '#d1242f' }
      : props.tone === 'warn'
        ? { border: 'rgba(191, 135, 0, 0.35)', background: 'rgba(191, 135, 0, 0.09)', color: '#bf8700' }
        : { border: 'rgba(79, 140, 255, 0.3)', background: 'rgba(79, 140, 255, 0.08)', color: 'inherit' }
  return (
    <div
      role={props.tone === 'error' ? 'alert' : 'status'}
      style={{ ...ui.notice, borderColor: colors.border, background: colors.background, color: colors.color }}
    >
      {props.children}
    </div>
  )
}

function EmptyBlock(props: { title: string; children: React.ReactNode }): React.ReactElement {
  return (
    <div style={{ ...ui.card, ...ui.empty }}>
      <div style={ui.emptyTitle}>{props.title}</div>
      <div style={ui.emptyText}>{props.children}</div>
    </div>
  )
}

function SourceRow(props: { source: RegistrySourceStatus }): React.ReactElement {
  const { source } = props
  return (
    <div style={ui.sourceRow}>
      <span
        aria-hidden="true"
        style={{ color: source.ok ? '#2da44e' : '#d1242f', fontWeight: 700, lineHeight: 1.5 }}
      >
        {source.ok ? '✓' : '✕'}
      </span>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={ui.sourceUrl}>{source.url}</div>
        <div style={ui.metaLine}>
          {source.ok
            ? `${source.entryCount} 条有效条目 · ${formatTime(source.fetchedAt)}`
            : source.error ?? '拉取失败'}
        </div>
        {source.warning ? <div style={ui.metaLine}>{source.warning}</div> : null}
      </div>
    </div>
  )
}

function RegistrySection(props: { view: HealthView }): React.ReactElement {
  const { view } = props
  const registry = view.registry

  if (registry.state === 'unconfigured') {
    return (
      <section style={ui.section}>
        <div style={ui.sectionTitle}>可信 registry 索引</div>
        <EmptyBlock title="尚未配置 registry">
          当前只进行本地结构检查，所有插件的兼容状态都会显示为“未知”。在 profile 的 cordis.patch.yml 中为
          dsh-plugin-guardian-pro 配置 registryUrls 后重启即可启用可信索引。
          <pre style={{ ...ui.code, marginTop: 7 }}>{`- id: dsh-plugin-guardian-pro
  config:
    registryUrls:
      - https://example.com/registry.json`}</pre>
        </EmptyBlock>
      </section>
    )
  }

  if (registry.state === 'loading') {
    return (
      <section style={ui.section}>
        <div style={ui.sectionTitle}>可信 registry 索引</div>
        <div style={ui.card}>
          <strong>正在拉取 registry 索引…</strong>
          <div style={ui.muted}>拉取失败会自动降级为空态，不会影响插件加载。</div>
        </div>
      </section>
    )
  }

  const okCount = registry.sources.filter((source) => source.ok).length
  const failures = registry.sources.length - okCount
  return (
    <section style={ui.section}>
      <div style={ui.sectionTitle}>
        可信 registry 索引
        <span style={ui.count}>· {registry.entryCount} 个条目</span>
      </div>
      <div style={ui.card}>
        {registry.state === 'error' ? (
          <Notice tone="warn">
            registry 拉取失败，已降级为空态。plugin_doctor 仍可完成本地结构检查，兼容范围检查会标记为未检查。
          </Notice>
        ) : null}
        {registry.state === 'partial' ? (
          <Notice tone="warn">
            部分 registry 来源失败（{okCount}/{registry.sources.length} 可用），其余来源的索引仍然生效。
          </Notice>
        ) : null}
        {registry.state === 'empty' ? (
          <Notice tone="info">registry 已返回，但没有解析出任何合法条目。</Notice>
        ) : null}
        {registry.state === 'ready' ? (
          <Notice tone="info">
            {okCount} 个来源、{registry.entryCount} 条可信条目已加载。
          </Notice>
        ) : null}
        {failures > 0 && registry.state !== 'error' ? (
          <div style={ui.muted}>有 {failures} 个来源拉取失败，详情见下方来源列表。</div>
        ) : null}
        <div style={ui.kv}>
          <span>最近拉取</span>
          <span style={ui.kvValue}>{formatTime(registry.updatedAt)}</span>
        </div>
        {registry.sources.length > 0 ? (
          <details style={ui.details}>
            <summary>查看 registry 来源（{registry.sources.length}）</summary>
            {registry.sources.map((source) => (
              <SourceRow key={source.url} source={source} />
            ))}
          </details>
        ) : null}
      </div>
    </section>
  )
}

function PluginCard(props: { plugin: PluginHealthView }): React.ReactElement {
  const { plugin } = props
  const theme = statusTheme[plugin.status]
  return (
    <div style={ui.card}>
      <div style={ui.pluginHead}>
        <div style={ui.pluginName} title={plugin.packageName}>
          {plugin.packageName}
        </div>
        <span
          style={{
            ...ui.badge,
            color: theme.color,
            background: theme.background,
            borderColor: theme.border,
          }}
        >
          {theme.label}
        </span>
      </div>
      <div style={ui.muted}>
        版本 {plugin.version ?? '未知'}
        {plugin.updateAvailable ? (
          <span style={{ ...ui.badge, ...ui.updateBadge }}>可能有更新</span>
        ) : null}
      </div>
      <div style={ui.reason}>{plugin.reason}</div>
      <div style={ui.kv}>
        <span>兼容范围</span>
        <span style={ui.kvValue}>{plugin.range ?? '未提供'}</span>
      </div>
      <div style={ui.kv}>
        <span>最近校验</span>
        <span style={ui.kvValue}>{formatTime(plugin.lastVerifiedAt)}</span>
      </div>
      {plugin.source === 'name-only' ? (
        <div style={ui.metaLine}>未读取到 package.json，仅依据 profile 的 bundle 名单判断。</div>
      ) : null}
    </div>
  )
}

function PluginSection(props: { view: HealthView }): React.ReactElement {
  const { view } = props
  const plugins = view.plugins
  return (
    <section style={ui.section}>
      <div style={ui.sectionTitle}>
        已加载插件<span style={ui.count}>({plugins.length})</span>
      </div>
      {view.profile.error ? <Notice tone="warn">{view.profile.error}</Notice> : null}
      {plugins.length === 0 ? (
        <EmptyBlock title="没有可展示的已加载插件">
          {view.profile.dir
            ? '当前 profile 中没有已启用的第三方插件（DSH 核心 bundle 已跳过）。'
            : '未找到当前 profile 目录，无法列出已加载插件。配置 DSH_PROFILE_DIR 或确认 profile 已正确启动。'}
        </EmptyBlock>
      ) : (
        plugins.map((plugin) => <PluginCard key={plugin.packageName} plugin={plugin} />)
      )}
    </section>
  )
}

function supportSourceLabel(source: SupportView['source']): string {
  switch (source) {
    case 'env':
      return '环境变量 DSH_GUARDIAN_SPONSORS'
    case 'workspace':
      return '工作区 sponsors.json'
    case 'plugin':
      return '插件内置 sponsors.json'
    default:
      return '未找到'
  }
}

function CopyButton(props: { value: string }): React.ReactElement {
  const [copied, setCopied] = React.useState(false)
  const copy = async (): Promise<void> => {
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard) {
        throw new Error('当前环境不支持剪贴板')
      }
      await navigator.clipboard.writeText(props.value)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch (error) {
      console.warn(`[dsh-plugin-guardian-pro] 复制打赏地址失败: ${errorMessage(error)}`)
    }
  }
  return (
    <button
      type="button"
      style={ui.button}
      onClick={() => {
        void copy()
      }}
    >
      {copied ? '已复制' : '复制地址'}
    </button>
  )
}

function StaticChannels(props: {
  view: SupportView
  reason: string | null
}): React.ReactElement {
  const { view } = props
  return (
    <div style={ui.card}>
      <div style={ui.supportTitle}>
        <span aria-hidden="true">💙</span>
        <span>支持作者</span>
      </div>
      <div style={ui.supportBody}>
        {view.bio || '如果这个插件对你有帮助，可以自愿支持作者。'}
      </div>
      {view.error ? <div style={ui.muted}>配置提示：{view.error}</div> : null}
      {props.reason ? <div style={ui.muted}>{props.reason}</div> : null}
      {view.configured ? (
        <>
          {view.usdc ? (
            <>
              <div style={ui.supportChannelLabel}>USDC 地址</div>
              <div style={ui.addressRow}>
                <code style={ui.addressCode}>{view.usdc}</code>
                <CopyButton value={view.usdc} />
              </div>
            </>
          ) : null}
          {view.fiat.length > 0 ? (
            <>
              <div style={ui.supportChannelLabel}>链接打赏</div>
              <div style={ui.linkRow}>
                {view.fiat.map((link) => (
                  <a
                    key={link.url}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={ui.linkButton}
                  >
                    {link.label}
                  </a>
                ))}
              </div>
            </>
          ) : null}
          {view.subscriptions.length > 0 ? (
            <>
              <div style={ui.supportChannelLabel}>订阅支持</div>
              <div style={ui.linkRow}>
                {view.subscriptions.map((link) => (
                  <a
                    key={link.url}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={ui.linkButton}
                  >
                    {link.label}
                  </a>
                ))}
              </div>
            </>
          ) : null}
          {view.qrCodes.length > 0 ? (
            <>
              <div style={ui.supportChannelLabel}>收款码</div>
              <div style={ui.qrGrid}>
                {view.qrCodes.map((qr) => {
                  const displayable = /^(https?:|data:|\/)/.test(qr.image)
                  return (
                    <div key={`${qr.label}-${qr.image}`} style={ui.qrCard}>
                      {displayable ? (
                        <img src={qr.image} alt={`${qr.label} 收款码`} style={ui.qrImage} />
                      ) : (
                        <div style={ui.metaLine}>{qr.image}</div>
                      )}
                      <span>{qr.label}</span>
                    </div>
                  )
                })}
              </div>
            </>
          ) : null}
        </>
      ) : (
        <div style={ui.muted}>
          作者尚未登记任何打赏方式。可在工作区 sponsors.json 的 tips.fiat（链接）、tips.qrCodes（收款码）或
          tips.usdc（USDC 地址）中填写；也可以安装并启用 dsh-tip-jar 使用统一的打赏注册表。
        </div>
      )}
      {view.privacyNote ? <div style={ui.metaLine}>{view.privacyNote}</div> : null}
      <div style={ui.metaLine}>
        配置来源：{supportSourceLabel(view.source)}。
      </div>
      <div style={ui.muted}>
        插件只展示入口，不接收、不代收、不托管任何资金；打赏由你与作者直接完成。
      </div>
    </div>
  )
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object'
    ? (value as Record<string, unknown>)
    : null
}

function hasGuardianSponsorEntry(data: unknown): boolean {
  const root = asRecord(data)
  if (!root) return false
  const plugins = Array.isArray(root.plugins) ? root.plugins : []
  const contributors = Array.isArray(root.contributors) ? root.contributors : []
  const plugin = plugins
    .map((item) => asRecord(item))
    .find((item) => item !== null && item.pluginId === PLUGIN_ID)
  if (!plugin || typeof plugin.contributorId !== 'string' || !plugin.contributorId) {
    return false
  }
  return contributors
    .map((item) => asRecord(item))
    .some((item) => item !== null && item.id === plugin.contributorId)
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error('打赏注册表查询超时')), ms)
    promise.then(
      (value) => {
        window.clearTimeout(timer)
        resolve(value)
      },
      (error: unknown) => {
        window.clearTimeout(timer)
        reject(error)
      },
    )
  })
}

function tipJarService(
  ctx: ClientContextLike,
): { listSponsors: (request: Record<string, unknown>) => unknown } | null {
  try {
    const namespaces = ctx.remote && ctx.remote.namespaces
    if (!namespaces || typeof namespaces.get !== 'function') return null
    const namespace = namespaces.get('tipJar')
    const service = asRecord(namespace && namespace.service)
    if (!service || typeof service.listSponsors !== 'function') return null
    return service as { listSponsors: (request: Record<string, unknown>) => unknown }
  } catch {
    return null
  }
}

/**
 * dsh-tip-jar's TipJarEmbed hides the static fallback even when this plugin's
 * entry is missing from its registry (it then shows its own “未登记” message).
 * Probe the same RPC the embed uses and only hand the panel to TipJarEmbed when
 * both the plugin and its contributor exist. TipJar RPC results are nested:
 * {ok,value:{ok,value:{ok,errors,data}}}.
 */
async function hasTipJarRuntime(ctx: ClientContextLike): Promise<boolean> {
  const service = tipJarService(ctx)
  if (!service) return false
  try {
    const rpc = asRecord(
      await withTimeout(Promise.resolve(service.listSponsors({})), 5_000),
    )
    if (!rpc || rpc.ok !== true) return false
    const business = asRecord(rpc.value)
    if (!business || business.ok !== true) return false
    const result = asRecord(business.value)
    if (!result || result.ok !== true) return false
    return hasGuardianSponsorEntry(result.data)
  } catch {
    return false
  }
}

class SupportBoundary extends React.Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { failed: boolean }
> {
  constructor(props: { fallback: React.ReactNode; children: React.ReactNode }) {
    super(props)
    this.state = { failed: false }
  }

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true }
  }

  componentDidCatch(error: unknown): void {
    console.warn(
      `[dsh-plugin-guardian-pro] TipJarEmbed 渲染失败，已降级为静态打赏入口: ${errorMessage(error)}`,
    )
  }

  render(): React.ReactNode {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

/**
 * 打赏入口：本插件从不接触资金。
 *
 * 首选路径：dsh-tip-jar 已安装并启用时，其 Client 插件会注册 `tipJar` Remote
 * 命名空间，我们通过 `TipJarEmbed`（从 `dsh-tip-jar/embed` 在构建期一并打入
 * 本插件 client bundle，运行时不 import dsh-tip-jar/client）展示注册表中的渠道。
 * 注意 TipJarEmbed 只是把 sponsors.json 里的 P2P 链接/收款码渲染出来，不发起
 * 支付、不代收、不托管。
 *
 * 降级路径：当前环境没有 dsh-tip-jar、它尚未挂载 `tipJar` 命名空间，或它的
 * 注册表里还没有本插件时，使用 Host `/plugin-guardian/support` 读取的实时
 * sponsors.json 投影渲染静态链接；Host 路由不可达时才退回构建时的快照。
 * 这样面板不会白屏，也方便用户在未安装 dsh-tip-jar 的阶段看到支持入口。
 */
function SupportSection(props: { clientCtx: ClientContextLike }): React.ReactElement {
  const [support, setSupport] = React.useState<SupportView>(() => BUNDLED_SUPPORT)
  const [supportNote, setSupportNote] = React.useState<string | null>(null)
  const [tipJarReady, setTipJarReady] = React.useState(false)
  const [tipJarChecked, setTipJarChecked] = React.useState(false)

  // Read the live sponsors.json projection from the Host. The Host looks at the
  // workspace beside the installed plugin, so editing the file takes effect
  // without rebuilding the client; polling also picks up changes made while the
  // panel stays open. The build-time JSON is kept only as a fallback snapshot.
  React.useEffect(() => {
    let alive = true
    const load = async (): Promise<void> => {
      try {
        const next = await requestSupport(SUPPORT_URL)
        if (!alive) return
        setSupport(next)
        setSupportNote(next.error)
      } catch (error) {
        if (!alive) return
        setSupportNote(
          `无法从 Host 读取工作区 sponsors.json，当前显示构建时内置快照：${errorMessage(error)}`,
        )
      }
    }
    void load()
    const timer = window.setInterval(() => {
      void load()
    }, 30_000)
    return () => {
      alive = false
      window.clearInterval(timer)
    }
  }, [])

  // TipJarEmbed is preferable when the plugin is really usable for this
  // package, but its own "unregistered" screen would otherwise hide the static
  // entry. Retry until the tipJar namespace and our sponsor registration exist.
  React.useEffect(() => {
    let alive = true
    let timer: number | null = null
    const check = async (): Promise<void> => {
      const ready = await hasTipJarRuntime(props.clientCtx)
      if (!alive) return
      setTipJarReady(ready)
      setTipJarChecked(true)
      if (ready && timer !== null) {
        window.clearInterval(timer)
        timer = null
      }
    }
    void check()
    timer = window.setInterval(() => {
      void check()
    }, 10_000)
    return () => {
      alive = false
      if (timer !== null) window.clearInterval(timer)
    }
  }, [props.clientCtx])

  const fallbackReason = tipJarReady
    ? 'TipJarEmbed 渲染异常，已切换为静态入口。'
    : tipJarChecked
      ? '未检测到已安装且完成打赏登记的 dsh-tip-jar，当前显示插件自己的静态入口。'
      : '正在检测 dsh-tip-jar 运行时，当前先显示插件自己的静态入口。'
  const reason = [fallbackReason, supportNote].filter(Boolean).join(' ')

  const staticChannels = <StaticChannels view={support} reason={reason} />

  return (
    <div style={ui.footer}>
      {tipJarReady ? (
        <SupportBoundary fallback={staticChannels}>
          <div style={ui.embedWrap}>
            <TipJarEmbed ctx={props.clientCtx} pluginId={PLUGIN_ID} />
          </div>
        </SupportBoundary>
      ) : (
        staticChannels
      )}
      <div style={ui.metaLine}>
        {PLUGIN_NAME} · 打赏完全自愿，金额与支付方式由你与作者直接完成；本插件不参与资金流转。
      </div>
    </div>
  )
}

interface HealthPanelProps {
  clientCtx: ClientContextLike
}

function HealthPanel(props: HealthPanelProps): React.ReactElement {
  const [view, setView] = React.useState<HealthView | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [notice, setNotice] = React.useState<string | null>(null)
  const [refreshing, setRefreshing] = React.useState(false)
  const [nonce, setNonce] = React.useState(0)

  React.useEffect(() => {
    let alive = true
    const load = async (): Promise<void> => {
      try {
        const next = await requestHealth(STATE_URL, 'GET')
        if (!alive) return
        setView(next)
        setError(null)
      } catch (caught) {
        if (!alive) return
        setError(errorMessage(caught))
      }
    }
    void load()
    const timer = window.setInterval(() => {
      void load()
    }, 15_000)
    return () => {
      alive = false
      window.clearInterval(timer)
    }
  }, [nonce])

  const refresh = async (): Promise<void> => {
    setRefreshing(true)
    setNotice(null)
    try {
      const next = await requestHealth(REFRESH_URL, 'POST')
      setView(next)
      setError(null)
    } catch (primary) {
      try {
        const next = await requestHealth(STATE_URL, 'GET')
        setView(next)
        setError(null)
        setNotice(`强制刷新未成功，已重新读取当前缓存：${errorMessage(primary)}`)
      } catch (secondary) {
        setError(`刷新失败：${errorMessage(primary)}；重新读取也失败：${errorMessage(secondary)}`)
      }
    } finally {
      setRefreshing(false)
    }
  }

  const compatible = view ? view.plugins.filter((plugin) => plugin.status === 'compatible').length : 0
  const incompatible = view ? view.plugins.filter((plugin) => plugin.status === 'incompatible').length : 0
  const unknown = view ? view.plugins.filter((plugin) => plugin.status === 'unknown').length : 0

  return (
    <div style={ui.root}>
      <div style={ui.header}>
        <div style={ui.titleRow}>
          <span style={ui.titleIcon}>
            <ShieldIcon size={17} />
          </span>
          <h2 style={ui.title}>插件健康</h2>
        </div>
        <button
          type="button"
          style={ui.button}
          onClick={() => {
            void refresh()
          }}
          disabled={refreshing || view === null}
          title="重新拉取 registry 并重读当前 profile（只读，不安装或修改插件）"
        >
          {refreshing ? '刷新中…' : '刷新'}
        </button>
      </div>

      <div style={ui.muted}>
        {PLUGIN_NAME} v{view ? view.plugin.version : '0.1.0'}
        {view ? ` · 生成于 ${formatTime(view.generatedAt)}` : ''}
      </div>

      {view ? (
        <div style={ui.metaLine} title={view.profile.dir ?? undefined}>
          当前 profile：{view.profile.name ?? '未知'}
          {view.profile.source === 'ctx'
            ? '（来自 profileContext）'
            : view.profile.source === 'env'
              ? '（来自环境变量）'
              : view.profile.source === 'fallback'
                ? '（降级识别为默认 desktop profile）'
                : '（未找到）'}
        </div>
      ) : null}

      {error ? (
        <Notice tone="error">
          无法读取健康面板数据：{error}
          {view ? '（下方展示的是上一次成功读取的数据）' : ''}
          {!view ? (
            <div style={{ marginTop: 6 }}>
              <button
                type="button"
                style={ui.button}
                onClick={() => setNonce((value) => value + 1)}
              >
                重试
              </button>
            </div>
          ) : null}
        </Notice>
      ) : null}

      {notice ? <Notice tone="info">{notice}</Notice> : null}

      {view === null ? (
        error ? null : (
          <div style={ui.card}>
            <strong>正在读取健康数据…</strong>
            <div style={ui.muted}>从当前 profile 和插件内置的内存 registry 索引读取。</div>
          </div>
        )
      ) : (
        <>
          <div style={ui.summaryGrid}>
            <div style={ui.summaryCard}>
              <span style={{ ...ui.summaryNumber, color: statusTheme.compatible.color }}>{compatible}</span>
              <span style={ui.summaryLabel}>兼容</span>
            </div>
            <div style={ui.summaryCard}>
              <span style={{ ...ui.summaryNumber, color: statusTheme.incompatible.color }}>{incompatible}</span>
              <span style={ui.summaryLabel}>不兼容</span>
            </div>
            <div style={ui.summaryCard}>
              <span style={{ ...ui.summaryNumber, color: statusTheme.unknown.color }}>{unknown}</span>
              <span style={ui.summaryLabel}>未知</span>
            </div>
          </div>
          <RegistrySection view={view} />
          <PluginSection view={view} />
        </>
      )}

      <SupportSection clientCtx={props.clientCtx} />
    </div>
  )
}

function HeartIcon(props: { size?: number }): React.ReactElement {
  const size = props.size ?? 18
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      style={{ display: 'block' }}
    >
      <path
        d="M12 20s-7-4.35-7-10a4 4 0 0 1 7-2.65A4 4 0 0 1 19 10c0 5.65-7 10-7 10Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function openHealthTab(clientCtx: ClientContextLike, what: string): void {
  try {
    const sidebar = clientCtx.get
      ? (clientCtx.get('sidebarRight') as SidebarRightService | undefined)
      : undefined
    if (sidebar && typeof sidebar.openTab === 'function') {
      sidebar.openTab(TAB_KIND)
      return
    }
  } catch (error) {
    console.warn(`[dsh-plugin-guardian-pro] 打开${what}入口失败: ${errorMessage(error)}`)
    return
  }
  console.warn(
    `[dsh-plugin-guardian-pro] 降级：sidebarRight 服务尚未就绪，无法打开侧边栏的${what}入口；可稍后从右侧栏的“插件健康”进入。`,
  )
}

function HeaderButton(props: { clientCtx: ClientContextLike }): React.ReactElement {
  return (
    <button
      type="button"
      style={ui.headerButton}
      title="打开插件健康面板"
      aria-label="打开插件健康面板"
      onClick={() => openHealthTab(props.clientCtx, '健康面板')}
    >
      <ShieldIcon size={14} />
      <span>健康</span>
    </button>
  )
}

function SupportHeaderButton(props: { clientCtx: ClientContextLike }): React.ReactElement {
  return (
    <button
      type="button"
      style={ui.headerButton}
      title="打开插件健康面板并查看打赏入口"
      aria-label="打开打赏入口"
      onClick={() => openHealthTab(props.clientCtx, '打赏')}
    >
      <HeartIcon size={14} />
      <span>支持</span>
    </button>
  )
}

/**
 * 注册右侧栏 tab。sidebarRightTabs / sidebarRight 在部分 DSH 版本里是可选的，
 * 因此沿用官方“原地短轮询 + 失败降级日志”的模式，不把它们写进 inject 导致插件
 * 被低版本宿主 park。
 */
function registerSidebar(ctx: ClientContextLike): () => void {
  if (!ctx.slots || typeof ctx.slots.inject !== 'function') {
    console.warn('[dsh-plugin-guardian-pro] 降级：slots 服务不可用，右侧栏健康面板未注册。')
    return () => undefined
  }
  const slots = ctx.slots
  try {
    return toDisposer(
      slots.inject(SIDEBAR_TAB_SLOT, () => {
        let disposed = false
        let poll: number | null = null
        let disposeRegistrations: (() => void) | null = null
        let attempts = 0
        let warned = false

        const cleanup = (): void => {
          disposed = true
          if (poll !== null) {
            window.clearTimeout(poll)
            poll = null
          }
          if (disposeRegistrations) {
            try {
              disposeRegistrations()
            } catch {
              // Ignore teardown errors; the slot is going away anyway.
            }
            disposeRegistrations = null
          }
        }

        const attempt = (): void => {
          if (disposed) return
          const tabs = ctx.get ? (ctx.get('sidebarRightTabs') as SidebarRightTabsService | undefined) : undefined
          const sidebar = ctx.get ? (ctx.get('sidebarRight') as SidebarRightService | undefined) : undefined
          if (
            !tabs ||
            typeof tabs.register !== 'function' ||
            !sidebar ||
            typeof sidebar.openTab !== 'function'
          ) {
            attempts += 1
            if (!warned && attempts >= 24) {
              warned = true
              console.warn(
                '[dsh-plugin-guardian-pro] 降级：sidebarRightTabs / sidebarRight 服务尚未就绪，插件健康面板暂不可用；将继续静默重试。',
              )
            }
            poll = window.setTimeout(attempt, 250)
            return
          }

          let disposeTabs: unknown
          let disposeBody: unknown
          try {
            disposeTabs = tabs.register({
              id: TAB_ID,
              kind: TAB_KIND,
              keepMounted: true,
              title: () => '插件健康',
              guide: [
                {
                  id: 'health',
                  order: 80,
                  title: () => '插件健康',
                  description: () => '可信插件索引、安装前诊断与运行时健康面板',
                  icon: () => React.createElement(ShieldIcon, { size: 20 }),
                },
              ],
            })
            disposeBody = slots.register(
              { name: SIDEBAR_TAB_SLOT, key: TAB_ID },
              () => React.createElement(HealthPanel, { clientCtx: ctx }),
            )
            const offTabs = toDisposer(disposeTabs)
            const offBody = toDisposer(disposeBody)
            disposeRegistrations = () => {
              try {
                offBody()
              } finally {
                offTabs()
              }
            }
          } catch (error) {
            try {
              toDisposer(disposeTabs)()
            } catch {
              // ignore
            }
            try {
              toDisposer(disposeBody)()
            } catch {
              // ignore
            }
            console.warn(
              `[dsh-plugin-guardian-pro] 降级：右侧栏 tab 注册失败，健康面板未注册: ${errorMessage(error)}`,
            )
            cleanup()
          }
        }

        attempt()
        return cleanup
      }),
    )
  } catch (error) {
    console.warn(
      `[dsh-plugin-guardian-pro] 降级：sidebar.right.pane.tab 座位注入失败，健康面板未注册: ${errorMessage(error)}`,
    )
    return () => undefined
  }
}

function registerHeaderButton(ctx: ClientContextLike): () => void {
  if (!ctx.slots || typeof ctx.slots.inject !== 'function') {
    console.warn('[dsh-plugin-guardian-pro] 降级：slots 服务不可用，会话标题栏健康/打赏入口未注册。')
    return () => undefined
  }
  const slots = ctx.slots
  try {
    return toDisposer(
      slots.inject(HEADER_SLOT, () => {
        const disposers: Array<() => void> = []
        try {
          disposers.push(
            toDisposer(
              slots.register(
                {
                  name: HEADER_SLOT,
                  id: TAB_ID,
                  order: 29,
                  label: () => '插件健康',
                },
                () => React.createElement(HeaderButton, { clientCtx: ctx }),
              ),
            ),
          )
          disposers.push(
            toDisposer(
              slots.register(
                {
                  name: HEADER_SLOT,
                  id: `${PLUGIN_ID}/support`,
                  order: 30,
                  label: () => '支持作者',
                },
                () => React.createElement(SupportHeaderButton, { clientCtx: ctx }),
              ),
            ),
          )
          return () => {
            for (const dispose of [...disposers].reverse()) {
              try {
                dispose()
              } catch {
                // Ignore teardown errors; the slot is going away anyway.
              }
            }
          }
        } catch (error) {
          for (const dispose of disposers) {
            try {
              dispose()
            } catch {
              // Ignore partial-registration cleanup errors.
            }
          }
          throw error
        }
      }),
    )
  } catch (error) {
    console.warn(
      `[dsh-plugin-guardian-pro] 降级：conversation.session.header.utilities 座位注入失败: ${errorMessage(error)}`,
    )
    return () => undefined
  }
}

/**
 * DSH 0.2.2-rc.5's ConversationNodeDefinition is an event-driven business-node
 * state machine (session events registered through uiConversation.events and
 * rendered by a keyed `conversation.chat.node` renderer), not a general-purpose
 * always-on panel. Using it for a profile-wide dashboard would require fake
 * session events. This plugin therefore registers the always-available health
 * panel through the supported right-sidebar tab and the conversation header
 * utility button; README documents this API mismatch and the fallback decision.
 */
export function apply(ctx: ClientContextLike): void {
  applyEffect(ctx, () => registerSidebar(ctx), 'dsh-plugin-guardian-pro: sidebar health tab')
  applyEffect(ctx, () => registerHeaderButton(ctx), 'dsh-plugin-guardian-pro: header health button')
}
