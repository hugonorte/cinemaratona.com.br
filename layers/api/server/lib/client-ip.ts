/**
 * IP do cliente (seção 7.9): CF-Connecting-IP → primeiro IP de X-Forwarded-For → IP da conexão.
 * Os headers só são confiáveis se a origem aceitar tráfego apenas via Cloudflare.
 */
export function getClientIp(headers: Headers, remoteAddress: string | undefined): string {
  const cf = headers.get('cf-connecting-ip')?.trim()
  if (cf) return cf
  const forwarded = headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  if (forwarded) return forwarded
  return remoteAddress || 'unknown'
}
