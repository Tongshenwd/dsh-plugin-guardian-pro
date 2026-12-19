import type { IncomingMessage, ServerResponse } from 'node:http'
import { normalizeConfig } from './config'
import { getService, type GuardianContext, type WebServerLike } from './context'
import { createDoctorTool } from './doctor'
import { buildHealthView } from './health'
import { PLUGIN_NAME } from './meta'
import { RegistryStore } from './registry'
import { readSupportView } from './support'

export const name = PLUGIN_NAME
export const inject = ['tools']

type Disposer = () => void

function withEffect(
  ctx: GuardianContext,
  execute: () => void | Disposer,
  label: string,
): void {
  if (typeof ctx.effect === 'function') {
    try {
      ctx.effect(execute, label)
      return
    } catch (error) {
      console.warn(
        `[dsh-plugin-guardian-pro] ctx.effect 注册失败（${label}），改为直接执行: ${error instanceof Error ? error.message : String(error)}`,
      )
    }
  }
  execute()
}

function toDisposer(value: unknown): Disposer {
  if (typeof value === 'function') return value as Disposer
  if (value !== null && typeof value === 'object') {
    const candidate = (value as { dispose?: unknown }).dispose
    if (typeof candidate === 'function') return () => candidate.call(value)
  }
  return () => undefined
}

function sendJson(
  response: ServerResponse,
  status: number,
  payload: unknown,
  extraHeaders: Record<string, string> = {},
): void {
  if (response.headersSent) return
  try {
    response.statusCode = status
    response.setHeader('content-type', 'application/json; charset=utf-8')
    response.setHeader('cache-control', 'no-store')
    for (const [key, value] of Object.entries(extraHeaders)) {
      response.setHeader(key, value)
    }
    response.end(JSON.stringify(payload))
  } catch (error) {
    console.warn(
      `[dsh-plugin-guardian-pro] 发送健康面板响应失败: ${error instanceof Error ? error.message : String(error)}`,
    )
    try {
      response.statusCode = 500
      response.end()
    } catch {
      // Nothing further can be done for a broken HTTP response.
    }
  }
}

function methodNotAllowed(response: ServerResponse, allow: string): void {
  sendJson(
    response,
    405,
    { ok: false, error: `Method Not Allowed（允许 ${allow}）` },
    { allow },
  )
}

function rejectionStatus(rejection: unknown): number {
  const raw = rejection !== null && typeof rejection === 'object'
    ? (rejection as { status?: unknown; rejection?: unknown }).status ??
      (rejection as { rejection?: unknown }).rejection
    : rejection
  const numeric = typeof raw === 'number'
    ? raw
    : typeof raw === 'string'
      ? Number(raw)
      : Number.NaN
  return Number.isInteger(numeric) && numeric >= 400 && numeric <= 599 ? numeric : 403
}

/**
 * `webServer` exact routes bypass the Host's normal request fence, so apply the
 * same late-bound `connection.requestRejection` decision used by official
 * plugins. The service may appear after this plugin loads, hence the lookup on
 * every request. If the fence itself is broken we deny the request (503) rather
 * than exposing a route with unknown access.
 */
function allowRequest(
  hostCtx: GuardianContext,
  request: IncomingMessage,
  response: ServerResponse,
): boolean {
  const connection = getService<{ requestRejection?(request: IncomingMessage): unknown }>(
    hostCtx,
    'connection',
  )
  if (!connection || typeof connection.requestRejection !== 'function') return true
  let rejection: unknown
  try {
    rejection = connection.requestRejection(request)
  } catch (error) {
    console.warn(
      `[dsh-plugin-guardian-pro] Host 访问策略检查失败，已拒绝请求: ${
        error instanceof Error ? error.message : String(error)
      }`,
    )
    sendJson(response, 503, { ok: false, error: 'Host 访问策略暂不可用。' })
    return false
  }
  if (rejection === undefined) return true
  sendJson(response, rejectionStatus(rejection), {
    ok: false,
    error: '请求被 Host 的访问策略拒绝。',
  })
  return false
}

/**
 * DSH plugin entry. The only hard dependency is `tools`; the optional webServer
 * is obtained through ctx.inject so headless/CLI profiles still get the doctor
 * tool. The health panel and support routes are therefore best-effort
 * capabilities and log a clear degradation line when the service is unavailable.
 */
