/**
 * IP do cliente (seção 7.9): CF-Connecting-IP (protegido por X-Origin-Verify em produção) → IP da conexão.
 * Não confia em X-Forwarded-For, pois o primeiro valor pode ser forjado pelo cliente.
 */
export function getClientIp(headers: Headers, remoteAddress: string | undefined): string {
  const cf = headers.get('cf-connecting-ip')?.trim()
  if (cf) return cf
  return remoteAddress || 'unknown'
}
