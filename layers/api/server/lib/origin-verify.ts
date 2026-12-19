/**
 * Verificação de origem (Cloudflare → Hostinger): garante que requisições cheguem apenas
 * pela Cloudflare quando `ORIGIN_VERIFY_SECRET` estiver configurado (header `X-Origin-Verify`).
 * Apenas `GET /up` puro (sem `?deep=1`/`?deep=true`) passa sem o header.
 */
export const ORIGIN_VERIFY_HEADER = 'x-origin-verify'

const encoder = new TextEncoder()

/** Comparação em tempo constante sobre os bytes UTF-8 (funciona em Node e Workers). */
export function constantTimeEqual(a: string, b: string): boolean {
  const ab = encoder.encode(a)
  const bb = encoder.encode(b)
  const len = Math.max(ab.length, bb.length)
  let diff = ab.length ^ bb.length
  for (let i = 0; i < len; i++) {
    diff |= (ab[i] ?? 0) ^ (bb[i] ?? 0)
  }
  return diff === 0
}

function isPublicLivenessCheck(method: string, path: string): boolean {
  if (method.toUpperCase() !== 'GET') return false
  const url = new URL(path, 'http://localhost')
  if (url.pathname !== '/up') return false
  const deep = url.searchParams.get('deep')
  return deep !== '1' && deep !== 'true'
}

export function isOriginVerified(opts: {
  secret: string | undefined
  header: string | undefined
  method: string
  path: string
}): boolean {
  if (!opts.secret) return true
  if (isPublicLivenessCheck(opts.method, opts.path)) return true
  if (!opts.header) return false
  return constantTimeEqual(opts.header, opts.secret)
}
