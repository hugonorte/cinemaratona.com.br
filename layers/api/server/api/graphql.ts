/**
 * Rota /api/graphql: converte o evento do h3 numa Request Web padrão e devolve a Response do
 * Yoga. Sem APIs exclusivas do Node, para rodar igual em Workers (seção 10.1).
 */
import {
  defineEventHandler,
  getRequestHeader,
  getRequestHeaders,
  getRequestURL,
  readRawBody,
  setResponseHeader,
  setResponseStatus,
} from 'h3'
import { runWithRequestDb } from '../db/client.ts'
import { getEnv } from '../lib/env.ts'
import { getLogger } from '../lib/log.ts'
import { MESSAGES } from '../graphql/errors.ts'
import { getYoga } from '../graphql/yoga.ts'

/** Limite do corpo da requisição: 100 KB. */
export const MAX_BODY_BYTES = 100 * 1024
/** Header anti-CSRF exigido em toda requisição GraphQL (formulários HTML não o enviam). */
export const CSRF_HEADER = 'x-requested-with'
export const CSRF_VALUE = 'cinemaratona'

function errorBody(code: string, message: string) {
  return { errors: [{ message, extensions: { code } }] }
}

function operationNameOf(raw: string | undefined): string | null {
  if (!raw) return null
  try {
    const body = JSON.parse(raw) as { operationName?: string, query?: string }
    if (body.operationName) return body.operationName
    return /^\s*(?:query|mutation)\s+(\w+)/.exec(body.query ?? '')?.[1]
      ?? /\{\s*(\w+)/.exec(body.query ?? '')?.[1]
      ?? null
  }
  catch {
    return null
  }
}

export default defineEventHandler(async (event) => {
  const started = Date.now()
  const env = getEnv()
  const method = event.method
  const viewer = event.context.viewer ?? null
  setResponseHeader(event, 'cache-control', viewer ? 'private, no-store' : 'no-store')
  setResponseHeader(event, 'content-language', event.context.locale ?? 'pt-BR')

  // Origin diferente da aplicação → 403 (seção 7.4).
  const origin = getRequestHeader(event, 'origin')
  if (method !== 'GET' && origin && origin !== new URL(env.APP_ORIGIN).origin) {
    setResponseStatus(event, 403)
    return errorBody('FORBIDDEN', MESSAGES.forbiddenOrigin)
  }

  const url = getRequestURL(event)
  const isGraphiqlPage = method === 'GET' && !url.searchParams.has('query') && env.GRAPHQL_INTROSPECTION
  if (!isGraphiqlPage && getRequestHeader(event, CSRF_HEADER)?.toLowerCase() !== CSRF_VALUE) {
    setResponseStatus(event, 403)
    return errorBody('FORBIDDEN', MESSAGES.csrf)
  }

  let body: string | undefined
  if (method === 'POST') {
    const declared = Number(getRequestHeader(event, 'content-length') ?? 0)
    if (declared > MAX_BODY_BYTES) {
      setResponseStatus(event, 413)
      return errorBody('BAD_USER_INPUT', 'Requisição grande demais.')
    }
    body = (await readRawBody(event, 'utf8')) ?? ''
    if (new TextEncoder().encode(body).byteLength > MAX_BODY_BYTES) {
      setResponseStatus(event, 413)
      return errorBody('BAD_USER_INPUT', 'Requisição grande demais.')
    }
  }

  const headers = new Headers()
  for (const [k, v] of Object.entries(getRequestHeaders(event))) if (v !== undefined) headers.set(k, v)
  const request = new Request(url, { method, headers, body: method === 'GET' || method === 'HEAD' ? undefined : body })

  const yogaResponse = await runWithRequestDb(event.context.cloudflare?.env, async () => getYoga().fetch(request, { event }))
  // O Yoga pode devolver um Response "ponyfill"; o h3 só reconhece o Response nativo.
  const response = new Response(await yogaResponse.text(), {
    status: yogaResponse.status,
    statusText: yogaResponse.statusText,
    headers: yogaResponse.headers,
  })

  getLogger().info('graphql', {
    requestId: event.context.requestId,
    operationName: operationNameOf(body),
    durationMs: Date.now() - started,
    userId: event.context.viewer?.id ?? null,
    status: response.status,
  })
  return response
})
