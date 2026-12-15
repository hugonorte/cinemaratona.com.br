import type { CodegenConfig } from '@graphql-codegen/cli'

// Tipos dos resolvers do servidor (contexto tipado) e o SDL como módulo TS.
// Tipos das operações do frontend (client preset) exigem pacote fora da lista: pendente de aprovação.
const out = 'layers/api/server/graphql/generated'

const config: CodegenConfig = {
  schema: 'layers/api/server/graphql/schema.graphql',
  generates: {
    [`${out}/resolvers-types.ts`]: {
      plugins: ['typescript', 'typescript-resolvers'],
      config: {
        useTypeImports: true,
        enumsAsTypes: true,
        immutableTypes: false,
        contextType: '../context.ts#GraphQLContext',
        scalars: {
          ID: { input: 'string', output: 'string' },
        },
        mappers: {
          User: '../mappers.ts#UserParent',
          Movie: '../mappers.ts#MovieParent',
          Review: '../mappers.ts#ReviewParent',
          Friendship: '../mappers.ts#FriendshipParent',
          FriendRecommendation: '../mappers.ts#FriendRecommendationParent',
          Activity: '../mappers.ts#ActivityParent',
          RankedMovie: '../mappers.ts#RankedMovieParent',
          MovieListPage: '../mappers.ts#MovieListPageParent',
        },
      },
    },
    [`${out}/type-defs.ts`]: {
      plugins: ['./scripts/codegen-typedefs-plugin.cjs'],
    },
  },
}

export default config
