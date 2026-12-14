/**
 * Armadilhas contra bots no cadastro (createUser):
 * - honeypot: o campo `website` fica escondido no formulário; pessoa não o preenche, bot genérico sim;
 * - tempo: envio feito menos de BOT_TRAP_MIN_ELAPSED_MS depois de o formulário aparecer.
 *
 * Só pegam bots que preenchem o HTML. Quem chama a API direto omite os campos e passa: para esses,
 * vale o rate limit por IP. Por isso `form_elapsed_ms` ausente não é recusado.
 */
export const BOT_TRAP_MIN_ELAPSED_MS = 2000

export type BotTrapReason = 'honeypot' | 'too_fast'

export function detectBotTrap(input: { website?: string | null, form_elapsed_ms?: number | null }): BotTrapReason | null {
  if (input.website && input.website.trim() !== '') return 'honeypot'
  if (input.form_elapsed_ms != null && input.form_elapsed_ms < BOT_TRAP_MIN_ELAPSED_MS) return 'too_fast'
  return null
}
