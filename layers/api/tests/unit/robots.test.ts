import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROBOTS_PATH = resolve(import.meta.dirname, '../../../../public/robots.txt')

function rulesByAgent(content: string): Map<string, string[]> {
  const map = new Map<string, string[]>()
  let current: string | null = null
  for (const raw of content.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue
    if (line.toLowerCase().startsWith('user-agent:')) {
      current = line.slice('user-agent:'.length).trim()
      if (!map.has(current)) map.set(current, [])
    }
    else if (current) {
      map.get(current)!.push(line)
    }
  }
  return map
}

describe('public/robots.txt', () => {
  it('bloqueia crawling de query strings de filtros em /filmes e /dica-rapida nos 3 idiomas', () => {
    const content = readFileSync(ROBOTS_PATH, 'utf8')
    const byAgent = rulesByAgent(content)
    const expected = [
      'Disallow: /filmes?*',
      'Disallow: /en-US/filmes?*',
      'Disallow: /es-ES/filmes?*',
      'Disallow: /dica-rapida?*',
      'Disallow: /en-US/dica-rapida?*',
      'Disallow: /es-ES/dica-rapida?*',
    ]

    for (const agent of ['*', 'OAI-SearchBot', 'PerplexityBot', 'Claude-SearchBot']) {
      const rules = byAgent.get(agent)
      expect(rules, `regras de ${agent}`).toBeDefined()
      for (const rule of expected) {
        expect(rules).toContain(rule)
      }
    }
  })
})
