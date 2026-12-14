/**
 * Middleware de sessão (seção 7.6): identifica o usuário em TODA requisição (inclusive SSR),
 * renova os tokens de forma transparente e resolve o idioma da requisição (seção 8.1).
 */
import { defineEventHandler, getRequestHeader, setResponseHeader } from 'h3'
import type { H3Event } from 'h3'
import { runWithRequestDb } from '../db/client.ts'
import { AppError } from '../graphql/errors.ts'
import { clearAuthCookies, readAuthCookies, setAuthCookies } from '../lib/auth-cookies.ts'
import { uuidv7 } from '../lib/ids.ts'
import { resolveLocale } from '../lib/locale.ts'
import { enforceRateLimit } from '../lib/ratelimit.ts'
import { requestIp } from '../lib/request-context.ts'
import type { Viewer } from '../lib/request-context.ts'
import { authenticateAccessToken, rotateRefresh } from '../services/auth.service.ts'
import { findUserById } from '../services/user.service.ts'

const SKIP_PREFIXES = ['/_nuxt/', '/__nuxt', '/_i18n/', '/_ipx/', '/__nuxt_error']
const SKIP_EXACT = new Set(['/up', '/favicon.ico', '/robots.txt'])
const STATIC_FILE = /\.(?:js|mjs|css|map|ico|png|jpe?g|gif|svg|webp|avif|woff2?|ttf|txt|xml|json|webmanifest)$/i

export function shouldSkip(path: string): boolean {
  const pathname = path.split('?')[0] ?? path
  return SKIP_EXACT.has(pathname) || SKIP_PREFIXES.some(p => pathname.startsWith(p)) || STATIC_FILE.test(pathname)
}

async function identify(event: H3Event): Promise<Viewer | null> {
  // 1. Bearer: sem cookies e sem refresh.
  const authorization = getRequestHeader(event, 'authorization')
  if (authorization?.toLowerCase().startsWith('bearer ')) {
    const userId = await authenticateAccessToken(authorization.slice(7).trim())
    return userId ? { id: userId } : null
  }

  // 2. Cookie de access.
  const { access, refresh } = readAuthCookies(event)
  if (access) {
    const userId = await authenticateAccessToken(access)
    if (userId) return { id: userId }
  }

  // 3. Access ausente/expirado e refresh presente: rotação transparente.
  if (refresh) {
    try {
      await enforceRateLimit('refreshIp', requestIp(event))
    }
    catch {
      return null // limite excedido: segue anônimo sem apagar a sessão
    }
    try {
      const { userId, pair } = await rotateRefresh(refresh)
      setAuthCookies(event, pair)
      return { id: userId }
    }
    catch (error) {
      if (!(error instanceof AppError)) throw error
      clearAuthCookies(event)
      return null
    }
  }

  // 4. Anônimo.
  return null
}

export default defineEventHandler(async (event) => {
  if (shouldSkip(event.path)) return
  event.context.requestId ??= uuidv7()

  await runWithRequestDb(event.context.cloudflare?.env, async () => {
    let viewer = await identify(event)
    let userLocale: string | null = null

    if (viewer) {
      const user = await findUserById(viewer.id)
      if (user) {
        event.context.viewerUser = user
        userLocale = user.locale
      }
      else {
        viewer = null // usuário apagado
      }
    }

    event.context.viewer = viewer
    // 5. Idioma da requisição.
    event.context.locale = resolveLocale({
      userLocale,
      xLocale: getRequestHeader(event, 'x-locale'),
      acceptLanguage: getRequestHeader(event, 'accept-language'),
    })

    // Respostas que dependem do usuário nunca entram em cache compartilhado (seção 10.2).
    if (viewer) setResponseHeader(event, 'cache-control', 'private, no-store')
  })
})
