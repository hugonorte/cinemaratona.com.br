import { Redis } from '@upstash/redis'
import { getEnv } from './env.ts'

/**
 * Redis via REST (@upstash/redis): funciona em Node e Workers sem conexão TCP persistente.
 * Guarda só estado efêmero (sessões, rate limit, locks, cache negativo). NUNCA dados de filmes.
 */
let client: Redis | null = null
let clientKey = ''

export function getRedis(): Redis {
  const env = getEnv()
  const key = `${env.REDIS_REST_URL}|${env.REDIS_REST_TOKEN}`
  if (!client || clientKey !== key) {
    client = new Redis({ url: env.REDIS_REST_URL, token: env.REDIS_REST_TOKEN, enableTelemetry: false })
    clientKey = key
  }
  return client
}

/** Monta uma chave com o prefixo `REDIS_PREFIX` (ex.: `cr:auth:rt:{jti}`). */
export function rkey(...parts: Array<string | number>): string {
  return `${getEnv().REDIS_PREFIX}${parts.join(':')}`
}
