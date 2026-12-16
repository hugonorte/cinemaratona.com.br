/**
 * Cache curto do deep health check (`GET /up?deep=1`). Um flood no endpoint público não chega
 * ao MySQL (pool pequeno) nem gasta comandos do Redis: dentro da janela, todos recebem o último
 * resultado, inclusive falhas.
 *
 * `coalesce` faz chamadas simultâneas esperarem a mesma verificação em andamento. Só no Node:
 * no Workers, uma promise criada numa requisição não pode ser aguardada por outra.
 */
export const HEALTH_CACHE_MS = 10_000

export interface HealthCache<T> {
  get: (run: () => Promise<T>, opts: { coalesce: boolean }) => Promise<T>
  reset: () => void
}

export function createHealthCache<T>(ttlMs: number, now: () => number = () => Date.now()): HealthCache<T> {
  let cached: { value: T, expiresAt: number } | null = null
  let inflight: Promise<T> | null = null

  async function refresh(run: () => Promise<T>): Promise<T> {
    const value = await run()
    cached = { value, expiresAt: now() + ttlMs }
    return value
  }

  return {
    async get(run, { coalesce }) {
      if (cached && now() < cached.expiresAt) return cached.value
      if (!coalesce) return refresh(run)
      inflight ??= refresh(run).finally(() => { inflight = null })
      return inflight
    },
    reset() {
      cached = null
      inflight = null
    },
  }
}

export interface HealthChecks { mysql: 'ok' | 'error', redis: 'ok' | 'error' }

/** Instância usada pela rota `/up`. */
export const healthCache = createHealthCache<HealthChecks>(HEALTH_CACHE_MS)

export function resetHealthCache(): void {
  healthCache.reset()
}
