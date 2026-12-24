import { getEnv } from './env.ts'
import type { Locale } from './locale.ts'

export const RESEND_API_URL = 'https://api.resend.com/emails'
const EMAIL_TIMEOUT_MS = 8000

export interface EmailMessage {
  to: string
  subject: string
  html: string
  text: string
}

/**
 * Contrato único de envio de e-mail transacional.
 * Mantém a regra de negócio desacoplada do provedor (Resend hoje; Amazon SES no futuro).
 * Consulte docs/email-migration-resend-to-ses.md para trocar o adaptador.
 */
export interface EmailProvider {
  send(message: EmailMessage): Promise<void>
}

export interface ResendConfig {
  apiKey: string
  from: string
}

export function createResendEmailProvider(
  config: ResendConfig,
  fetchFn: typeof fetch = fetch,
): EmailProvider {
  return {
    async send(message: EmailMessage): Promise<void> {
      const res = await fetchFn(RESEND_API_URL, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${config.apiKey}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          from: config.from,
          to: [message.to],
          subject: message.subject,
          html: message.html,
          text: message.text,
        }),
        signal: AbortSignal.timeout(EMAIL_TIMEOUT_MS),
      })
      if (!res.ok) {
        const body = await res.text().catch(() => '')
        throw new Error(`Resend HTTP ${res.status}: ${body.slice(0, 200)}`)
      }
    },
  }
}

/** Retorna o provedor configurado em runtime ou `null` se não houver chave configurada. */
export function getEmailProvider(): EmailProvider | null {
  const env = getEnv()
  if (env.EMAIL_PROVIDER === 'resend') {
    if (!env.RESEND_API_KEY) return null
    return createResendEmailProvider({
      apiKey: env.RESEND_API_KEY,
      from: env.EMAIL_FROM,
    })
  }
  return null
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

const RESET_COPY: Record<Locale, {
  subject: string
  greeting: (name: string) => string
  intro: string
  cta: string
  expiry: (minutes: number) => string
  ignore: string
  fallback: string
}> = {
  'pt-BR': {
    subject: 'Redefinir sua senha no Cinemaratona',
    greeting: name => `Olá, ${name}!`,
    intro: 'Recebemos uma solicitação para redefinir a senha da sua conta no Cinemaratona.',
    cta: 'Redefinir minha senha',
    expiry: m => `Este link é válido por ${m} minutos e pode ser usado apenas uma vez.`,
    ignore: 'Se você não fez esta solicitação, pode ignorar este e-mail com segurança.',
    fallback: 'Se o botão não funcionar, copie e cole este link no navegador:',
  },
  'en-US': {
    subject: 'Reset your Cinemaratona password',
    greeting: name => `Hi, ${name}!`,
    intro: 'We received a request to reset your Cinemaratona account password.',
    cta: 'Reset my password',
    expiry: m => `This link is valid for ${m} minutes and can only be used once.`,
    ignore: 'If you did not request this, you can safely ignore this email.',
    fallback: 'If the button does not work, copy and paste this link into your browser:',
  },
  'es-ES': {
    subject: 'Restablecer tu contraseña en Cinemaratona',
    greeting: name => `¡Hola, ${name}!`,
    intro: 'Recibimos una solicitud para restablecer la contraseña de tu cuenta en Cinemaratona.',
    cta: 'Restablecer mi contraseña',
    expiry: m => `Este enlace es válido por ${m} minutos y solo se puede usar una vez.`,
    ignore: 'Si no hiciste esta solicitud, puedes ignorar este correo con seguridad.',
    fallback: 'Si el botón no funciona, copia y pega este enlace en tu navegador:',
  },
}

export function buildPasswordResetEmail(input: {
  name: string
  resetUrl: string
  locale: Locale
  ttlMinutes: number
}): Omit<EmailMessage, 'to'> {
  const copy = RESET_COPY[input.locale] ?? RESET_COPY['pt-BR']
  const safeName = escapeHtml(input.name)
  const safeUrl = escapeHtml(input.resetUrl)

  const text = [
    copy.greeting(input.name),
    '',
    copy.intro,
    '',
    `${copy.cta}: ${input.resetUrl}`,
    '',
    copy.expiry(input.ttlMinutes),
    copy.ignore,
  ].join('\n')

  const html = `<!doctype html>
<html lang="${input.locale}">
  <body style="margin:0;padding:24px;background:#0b0a0f;color:#f5f5f7;font-family:Inter,Arial,sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background:#16141d;border:1px solid #2b2735;border-radius:12px;padding:28px;">
      <tr>
        <td>
          <h1 style="margin:0 0 16px;font-size:20px;color:#ffffff;">Cinemaratona</h1>
          <p style="margin:0 0 12px;font-size:15px;line-height:1.5;color:#e4e4ea;">${copy.greeting(safeName)}</p>
          <p style="margin:0 0 22px;font-size:15px;line-height:1.5;color:#c9c7d4;">${copy.intro}</p>
          <p style="margin:0 0 22px;">
            <a href="${safeUrl}" style="display:inline-block;padding:12px 22px;background:#e51923;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600;font-size:15px;">${copy.cta}</a>
          </p>
          <p style="margin:0 0 10px;font-size:13px;line-height:1.5;color:#a5a2b3;">${copy.expiry(input.ttlMinutes)}</p>
          <p style="margin:0 0 16px;font-size:13px;line-height:1.5;color:#a5a2b3;">${copy.ignore}</p>
          <p style="margin:0;font-size:12px;line-height:1.5;color:#858296;word-break:break-all;">${copy.fallback}<br>${safeUrl}</p>
        </td>
      </tr>
    </table>
  </body>
</html>`

  return { subject: copy.subject, html, text }
}
