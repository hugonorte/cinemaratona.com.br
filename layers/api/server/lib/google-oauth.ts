import { createRemoteJWKSet, jwtVerify } from 'jose'
import type { CryptoKey, KeyObject } from 'jose'
import { registerNameIssue } from './username.ts'

const GOOGLE_AUTH_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth'
const GOOGLE_TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token'
const GOOGLE_JWKS_URL = new URL('https://www.googleapis.com/oauth2/v3/certs')
const GOOGLE_ISSUERS = ['https://accounts.google.com', 'accounts.google.com']

let cachedJwks: ReturnType<typeof createRemoteJWKSet> | null = null

function googleJwks(): ReturnType<typeof createRemoteJWKSet> {
  cachedJwks ??= createRemoteJWKSet(GOOGLE_JWKS_URL)
  return cachedJwks
}

export interface GoogleOauthParameters {
  state: string
  nonce: string
  codeVerifier: string
  codeChallenge: string
}

export interface GoogleIdentity {
  sub: string
  email: string
  name: string
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (const b of bytes) binary += String.fromCharCode(b)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function randomBase64Url(byteLength = 32): string {
  const bytes = new Uint8Array(byteLength)
  crypto.getRandomValues(bytes)
  return toBase64Url(bytes)
}

/**
 * Permite apenas caminhos relativos internos para evitar Open Redirect.
 * Bloqueia protocolos, `//host`, `/\host` e caracteres de controle.
 */
export function sanitizeRedirect(raw: string | undefined): string {
  if (!raw || !raw.startsWith('/')) return '/'
  if (raw.startsWith('//') || raw.startsWith('/\\')) return '/'
  if (/[\u0000-\u001F\u007F]/.test(raw)) return '/'
  return raw
}

export function googleCallbackUrl(appOrigin: string): string {
  return `${appOrigin.replace(/\/+$/, '')}/api/auth/google/callback`
}

/** Gera state (anti-CSRF), nonce (anti-replay) e par PKCE S256 usando Web Crypto. */
export async function generateOauthParameters(): Promise<GoogleOauthParameters> {
  const state = randomBase64Url(32)
  const nonce = randomBase64Url(32)
  const codeVerifier = randomBase64Url(32)
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(codeVerifier))
  const codeChallenge = toBase64Url(new Uint8Array(digest))
  return { state, nonce, codeVerifier, codeChallenge }
}

export function buildGoogleAuthUrl(params: {
  clientId: string
  redirectUri: string
  state: string
  nonce: string
  codeChallenge: string
}): string {
  const url = new URL(GOOGLE_AUTH_ENDPOINT)
  url.searchParams.set('client_id', params.clientId)
  url.searchParams.set('redirect_uri', params.redirectUri)
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('scope', 'openid email profile')
  url.searchParams.set('state', params.state)
  url.searchParams.set('nonce', params.nonce)
  url.searchParams.set('code_challenge', params.codeChallenge)
  url.searchParams.set('code_challenge_method', 'S256')
  url.searchParams.set('prompt', 'select_account')
  return url.toString()
}

export async function exchangeGoogleCode(params: {
  code: string
  codeVerifier: string
  clientId: string
  clientSecret: string
  redirectUri: string
  fetchImpl?: typeof fetch
}): Promise<{ idToken: string }> {
  const fetchFn = params.fetchImpl ?? fetch
  const body = new URLSearchParams({
    code: params.code,
    code_verifier: params.codeVerifier,
    client_id: params.clientId,
    client_secret: params.clientSecret,
    redirect_uri: params.redirectUri,
    grant_type: 'authorization_code',
  })

  const res = await fetchFn(GOOGLE_TOKEN_ENDPOINT, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  })

  if (!res.ok) {
    throw new Error(`Google token endpoint retornou HTTP ${res.status}`)
  }

  const data = (await res.json()) as { id_token?: unknown }
  if (typeof data.id_token !== 'string' || !data.id_token) {
    throw new Error('Google não retornou id_token')
  }

  return { idToken: data.id_token }
}

export async function verifyGoogleIdToken(
  idToken: string,
  expected: { clientId: string, nonce: string },
  keyOrJwks?: ReturnType<typeof createRemoteJWKSet> | CryptoKey | KeyObject,
): Promise<GoogleIdentity> {
  const resolver = keyOrJwks ?? googleJwks()
  const { payload } = await jwtVerify(idToken, resolver as Parameters<typeof jwtVerify>[1], {
    issuer: GOOGLE_ISSUERS,
    audience: expected.clientId,
  })

  if (payload.nonce !== expected.nonce) {
    throw new Error('Nonce inválido no id_token do Google')
  }
  if (payload.email_verified !== true) {
    throw new Error('E-mail do Google não verificado')
  }
  if (typeof payload.sub !== 'string' || !payload.sub) {
    throw new Error('Claim sub ausente no id_token do Google')
  }
  if (typeof payload.email !== 'string' || !payload.email) {
    throw new Error('Claim email ausente no id_token do Google')
  }

  const email = payload.email.trim().toLowerCase()
  const rawName = typeof payload.name === 'string' ? payload.name : undefined
  return {
    sub: payload.sub,
    email,
    name: deriveOauthName(rawName, email),
  }
}

/** Garante um nome válido para cadastro e geração de username (>= 3 caracteres). */
export function deriveOauthName(name: string | undefined, email: string): string {
  const trimmed = (name ?? '').trim().slice(0, 255)
  if (trimmed && !registerNameIssue(trimmed)) return trimmed
  const local = (email.split('@')[0] ?? '').trim().slice(0, 255)
  if (local && !registerNameIssue(local)) return local
  return 'Usuario'
}

/** Comparação em tempo constante compatível com Web Standards / Cloudflare Workers. */
export function timingSafeEqualString(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  }
  return diff === 0
}
