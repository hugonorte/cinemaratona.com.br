import { describe, expect, it } from 'vitest'
import { BOT_TRAP_MIN_ELAPSED_MS, detectBotTrap } from '../../server/lib/bot-trap.ts'

describe('detectBotTrap', () => {
  it.each([
    [{}, 'campos omitidos (cliente da API)'],
    [{ website: null, form_elapsed_ms: null }, 'campos nulos'],
    [{ website: '', form_elapsed_ms: BOT_TRAP_MIN_ELAPSED_MS }, 'honeypot vazio e tempo no limite'],
    [{ website: '   ', form_elapsed_ms: 15000 }, 'honeypot só com espaços'],
  ])('passa: %o (%s)', (input, _caso) => {
    expect(detectBotTrap(input)).toBeNull()
  })

  it('honeypot preenchido → honeypot (mesmo com tempo de sobra)', () => {
    expect(detectBotTrap({ website: 'https://spam.example', form_elapsed_ms: 30000 })).toBe('honeypot')
  })

  it.each([0, 500, BOT_TRAP_MIN_ELAPSED_MS - 1])('envio em %i ms → too_fast', (ms) => {
    expect(detectBotTrap({ website: '', form_elapsed_ms: ms })).toBe('too_fast')
  })
})
