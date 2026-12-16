import { describe, expect, it } from 'vitest'
import { createHealthCache } from '../../server/lib/health-cache.ts'

type Checks = { mysql: 'ok' | 'error', redis: 'ok' | 'error' }
const OK: Checks = { mysql: 'ok', redis: 'ok' }

/** Relógio controlado pelo teste e uma verificação que conta quantas vezes rodou. */
function setup(ttlMs = 10_000) {
  let now = 1_000_000
  const cache = createHealthCache<Checks>(ttlMs, () => now)
  let calls = 0
  let next: Checks = OK
  const run = async () => { calls++; return next }
  return {
    cache,
    run,
    calls: () => calls,
    advance: (ms: number) => { now += ms },
    setNext: (c: Checks) => { next = c },
  }
}

describe('createHealthCache (/up?deep=1)', () => {
  it('reaproveita o resultado dentro da janela, sem tocar MySQL/Redis de novo', async () => {
    const t = setup()
    expect(await t.cache.get(t.run, { coalesce: true })).toEqual(OK)
    t.advance(9_999)
    expect(await t.cache.get(t.run, { coalesce: true })).toEqual(OK)
    expect(t.calls()).toBe(1)
  })

  it('verifica de novo quando a janela expira', async () => {
    const t = setup()
    await t.cache.get(t.run, { coalesce: true })
    t.advance(10_000)
    t.setNext({ mysql: 'ok', redis: 'error' })
    expect(await t.cache.get(t.run, { coalesce: true })).toEqual({ mysql: 'ok', redis: 'error' })
    expect(t.calls()).toBe(2)
  })

  it('também guarda falhas (um flood com o banco fora do ar não o martela)', async () => {
    const t = setup()
    t.setNext({ mysql: 'error', redis: 'ok' })
    await t.cache.get(t.run, { coalesce: true })
    t.advance(5_000)
    expect(await t.cache.get(t.run, { coalesce: true })).toEqual({ mysql: 'error', redis: 'ok' })
    expect(t.calls()).toBe(1)
  })

  it('com coalesce, chamadas simultâneas compartilham uma única verificação', async () => {
    const t = setup()
    const results = await Promise.all(Array.from({ length: 20 }, () => t.cache.get(t.run, { coalesce: true })))
    expect(results.every(r => r === results[0])).toBe(true)
    expect(t.calls()).toBe(1)
  })

  it('sem coalesce (Workers), não compartilha a promise em andamento, mas guarda o resultado', async () => {
    const t = setup()
    await Promise.all([t.cache.get(t.run, { coalesce: false }), t.cache.get(t.run, { coalesce: false })])
    expect(t.calls()).toBe(2)
    await t.cache.get(t.run, { coalesce: false })
    expect(t.calls()).toBe(2)
  })

  it('se a verificação lançar erro, não fica presa: a próxima chamada tenta de novo', async () => {
    const t = setup()
    await expect(t.cache.get(async () => { throw new Error('x') }, { coalesce: true })).rejects.toThrow('x')
    expect(await t.cache.get(t.run, { coalesce: true })).toEqual(OK)
  })

  it('reset() descarta o resultado guardado', async () => {
    const t = setup()
    await t.cache.get(t.run, { coalesce: true })
    t.cache.reset()
    await t.cache.get(t.run, { coalesce: true })
    expect(t.calls()).toBe(2)
  })
})
