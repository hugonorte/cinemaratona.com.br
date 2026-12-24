import { describe, expect, it, vi } from 'vitest'
import { buildPasswordResetEmail, createResendEmailProvider, RESEND_API_URL } from '../../server/lib/email.ts'

describe('createResendEmailProvider', () => {
  it('envia POST para a API do Resend com Bearer token, remetente e destinatário', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: 'em_123' }), { status: 200 }))
    const provider = createResendEmailProvider(
      { apiKey: 're_test_key', from: 'Cinemaratona <noreply@mail.cinemaratona.com.br>' },
      fetchMock as unknown as typeof fetch,
    )

    await provider.send({
      to: 'ana@example.test',
      subject: 'Redefinir senha',
      html: '<p>Link</p>',
      text: 'Link',
    })

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe(RESEND_API_URL)
    expect(init.method).toBe('POST')
    expect((init.headers as Record<string, string>).authorization).toBe('Bearer re_test_key')
    expect(JSON.parse(String(init.body))).toEqual({
      from: 'Cinemaratona <noreply@mail.cinemaratona.com.br>',
      to: ['ana@example.test'],
      subject: 'Redefinir senha',
      html: '<p>Link</p>',
      text: 'Link',
    })
  })

  it('lança erro quando a API do Resend responde com status de falha', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('Unauthorized', { status: 401 }))
    const provider = createResendEmailProvider(
      { apiKey: 're_bad', from: 'Cinemaratona <noreply@mail.cinemaratona.com.br>' },
      fetchMock as unknown as typeof fetch,
    )

    await expect(provider.send({
      to: 'ana@example.test',
      subject: 'Teste',
      html: '<p>Teste</p>',
      text: 'Teste',
    })).rejects.toThrow(/401/)
  })
})

describe('buildPasswordResetEmail', () => {
  it.each(['pt-BR', 'en-US', 'es-ES'] as const)('gera assunto, html e texto contendo o link de redefinição em %s', (locale) => {
    const url = 'https://cinemaratona.com.br/redefinir-senha?token=abc123'
    const mail = buildPasswordResetEmail({ name: 'Ana', resetUrl: url, locale, ttlMinutes: 30 })

    expect(mail.subject.length).toBeGreaterThan(5)
    expect(mail.html).toContain(url)
    expect(mail.text).toContain(url)
    expect(mail.text).toContain('30')
  })
})
