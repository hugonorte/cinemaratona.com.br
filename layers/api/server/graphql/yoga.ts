import { EnvelopArmorPlugin } from '@escape.tech/graphql-armor'
import { GraphQLError, NoSchemaIntrospectionCustomRule } from 'graphql'
import { createSchema, createYoga } from 'graphql-yoga'
import type { Plugin, YogaServerInstance } from 'graphql-yoga'
import type { H3Event } from 'h3'
import { getEnv } from '../lib/env.ts'
import { getLogger } from '../lib/log.ts'
import { buildContext } from './context.ts'
import type { GraphQLContext } from './context.ts'
import { AppError, MESSAGES } from './errors.ts'
import { typeDefs } from './generated/type-defs.ts'
import { resolvers } from './resolvers/index.ts'

export const GRAPHQL_ENDPOINT = '/api/graphql'

/** Limites de segurança das queries (seção 10.1). */
export const ARMOR_LIMITS = {
  maxDepth: 8,
  maxAliases: 15,
  maxDirectives: 50,
  maxTokens: 1000,
  maxCost: 5000,
} as const

interface ServerContext { event: H3Event }

function isGraphQLErrorLike(value: unknown): value is GraphQLError {
  return value instanceof GraphQLError || (value instanceof Error && value.name === 'GraphQLError')
}

/**
 * Erros esperados passam sem máscara: erros de domínio (AppError), de validação/parse do
 * GraphQL e os do próprio Yoga. Qualquer outro (bug, banco fora do ar) é mascarado.
 */
function isExpectedError(error: unknown): boolean {
  if (!isGraphQLErrorLike(error)) return false
  const original = error.originalError
  return !original || original instanceof AppError || isGraphQLErrorLike(original)
}

/** Desliga a introspecção (__schema/__type) quando GRAPHQL_INTROSPECTION=false. */
function disableIntrospection(): Plugin {
  return {
    onValidate({ addValidationRule }) {
      addValidationRule(NoSchemaIntrospectionCustomRule)
    },
  }
}

export function createYogaServer(): YogaServerInstance<ServerContext, GraphQLContext> {
  const env = getEnv()
  const production = env.NODE_ENV === 'production'

  const plugins: Plugin[] = [
    EnvelopArmorPlugin({
      maxDepth: { n: ARMOR_LIMITS.maxDepth },
      maxAliases: { n: ARMOR_LIMITS.maxAliases },
      maxDirectives: { n: ARMOR_LIMITS.maxDirectives },
      maxTokens: { n: ARMOR_LIMITS.maxTokens },
      costLimit: { maxCost: ARMOR_LIMITS.maxCost },
      blockFieldSuggestion: { enabled: production },
    }) as Plugin,
  ]
  if (!env.GRAPHQL_INTROSPECTION) plugins.push(disableIntrospection())

  return createYoga<ServerContext, GraphQLContext>({
    schema: createSchema<GraphQLContext>({ typeDefs, resolvers: resolvers as any }),
    graphqlEndpoint: GRAPHQL_ENDPOINT,
    context: ({ event }) => buildContext(event),
    // CORS desligado: a API só atende a própria origem.
    cors: false,
    batching: false,
    landingPage: false,
    graphiql: env.GRAPHQL_INTROSPECTION
      ? { title: 'Cinemaratona API', headers: JSON.stringify({ 'X-Requested-With': 'cinemaratona' }) }
      : false,
    plugins,
    logging: false,
    maskedErrors: {
      // Erros de domínio (AppError) e de validação são GraphQLError e passam intactos.
      // Os inesperados vão para o log com um ID de correlação, devolvido em extensions.requestId.
      maskError(error, message) {
        if (isExpectedError(error)) return error as GraphQLError
        const requestId = crypto.randomUUID()
        const original = (error as GraphQLError)?.originalError ?? error
        getLogger().error('unexpected_error', { requestId, error: original })
        return new GraphQLError(production ? MESSAGES.internal : `${message}: ${(original as Error)?.message ?? ''}`, {
          extensions: { code: 'INTERNAL_SERVER_ERROR', requestId, http: { status: 500 } },
        })
      },
    },
  })
}

let instance: { key: string, yoga: YogaServerInstance<ServerContext, GraphQLContext> } | null = null

export function getYoga(): YogaServerInstance<ServerContext, GraphQLContext> {
  const env = getEnv()
  const key = `${env.NODE_ENV}|${env.GRAPHQL_INTROSPECTION}`
  if (instance?.key !== key) instance = { key, yoga: createYogaServer() }
  return instance.yoga
}
