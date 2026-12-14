import { getEnv } from '../lib/env.ts'

// Valida as variáveis de ambiente na inicialização: falha no boot se faltar alguma obrigatória.
export default defineNitroPlugin(() => {
  getEnv()
})
