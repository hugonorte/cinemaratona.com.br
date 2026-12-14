import type { H3Event } from 'h3'
import { DEFAULT_LOCALE } from '../lib/locale.ts'
import type { Locale } from '../lib/locale.ts'
import { requestIp } from '../lib/request-context.ts'
import type { Viewer } from '../lib/request-context.ts'
import { unauthenticated } from './errors.ts'
import { createLoaders } from './loaders.ts'
import type { Loaders } from './loaders.ts'

export interface GraphQLContext {
  /** Evento do h3: acesso aos cookies e headers da requisição/resposta. */
  event: H3Event
  /** Usuário autenticado; NUNCA vem do input. Login/refresh/logout o atualizam. */
  viewer: Viewer | null
  /** Idioma da requisição (seção 8.1). */
  locale: Locale
  ip: string
  requestId: string
  loaders: Loaders
}

export function buildContext(event: H3Event): GraphQLContext {
  const ip = requestIp(event)
  const loaders = createLoaders({ ip, viewerId: event.context.viewer?.id ?? null })
  const viewerUser = event.context.viewerUser
  if (viewerUser) loaders.userById.prime(viewerUser.id, viewerUser)
  return {
    event,
    viewer: event.context.viewer ?? null,
    locale: event.context.locale ?? DEFAULT_LOCALE,
    ip,
    requestId: event.context.requestId ?? 'unknown',
    loaders,
  }
}

/** Lança UNAUTHENTICATED (HTTP 401) quando não há sessão. */
export function requireViewer(ctx: GraphQLContext): Viewer {
  if (!ctx.viewer) throw unauthenticated()
  return ctx.viewer
}
