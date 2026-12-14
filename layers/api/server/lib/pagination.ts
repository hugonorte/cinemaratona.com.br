/** Paginação por deslocamento: a consulta pede `limit + 1` linhas para saber se há próxima página. */
export interface PageResult<T> {
  items: T[]
  hasMore: boolean
}

export function toPage<T>(rows: T[], limit: number): PageResult<T> {
  return { items: rows.slice(0, limit), hasMore: rows.length > limit }
}
