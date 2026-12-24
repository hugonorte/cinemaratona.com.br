export const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'

const TURNSTILE_TIMEOUT_MS = 5000

export interface VerifyTurnstileInput {
  secret: string
  token: string
  ip?: string
}

/**
 * Valida o token do Cloudflare Turnstile no endpoint oficial `siteverify`.
 * Falha fechado (retorna `false`) em caso de token vazio, erro HTTP ou falha de rede.
 */
export async function verifyTurnstileToken(
  input: VerifyTurnstileInput,
  fetchFn: typeof fetch = fetch,
): Promise<boolean> {
  const token = input.token.trim()
  if (!token) return false

  const body = new URLSearchParams({
    secret: input.secret,
    response: token,
  })
  if (input.ip) body.set('remoteip', input.ip)

  try {
    const res = await fetchFn(TURNSTILE_VERIFY_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
      signal: AbortSignal.timeout(TURNSTILE_TIMEOUT_MS),
    })
    if (!res.ok) return false
    const data = await res.json() as { success?: boolean }
    return data.success === true
  }
  catch {
    return false
  }
}
