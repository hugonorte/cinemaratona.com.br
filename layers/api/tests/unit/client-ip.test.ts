import { describe, expect, it } from 'vitest'
import { getClientIp } from '../../server/lib/client-ip.ts'

describe('getClientIp', () => {
  it('prefere CF-Connecting-IP', () => {
    const h = new Headers({ 'cf-connecting-ip': '203.0.113.7', 'x-forwarded-for': '198.51.100.1' })
    expect(getClientIp(h, '10.0.0.1')).toBe('203.0.113.7')
  })
  it('ignora X-Forwarded-For e cai para o IP da conexão', () => {
    const h = new Headers({ 'x-forwarded-for': '198.51.100.1, 10.0.0.2' })
    expect(getClientIp(h, '10.0.0.1')).toBe('10.0.0.1')
  })
  it('cai para o IP da conexão', () => {
    expect(getClientIp(new Headers(), '10.0.0.1')).toBe('10.0.0.1')
  })
  it('retorna "unknown" sem nenhuma informação', () => {
    expect(getClientIp(new Headers(), undefined)).toBe('unknown')
  })
})
