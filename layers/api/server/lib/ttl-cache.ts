/**
 * Cache em memória do processo, com validade e tamanho máximo (descarta o mais antigo).
 * Efêmero e por instância: serve para poupar chamadas externas, nunca como fonte de dados.
 * Não usa o Redis, que por regra não guarda dados vindos do TMDB (seção 3).
 */
export interface TtlCache<K, V> {
  get: (key: K) => V | undefined
  set: (key: K, value: V) => void
  size: () => number
  reset: () => void
}

export function createTtlCache<K, V>(opts: { max: number, ttlMs: number, now?: () => number }): TtlCache<K, V> {
  const now = opts.now ?? (() => Date.now())
  // Map preserva a ordem de inserção: o primeiro item é o mais antigo.
  const entries = new Map<K, { value: V, expiresAt: number }>()

  return {
    get(key) {
      const entry = entries.get(key)
      if (!entry) return undefined
      if (now() >= entry.expiresAt) {
        entries.delete(key)
        return undefined
      }
      return entry.value
    },
    set(key, value) {
      entries.delete(key)
      entries.set(key, { value, expiresAt: now() + opts.ttlMs })
      while (entries.size > opts.max) entries.delete(entries.keys().next().value as K)
    },
    size: () => entries.size,
    reset: () => entries.clear(),
  }
}
