import type { IncomingMessage, ServerResponse } from 'node:http'

/** Minimal structural surface used by the Host half. No framework internals are imported. */
export interface GuardianContext {
  tools?: {
    register(definition: unknown): unknown
  }
  webServer?: Partial<WebServerLike>
  /** Optional Host request fence; absent in old/headless hosts. */
  connection?: {
    requestRejection?(request: IncomingMessage): unknown
  }
  get?(name: string): unknown
  inject?(dependencies: string[], callback: (ctx: GuardianContext) => void): unknown
  effect?(execute: () => void | (() => void), label?: string): unknown
}

export interface WebServerLike {
  register(route: {
    kind: 'exact' | 'prefix'
    path: string
    handler: (request: IncomingMessage, response: ServerResponse) => void | Promise<void>
  }): unknown
}

export function getService<T>(ctx: GuardianContext, name: string): T | undefined {
  try {
    if (typeof ctx.get === 'function') {
      const value = ctx.get(name)
      if (value !== undefined && value !== null) return value as T
    }
  } catch {
    // A not-yet-mounted service must never break plugin startup.
  }
  const direct = (ctx as unknown as Record<string, unknown>)[name]
  if (direct !== undefined && direct !== null) return direct as T
  return undefined
}
