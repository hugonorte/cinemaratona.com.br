// Plugin local do GraphQL Code Generator: gera um módulo TypeScript com o SDL do schema.
// Assim o servidor carrega o schema sem `fs` (compatível com Cloudflare Workers).
const { printSchema } = require('graphql')

module.exports = {
  plugin(schema) {
    const sdl = printSchema(schema)
    return [
      '// Gerado por `pnpm codegen` a partir de schema.graphql. Não edite.',
      `export const typeDefs: string = ${JSON.stringify(sdl)}`,
      '',
    ].join('\n')
  },
}
