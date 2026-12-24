import { z } from 'zod'
import { parseKeyList } from './jwt.ts'

/**
 * Variáveis de ambiente do servidor (seção 12.1), validadas com zod e lidas em TEMPO DE EXECUÇÃO.
 * Nenhuma delas vai para o bundle do navegador nem para `runtimeConfig.public`.
 */
const int = (def: number) => z.coerce.number().int().positive().default(def)
const bool = z.enum(['true', 'false', '1', '0']).transform(v => v === 'true' || v === '1')
const keyList = z.string().min(1).superRefine((value, ctx) => {
  try {
    parseKeyList(value)
  }
  catch (e) {
    ctx.addIssue({ code: 'custom', message: (e as Error).message })
  }
})

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  APP_ORIGIN: z.url(),

  DATABASE_URL: z.string().regex(/^mysql:\/\//, 'deve começar com mysql://'),
  DB_POOL_MAX: int(5),

  REDIS_REST_URL: z.url(),
  REDIS_REST_TOKEN: z.string().min(1),
  REDIS_PREFIX: z.string().default('cr:'),

  JWT_ACCESS_SECRETS: keyList,
  JWT_REFRESH_SECRETS: keyList,
  JWT_ISSUER: z.string().min(1),
  JWT_AUDIENCE: z.string().min(1),
  JWT_ACCESS_TTL_SECONDS: int(600),
  JWT_REFRESH_TTL_SECONDS: int(2_592_000),

  BCRYPT_COST: z.coerce.number().int().min(4).max(15).default(10),

  GRAPHQL_INTROSPECTION: bool.optional(),
  LIST_MAX_ITEMS: int(200),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),

  // TMDB (seção 0.8): só no servidor.
  TMDB_ACCESS_TOKEN: z.string().min(1),
  TMDB_API_KEY: z.string().optional(),
  TMDB_BASE_URL: z.url().default('https://api.themoviedb.org/3'),
  TMDB_NEGATIVE_CACHE_TTL_SECONDS: int(3600),
  /** Validade dos streamings do Brasil gravados no MySQL (padrão: 24 h). */
  TMDB_PROVIDERS_TTL_SECONDS: int(86_400),
  /** Validade das listas da home (em alta, preferidos) gravadas no MySQL (padrão: 6 h). */
  TMDB_LISTS_TTL_SECONDS: int(21_600),

  // Google OAuth: só no servidor.
  ID_CLIENTE_OAUTH: z.string().min(1).optional(),
  CHAVE_SECRETA_CLIENTE_OAUTH: z.string().min(1).optional(),

  // Verificação de origem (Cloudflare Transform Rule → header X-Origin-Verify).
  ORIGIN_VERIFY_SECRET: z.string().min(32).optional(),

  // Cloudflare Turnstile: validação anti-bot no cadastro e recuperação de senha (só no servidor).
  TURNSTILE_SECRET_KEY: z.string().min(1).optional(),

  // E-mail transacional (abstraído por lib/email.ts; hoje Resend, migrável para Amazon SES).
  EMAIL_PROVIDER: z.enum(['resend']).default('resend'),
  RESEND_API_KEY: z.string().min(1).optional(),
  EMAIL_FROM: z.string().min(1).default('Cinemaratona <noreply@mail.cinemaratona.com.br>'),
})

type Parsed = z.infer<typeof schema>
export type Env = Omit<Parsed, 'GRAPHQL_INTROSPECTION'> & { GRAPHQL_INTROSPECTION: boolean }

export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = schema.safeParse(source)
  if (!result.success) {
    // Só os nomes das variáveis e o motivo; nunca os valores.
    const problems = result.error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join('; ')
    throw new Error(`Variáveis de ambiente inválidas: ${problems}`)
  }
  const data = result.data
  return {
    ...data,
    GRAPHQL_INTROSPECTION: data.GRAPHQL_INTROSPECTION ?? data.NODE_ENV !== 'production',
  }
}

let cached: Env | null = null

/** Lê `process.env` na primeira chamada (em Workers, populado pelo `nodejs_compat`). */
export function getEnv(): Env {
  cached ??= parseEnv(process.env)
  return cached
}

/** Só para testes: força a releitura das variáveis. */
export function resetEnv(): void {
  cached = null
}