export function apply(ctx: GuardianContext, rawConfig?: unknown): void {
  const config = normalizeConfig(rawConfig)
  const registry = new RegistryStore(config)

  // In-memory registry index. All failures are absorbed inside RegistryStore.
  let started = false
  withEffect(
    ctx,
    () => {
      if (!started) {
        started = true
        registry.start()
      }
      return () => {
        started = false
        registry.dispose()
      }
    },
    'dsh-plugin-guardian-pro: registry',
  )

  const tools = ctx.tools ?? getService<{ register(definition: unknown): unknown }>(ctx, 'tools')
  if (!tools || typeof tools.register !== 'function') {
    console.warn(
      '[dsh-plugin-guardian-pro] 降级：tools 服务不可用，plugin_doctor 工具未注册。请确认 DSH 的 tools 插件已启用。',
    )
  } else {
    const definition = createDoctorTool(ctx, registry, config)
    withEffect(
      ctx,
      () => {
        try {
          const disposer = tools.register(definition)
          return toDisposer(disposer)
        } catch (error) {
          console.warn(
            `[dsh-plugin-guardian-pro] 降级：plugin_doctor 注册失败: ${error instanceof Error ? error.message : String(error)}`,
          )
          return () => undefined
        }
      },
      'dsh-plugin-guardian-pro: plugin_doctor',
    )
  }

  const registerRoutes = (hostCtx: GuardianContext): void => {
    const webServer = getService<Partial<WebServerLike>>(hostCtx, 'webServer')
    if (!webServer || typeof webServer.register !== 'function') {
      console.warn(
        '[dsh-plugin-guardian-pro] 降级：webServer 服务不可用，健康面板数据路由 /plugin-guardian/state 与 /plugin-guardian/support 未注册。',
      )
      return
    }

    const register = (path: string, handler: (request: IncomingMessage, response: ServerResponse) => void | Promise<void>): Disposer => {
      try {
        return toDisposer(
          webServer.register!({
            kind: 'exact',
            path,
            handler,
          }),
        )
      } catch (error) {
        console.warn(
          `[dsh-plugin-guardian-pro] 降级：路由 ${path} 注册失败: ${error instanceof Error ? error.message : String(error)}`,
        )
        return () => undefined
      }
    }

    const handleState = async (
      request: IncomingMessage,
      response: ServerResponse,
    ): Promise<void> => {
      if (!allowRequest(hostCtx, request, response)) return
      if (request.method !== 'GET') {
        methodNotAllowed(response, 'GET')
        return
      }
      try {
        const view = await buildHealthView(hostCtx, registry)
        sendJson(response, 200, view)
      } catch (error) {
        sendJson(response, 500, {
          ok: false,
          error: `生成健康面板数据失败: ${error instanceof Error ? error.message : String(error)}`,
        })
      }
    }

    const handleRefresh = async (
      request: IncomingMessage,
      response: ServerResponse,
    ): Promise<void> => {
      if (!allowRequest(hostCtx, request, response)) return
      if (request.method !== 'POST') {
        methodNotAllowed(response, 'POST')
        return
      }
      try {
        await registry.refresh()
        const view = await buildHealthView(hostCtx, registry)
        sendJson(response, 200, view)
      } catch (error) {
        sendJson(response, 500, {
          ok: false,
          error: `刷新 registry 失败: ${error instanceof Error ? error.message : String(error)}`,
        })
      }
    }

    const handleSupport = async (
      request: IncomingMessage,
      response: ServerResponse,
    ): Promise<void> => {
      if (!allowRequest(hostCtx, request, response)) return
      if (request.method !== 'GET') {
        methodNotAllowed(response, 'GET')
        return
      }
      try {
        const view = await readSupportView()
        sendJson(response, 200, view)
      } catch (error) {
        sendJson(response, 500, {
          ok: false,
          error: `读取打赏入口配置失败: ${error instanceof Error ? error.message : String(error)}`,
        })
      }
    }

    withEffect(
      hostCtx,
      () => {
        const disposeState = register('/plugin-guardian/state', handleState)
        const disposeRefresh = register('/plugin-guardian/state/refresh', handleRefresh)
        const disposeSupport = register('/plugin-guardian/support', handleSupport)
        return () => {
          disposeSupport()
          disposeRefresh()
          disposeState()
        }
      },
      'dsh-plugin-guardian-pro: health routes',
    )
  }

  if (typeof ctx.inject === 'function') {
    try {
      ctx.inject(['webServer'], (hostCtx) => {
        registerRoutes(hostCtx)
      })
    } catch (error) {
      console.warn(
        `[dsh-plugin-guardian-pro] 降级：注入 webServer 失败，健康面板路由未注册: ${error instanceof Error ? error.message : String(error)}`,
      )
    }
  } else {
    registerRoutes(ctx)
  }
}
