import { deleteCookie, defineEventHandler, getCookie, getHeader, getQuery, getRequestHeaders, sendRedirect, setResponseHeader } from 'h3'
import { runWithRequestDb } from '../../../db/client.ts'
import { setAuthCookies } from '../../../lib/auth-cookies.ts'
import { getClientIp } from '../../../lib/client-ip.ts'
import { getEnv } from '../../../lib/env.ts'
import { DEFAULT_LOCALE, isSupportedLocale, matchAcceptLanguage } from '../../../lib/locale.ts'
import type { Locale } from '../../../lib/locale.ts'
import { getLogger } from '../../../lib/log.ts'
import { enforceRateLimit } from '../../../lib/ratelimit.ts'
import { completeGoogleOauth, GoogleOauthError, oauthStateCookieName } from '../../../services/google-oauth.service.ts'

function resolveRequestLocale(cookieLocale: string | undefined, acceptLanguage: string | undefined): Locale {
  if (isSupportedLocale(cookieLocale)) return cookieLocale
  return matchAcceptLanguage(acceptLanguage) ?? DEFAULT_LOCALE
}

/**
 * Callback do Google OAuth (`GET /api/auth/google/callback`).
 * Valida state/PKCE/id_token, resolve ou cria a conta, emite os cookies HttpOnly padrão e redireciona.
 */
export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'cache-control', 'no-store')

  const cookieName = oauthStateCookieName()
  const cookieState = getCookie(event, cookieName) || undefined
  deleteCookie(event, cookieName, {
    httpOnly: true,
    secure: getEnv().NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
  })

  const query = getQuery(event)
  if (typeof query.error === 'string' && query.error) {
    const code = query.error === 'access_denied' ? 'oauth_cancelled' : 'oauth_failed'
    return sendRedirect(event, `/login?auth_error=${encodeURIComponent(code)}`, 302)
  }

  const code = typeof query.code === 'string' ? query.code : ''
  const state = typeof query.state === 'string' ? query.state : ''
  if (!code || !state) {
    return sendRedirect(event, '/login?auth_error=oauth_invalid_state', 302)
  }

  const locale = resolveRequestLocale(getCookie(event, 'i18n_locale'), getHeader(event, 'accept-language'))

  try {
    const rawHeaders = getRequestHeaders(event)
    const headers = new Headers()
    for (const [k, v] of Object.entries(rawHeaders)) {
      if (v !== undefined) headers.set(k, v)
    }
    await enforceRateLimit('oauthIp', getClientIp(headers, event.node?.req?.socket?.remoteAddress))
    const result = await runWithRequestDb(event.context.cloudflare?.env, () =>
      completeGoogleOauth({ code, state, cookieState, locale }),
    )
    setAuthCookies(event, result.pair)

    const destination = result.redirect === '/' || result.redirect === '/login'
      ? `/perfil/${result.user.username}`
      : result.redirect
    return sendRedirect(event, destination, 302)
  }
  catch (error) {
    const errCode = error instanceof GoogleOauthError ? error.code : 'oauth_failed'
    const reason = error instanceof Error ? error.message : String(error)
    getLogger().warn('google_oauth_callback_failed', { code: errCode, reason })
    return sendRedirect(event, `/login?auth_error=${encodeURIComponent(errCode)}`, 302)
  }
})
