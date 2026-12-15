import { describe, expect, it } from 'vitest'
import { fillRelated, relatedFilters } from '../../server/services/related.service.ts'
import type { TmdbRelatedFilter, TmdbSearchResult } from '../../server/services/tmdb.service.ts'

const person = (id: number) => ({ id, name: `P${id}`, character: null, profilePath: null })
const movies = (...ids: number[]): TmdbSearchResult[] => ids.map(id => ({ id, title: `M${id}` }))

describe('relatedFilters', () => {
  it('ator principal → diretores → segundo ator → gêneros, na ordem', () => {
    const credits = { cast: [person(1), person(2), person(3)], directors: [{ id: 9, name: 'D' }] }
    expect(relatedFilters(credits, [28, 12])).toEqual([
      { withCast: 1 },
      { withCrew: 9 },
      { withCast: 2 },
      { withGenre: 28 },
      { withGenre: 12 },
    ])
  })

  it('pula o que faltar (sem créditos, elenco de um só)', () => {
    expect(relatedFilters(null, [18])).toEqual([{ withGenre: 18 }])
    expect(relatedFilters({ cast: [person(1)], directors: [] }, [])).toEqual([{ withCast: 1 }])
  })
})

describe('fillRelated', () => {
  const filters: TmdbRelatedFilter[] = [{ withCast: 1 }, { withCrew: 9 }, { withGenre: 28 }]

  it('4 do ator principal: não consulta os próximos', async () => {
    const calls: TmdbRelatedFilter[] = []
    const result = await fillRelated(filters, 100, async (f) => {
      calls.push(f)
      return movies(1, 2, 3, 4, 5)
    })
    expect(result!.map(m => m.id)).toEqual([1, 2, 3, 4])
    expect(calls).toEqual([{ withCast: 1 }])
  })

  it('completa com os próximos, sem o próprio filme e sem repetir', async () => {
    const byFilter = new Map<string, TmdbSearchResult[]>([
      ['withCast', movies(100, 1)],
      ['withCrew', movies(1, 2)],
      ['withGenre', movies(3, 4, 5)],
    ])
    const result = await fillRelated(filters, 100, async f => byFilter.get(Object.keys(f)[0]!)!)
    expect(result!.map(m => m.id)).toEqual([1, 2, 3, 4])
  })

  it('menos de 4 no total: devolve o que achou', async () => {
    const result = await fillRelated(filters, 100, async () => movies(7))
    expect(result!.map(m => m.id)).toEqual([7])
  })

  it('TMDB falhou num passo → null (não grava lista incompleta)', async () => {
    const result = await fillRelated(filters, 100, async f => ('withCrew' in f ? null : movies(1)))
    expect(result).toBeNull()
  })
})
