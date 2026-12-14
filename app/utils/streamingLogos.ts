/**
 * Logos locais (public/images/streamings) dos principais streamings do Brasil, pelo ID do
 * serviço no TMDB. Serviços fora desta lista usam o logo do próprio TMDB.
 */
const LOGOS: Record<string, string> = {
  8: 'netflix.svg', // Netflix
  1796: 'netflix.svg', // Netflix Padrão com Anúncios
  119: 'amazon_prime.svg', // Amazon Prime Video
  9: 'amazon_prime.svg', // Amazon Prime Video (outra entrada do TMDB)
  337: 'disney.svg', // Disney Plus
  1899: 'max.svg', // Max
  384: 'max.svg', // HBO Max (nome antigo)
  531: 'paramount.svg', // Paramount Plus
  307: 'globoplay.svg', // Globoplay
  350: 'apple_tv.svg', // Apple TV Plus
  2: 'apple_tv.svg', // Apple TV (mapeado assim no frontend antigo)
}

export function streamingLogo(providerId: string): string | null {
  const file = LOGOS[providerId]
  return file ? `/images/streamings/${file}` : null
}
