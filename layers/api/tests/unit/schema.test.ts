import { readFileSync } from 'node:fs'
import { buildSchema, lexicographicSortSchema, printSchema } from 'graphql'
import { describe, expect, it } from 'vitest'
import { typeDefs } from '../../server/graphql/generated/type-defs.ts'

const schemaFile = new URL('../../server/graphql/schema.graphql', import.meta.url)

describe('contrato GraphQL', () => {
  it('snapshot do schema: falha se o contrato mudar sem querer', async () => {
    const printed = printSchema(buildSchema(readFileSync(schemaFile, 'utf8')))
    await expect(printed).toMatchFileSnapshot('./__snapshots__/schema.graphql.snap')
  })

  it('o SDL embutido (gerado pelo codegen) está em dia com schema.graphql', () => {
    const sorted = (sdl: string) => printSchema(lexicographicSortSchema(buildSchema(sdl)))
    expect(sorted(typeDefs)).toBe(sorted(readFileSync(schemaFile, 'utf8')))
  })

  it('preserva os nomes legados do contrato com o frontend', () => {
    const schema = buildSchema(typeDefs)
    const query = schema.getQueryType()!.getFields()
    const mutation = schema.getMutationType()!.getFields()
    for (const name of ['me', 'movie', 'checkUserWatchedMovie', 'checkUserAddedMovieToList', 'watchedMoviesByUser', 'getAllMoviesToBeWatched', 'TotalEvaluatedMoviesByUser']) {
      expect(query[name], name).toBeDefined()
    }
    for (const name of ['createUser', 'login', 'refreshToken', 'logout', 'updateMyLocale', 'createReview', 'markMovieAsWatched', 'markMovieAsMovieToBeWatched']) {
      expect(mutation[name], name).toBeDefined()
    }
    // Removidos (seção 6).
    expect(mutation.exportRecommendationData).toBeUndefined()
    expect(mutation.importRecommendationResults).toBeUndefined()
  })
})
