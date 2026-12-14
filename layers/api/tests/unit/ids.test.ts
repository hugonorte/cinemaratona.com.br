import { describe, expect, it } from 'vitest'
import { isUuid, uuidv7 } from '../../server/lib/ids.ts'

describe('uuidv7', () => {
  it('gera UUID no formato v7 (versão 7, variante RFC 4122)', () => {
    const id = uuidv7()
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  })

  it('codifica o timestamp em milissegundos nos primeiros 48 bits', () => {
    const before = Date.now()
    const id = uuidv7()
    const after = Date.now()
    const ms = Number.parseInt(id.replace(/-/g, '').slice(0, 12), 16)
    expect(ms).toBeGreaterThanOrEqual(before)
    expect(ms).toBeLessThanOrEqual(after)
  })

  it('é ordenável pelo tempo de geração', async () => {
    const a = uuidv7()
    await new Promise(r => setTimeout(r, 2))
    const b = uuidv7()
    expect(a < b).toBe(true)
  })

  it('não repete em 10 mil gerações', () => {
    const set = new Set(Array.from({ length: 10_000 }, () => uuidv7()))
    expect(set.size).toBe(10_000)
  })
})

describe('isUuid', () => {
  it('aceita UUID válido e rejeita valores malformados', () => {
    expect(isUuid(uuidv7())).toBe(true)
    expect(isUuid('0190b3c2-7d1e-7abc-8def-0123456789ab')).toBe(true)
    expect(isUuid('123')).toBe(false)
    expect(isUuid('0190b3c2-7d1e-7abc-8def-0123456789aZ')).toBe(false)
    expect(isUuid('')).toBe(false)
  })
})
