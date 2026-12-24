import { describe, expect, it, vi } from 'vitest'
import { TURNSTILE_VERIFY_URL, verifyTurnstileToken } from '../../server/lib/turnstile.ts'

describe('verifyTurnstileToken', () => {
  it('rejeita token vazio sem fazer chamada de rede', async () => {
    const fetchMock = vi.fn()
    const ok = await verifyTurnstileToken({ secret: 'sec', token: '   ', ip: '203.0.113.1' }, fetchMock as unknown as typeof fetch)
    expect(ok).toBe(false)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('envia secret, response e remoteip via POST e retorna true quando Cloudflare aprova', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ success: true }), { status: 200 }))
    const ok = await verifyTurnstileToken(
      { secret: 'secret-key', token: 'tok-123', ip: '203.0.113.5' },
      fetchMock as unknown as typeof fetch,
    )
    expect(ok).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe(TURNSTILE_VERIFY_URL)
    expect(init.method).toBe('POST')
    const params = new URLSearchParams(String(init.body))
    expect(params.get('secret')).toBe('secret-key')
    expect(params.get('response')).toBe('tok-123')
    expect(params.get('remoteip')).toBe('203.0.113.5')
  })

  it('retorna false quando Cloudflare recusa o token (success: false)', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ success: false }), { status: 200 }))
    const ok = await verifyTurnstileToken(
      { secret: 'secret-key', token: 'tok-invalido' },
      fetchMock as unknown as typeof fetch,
    )
    expect(ok).toBe(false)
  })

  it('falha fechado (retorna false) em erro HTTP ou erro de rede', async () => {
    const httpErr = vi.fn().mockResolvedValue(new Response('error', { status: 500 }))
    expect(await verifyTurnstileToken({ secret: 'sec', token: 'tok' }, httpErr as unknown as typeof fetch)).toBe(false)

    const netErr = vi.fn().mockRejectedValue(new Error('network down'))
    expect(await verifyTurnstileToken({ secret: 'sec', token: 'tok' }, netErr as unknown as typeof fetch)).toBe(false)
  })
})
