/**
 * Middleware de verificação de origem (prefixo `00.` para rodar antes de `auth.ts`).
 * Quando `ORIGIN_VERIFY_SECRET` está definido, rejeita com 403 requisições sem o header
 * `X-Origin-Verify` válido (exceto `GET /up` puro), bloqueando bypass direto ao IP da origem.
 */
import { createError, defineEventHandler, getRequestHeader } from 'h3'
import { getEnv } from '../lib/env.ts'
import { isOriginVerified, ORIGIN_VERIFY_HEADER } from '../lib/origin-verify.ts'

export default defineEventHandler((event) => {
  const ok = isOriginVerified({
    secret: getEnv().ORIGIN_VERIFY_SECRET,
    header: getRequestHeader(event, ORIGIN_VERIFY_HEADER),
    method: event.method,
    path: event.path,
  })
  if (!ok) {
    throw createError({ statusCode: 403, statusMessage: 'Forbidden' })
  }
})
