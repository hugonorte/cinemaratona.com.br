/**
 * Logs estruturados: uma linha JSON por evento, só com `console` (Node e Workers).
 * Campos sensíveis são redigidos em qualquer nível de aninhamento (seção 10.3).
 */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error'

const LEVELS: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 }

const SENSITIVE_KEYS = new Set([
  'password',
  'password_hash',
  'access_token',
  'refresh_token',
  'authorization',
  'cookie',
  'set-cookie',
  'email',
])

const REDACTED = '[REDACTED]'

/** Mensagens de erro do Drizzle trazem os valores da query ("params: ..."): nunca vão para o log. */
function scrubMessage(text: string | undefined): string | undefined {
  return text?.replace(/\nparams: [^\n]*/g, '\nparams: [REDACTED]')
}

export function redact(value: unknown, seen = new WeakSet<object>()): unknown {
  if (value === null || typeof value !== 'object') return value
  if (seen.has(value)) return '[Circular]'
  seen.add(value)
  if (Array.isArray(value)) return value.map(v => redact(v, seen))
  if (value instanceof Error) {
    const out: Record<string, unknown> = { name: value.name, message: scrubMessage(value.message), stack: scrubMessage(value.stack) }
    const code = (value as { code?: unknown }).code
    if (typeof code === 'string') out.code = code
    if (value.cause !== undefined) out.cause = redact(value.cause, seen)
    return out
  }
  const out: Record<string, unknown> = {}
  for (const [key, v] of Object.entries(value)) {
    out[key] = SENSITIVE_KEYS.has(key.toLowerCase()) ? REDACTED : redact(v, seen)
  }
  return out
}

export interface LogFields {
  requestId?: string
  operationName?: string | null
  durationMs?: number
  userId?: string | null
  status?: number
  [key: string]: unknown
}

export interface Logger {
  debug: (msg: string, fields?: LogFields) => void
  info: (msg: string, fields?: LogFields) => void
  warn: (msg: string, fields?: LogFields) => void
  error: (msg: string, fields?: LogFields) => void
}

export function createLogger(minLevel: LogLevel = 'info'): Logger {
  const write = (level: LogLevel, msg: string, fields: LogFields = {}) => {
    if (LEVELS[level] < LEVELS[minLevel]) return
    const line = JSON.stringify({ time: new Date().toISOString(), level, msg, ...(redact(fields) as object) })
    if (level === 'error') console.error(line)
    else console.log(line)
  }
  return {
    debug: (m, f) => write('debug', m, f),
    info: (m, f) => write('info', m, f),
    warn: (m, f) => write('warn', m, f),
    error: (m, f) => write('error', m, f),
  }
}
