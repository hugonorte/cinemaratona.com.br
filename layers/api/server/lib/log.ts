import { getEnv } from './env.ts'
import { createLogger } from './logger.ts'
import type { Logger } from './logger.ts'

let logger: { level: string, instance: Logger } | null = null

/** Logger do servidor, no nível LOG_LEVEL. */
export function getLogger(): Logger {
  const level = getEnv().LOG_LEVEL
  if (logger?.level !== level) logger = { level, instance: createLogger(level) }
  return logger.instance
}
