/**
 * Ciclo de vida padrão de um arquivo de integração: banco limpo, mock do TMDB próprio e
 * conexões fechadas no final.
 */
import { afterAll, beforeAll } from 'vitest'
import { startTmdbMock } from '../../../../tests/mocks/tmdb-server.ts'
import type { TmdbMock } from '../../../../tests/mocks/tmdb-server.ts'
import { closeDb } from '../../server/db/client.ts'
import { resetEnv } from '../../server/lib/env.ts'
import { closeTestDb, truncateAll } from './db.ts'

export function useIntegrationLifecycle(): { tmdb: () => TmdbMock } {
  let mock: TmdbMock | null = null

  beforeAll(async () => {
    mock = await startTmdbMock()
    process.env.TMDB_BASE_URL = mock.url
    resetEnv()
    await truncateAll()
  })

  afterAll(async () => {
    await mock?.close()
    await closeDb()
    await closeTestDb()
  })

  return {
    tmdb: () => {
      if (!mock) throw new Error('mock do TMDB ainda não iniciado')
      return mock
    },
  }
}
