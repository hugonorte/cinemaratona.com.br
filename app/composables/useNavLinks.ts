import type { RouteLocationRaw } from 'vue-router'

export interface NavLink {
  key: string
  to: RouteLocationRaw
}

/**
 * Links de navegação no idioma atual.
 * - `main` (cabeçalho e menu hamburguer): só Início e Dica rápida.
 * - `footer` (rodapé): também as seções da home.
 */
export function useNavLinks(scope: 'main' | 'footer' = 'main') {
  const localePath = useLocalePath()

  return computed<NavLink[]>(() => {
    const home = localePath('/')
    const quickTip = { key: 'quickTip', to: localePath('/dica-rapida') }
    if (scope === 'main') return [{ key: 'home', to: home }, quickTip]
    return [
      { key: 'home', to: home },
      { key: 'features', to: { path: home, hash: '#recursos' } },
      { key: 'trending', to: { path: home, hash: '#em-alta' } },
      { key: 'topRated', to: { path: home, hash: '#preferidos' } },
      { key: 'community', to: { path: home, hash: '#comunidade' } },
      quickTip,
    ]
  })
}
