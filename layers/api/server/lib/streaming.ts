/**
 * Principais streamings por assinatura no Brasil (IDs do TMDB), usados na "Dica rápida".
 * Uma única fonte: a API valida contra esta lista e o frontend a exibe (com os logos locais).
 */
export const QUICK_TIP_PROVIDERS = [
  { id: 8, name: 'Netflix' },
  { id: 119, name: 'Prime Video' },
  { id: 337, name: 'Disney+' },
  { id: 1899, name: 'Max' },
  { id: 531, name: 'Paramount+' },
  { id: 307, name: 'Globoplay' },
  { id: 350, name: 'Apple TV+' },
] as const

export const QUICK_TIP_PROVIDER_IDS: readonly number[] = QUICK_TIP_PROVIDERS.map(p => p.id)

/** Regras fixas da Dica rápida: só filmes com nota a partir de 8, com votos suficientes. */
export const QUICK_TIP_MIN_VOTE_AVERAGE = 8
export const QUICK_TIP_MIN_VOTE_COUNT = 250
