import { defineEventHandler, getQuery, getRequestHeaders, sendRedirect, setCookie, setResponseHeader } from 'h3'
import { getClientIp } from '../../../lib/client-ip.ts'
import { getEnv } from '../../../lib/env.ts'
import { getLogger } from '../../../lib/log.ts'
import { enforceRateLimit } from '../../../lib/ratelimit.ts'
import { GoogleOauthError, oauthStateCookieName, startGoogleOauth } from '../../../services/google-oauth.service.ts'

/**
 * Inicia o fluxo OAuth 2.0 + PKCE com o Google (`GET /api/auth/google`).
 * Grava o `state` em cookie HttpOnly (vinculação ao navegador) e os dados PKCE/nonce no Redis.
 */
export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'cache-control', 'no-store')

  try {
    const rawHeaders = getRequestHeaders(event)
    const headers = new Headers()
    for (const [k, v] of Object.entries(rawHeaders)) {
      if (v !== undefined) headers.set(k, v)
    }
    await enforceRateLimit('oauthIp', getClientIp(headers, event.node?.req?.socket?.remoteAddress))
    const query = getQuery(event)
    const redirect = typeof query.redirect === 'string' ? query.redirect : undefined
    const { authUrl, state, ttlSeconds } = await startGoogleOauth(redirect)

    setCookie(event, oauthStateCookieName(), state, {
      httpOnly: true,
      secure: getEnv().NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: ttlSeconds,
    })

    return sendRedirect(event, authUrl, 302)
  }
  catch (error) {
    const code = error instanceof GoogleOauthError ? error.code : 'oauth_failed'
    const reason = error instanceof Error ? error.message : String(error)
    getLogger().warn('google_oauth_start_failed', { code, reason })
    return sendRedirect(event, `/login?auth_error=${encodeURIComponent(code)}`, 302)
  }
})
