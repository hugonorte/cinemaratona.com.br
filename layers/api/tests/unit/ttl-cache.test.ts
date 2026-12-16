import { describe, expect, it } from 'vitest'
import { createTtlCache } from '../../server/lib/ttl-cache.ts'

function setup(opts: { max: number, ttlMs: number }) {
  let now = 0
  const cache = createTtlCache<string, string>({ ...opts, now: () => now })
  return { cache, advance: (ms: number) => { now += ms } }
}

describe('createTtlCache (cache em memória, por processo)', () => {
  it('devolve o valor guardado dentro da validade', () => {
    const { cache, advance } = setup({ max: 10, ttlMs: 1000 })
    cache.set('a', 'A')
    advance(999)
    expect(cache.get('a')).toBe('A')
  })

  it('esquece o valor depois da validade', () => {
    const { cache, advance } = setup({ max: 10, ttlMs: 1000 })
    cache.set('a', 'A')
    advance(1000)
    expect(cache.get('a')).toBeUndefined()
  })

  it('não passa do tamanho máximo: descarta o item mais antigo', () => {
    const { cache } = setup({ max: 2, ttlMs: 1000 })
    cache.set('a', 'A')
    cache.set('b', 'B')
    cache.set('c', 'C')
    expect(cache.get('a')).toBeUndefined()
    expect(cache.get('b')).toBe('B')
    expect(cache.get('c')).toBe('C')
    expect(cache.size()).toBe(2)
  })

  it('reset() esvazia o cache', () => {
    const { cache } = setup({ max: 10, ttlMs: 1000 })
    cache.set('a', 'A')
    cache.reset()
    expect(cache.get('a')).toBeUndefined()
    expect(cache.size()).toBe(0)
  })
})
