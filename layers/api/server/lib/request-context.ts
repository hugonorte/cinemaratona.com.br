import type { H3Event } from 'h3'
import type { UserRow } from '../db/schema.ts'
import { getClientIp } from './client-ip.ts'
import type { Locale } from './locale.ts'

export interface Viewer {
  id: string
}

declare module 'h3' {
  interface H3EventContext {
    /** Usuário autenticado (middleware de sessão) ou null. */
    viewer?: Viewer | null
    /** Linha do usuário autenticado, já carregada pelo middleware. */
    viewerUser?: UserRow | null
    /** Idioma resolvido para a requisição (seção 8.1). */
    locale?: Locale
    /** ID de correlação dos logs. */
    requestId?: string
    /** Bindings da Cloudflare (Fase 2). */
    cloudflare?: { env?: Record<string, any> }
  }
}

export function requestIp(event: H3Event): string {
  const headers = new Headers()
  for (const name of ['cf-connecting-ip', 'x-forwarded-for']) {
    const value = event.node?.req?.headers[name] ?? event.headers?.get(name)
    if (typeof value === 'string') headers.set(name, value)
  }
  return getClientIp(headers, event.node?.req?.socket?.remoteAddress)
}
