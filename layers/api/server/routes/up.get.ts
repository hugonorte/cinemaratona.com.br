/**
 * Health check (seção 10.4): `GET /up` → {"status":"ok"}.
 * Com `?deep=1`, testa também MySQL (SELECT 1) e Redis (PING) e responde 503 se algum falhar.
 * O resultado do deep check é reaproveitado por HEALTH_CACHE_MS (proteção contra flood).
 */
import { sql } from 'drizzle-orm'
import { defineEventHandler, getQuery, setResponseHeader, setResponseStatus } from 'h3'
import { getDb, runWithRequestDb } from '../db/client.ts'
import { healthCache } from '../lib/health-cache.ts'
import { getLogger } from '../lib/log.ts'
import { getRedis } from '../lib/redis.ts'

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'cache-control', 'no-store')
  const deep = getQuery(event).deep
  if (deep !== '1' && deep !== 'true') return { status: 'ok' }

  const cfEnv = event.context.cloudflare?.env
  const checks = await healthCache.get(() => runWithRequestDb(cfEnv, async () => {
    const [mysql, redis] = await Promise.all([
      getDb().execute(sql`SELECT 1`).then(() => 'ok' as const).catch((error) => {
        getLogger().error('health_mysql_failed', { error })
        return 'error' as const
      }),
      getRedis().ping().then(r => (r === 'PONG' ? 'ok' as const : 'error' as const)).catch((error) => {
        getLogger().error('health_redis_failed', { error })
        return 'error' as const
      }),
    ])
    return { mysql, redis }
  }), { coalesce: !cfEnv })

  const ok = checks.mysql === 'ok' && checks.redis === 'ok'
  if (!ok) setResponseStatus(event, 503)
  return { status: ok ? 'ok' : 'error', checks }
})
