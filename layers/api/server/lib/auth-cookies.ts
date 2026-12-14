import type { H3Event } from 'h3'
import { deleteCookie, getCookie, setCookie } from 'h3'
import type { TokenPair } from '../services/auth.service.ts'
import { getEnv } from './env.ts'

/**
 * Cookies de sessão (seção 7.3). Os nomes derivam de NODE_ENV e não são configuráveis.
 * Em produção, o prefixo __Host- exige Secure, Path=/ e ausência de Domain.
 */
export function authCookieNames(): { access: string, refresh: string } {
  return getEnv().NODE_ENV === 'production'
    ? { access: '__Host-cr_at', refresh: '__Host-cr_rt' }
    : { access: 'cr_at', refresh: 'cr_rt' }
}

function baseOptions() {
  return {
    httpOnly: true,
    secure: getEnv().NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
  }
}

export function readAuthCookies(event: H3Event): { access?: string, refresh?: string } {
  const names = authCookieNames()
  return { access: getCookie(event, names.access) || undefined, refresh: getCookie(event, names.refresh) || undefined }
}

export function setAuthCookies(event: H3Event, pair: TokenPair): void {
  const names = authCookieNames()
  setCookie(event, names.access, pair.accessToken, { ...baseOptions(), maxAge: pair.accessExpiresIn })
  setCookie(event, names.refresh, pair.refreshToken, { ...baseOptions(), maxAge: pair.refreshExpiresIn })
  rewriteRequestCookies(event, { [names.access]: pair.accessToken, [names.refresh]: pair.refreshToken })
}

export function clearAuthCookies(event: H3Event): void {
  const names = authCookieNames()
  deleteCookie(event, names.access, baseOptions())
  deleteCookie(event, names.refresh, baseOptions())
  rewriteRequestCookies(event, { [names.access]: null, [names.refresh]: null })
}

/**
 * Atualiza o header Cookie da requisição em andamento. Assim, chamadas internas feitas pelo SSR
 * na mesma requisição (que repassam os cookies recebidos) já usam os tokens novos.
 */
function rewriteRequestCookies(event: H3Event, changes: Record<string, string | null>): void {
  const req = event.node?.req
  if (!req) return
  const current = (req.headers.cookie ?? '')
    .split(';')
    .map(s => s.trim())
    .filter(Boolean)
    .filter(pair => !(pair.split('=')[0]! in changes))
  for (const [name, value] of Object.entries(changes)) {
    if (value !== null) current.push(`${name}=${encodeURIComponent(value)}`)
  }
  req.headers.cookie = current.join('; ')
}
