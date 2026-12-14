import type { RouteLocationRaw } from 'vue-router'
import type { ProfileView } from '~/types/profile'

/**
 * Link para o perfil público (/perfil/{username}) no idioma atual. `view` abre direto uma das
 * visões da área principal (?secao=favoritos etc.); `scroll` leva até ela (#profile-feed).
 */
export function useProfilePath() {
  const localePath = useLocalePath()

  return (username: string, view?: ProfileView, opts: { scroll?: boolean } = {}): RouteLocationRaw => {
    const path = localePath(`/perfil/${encodeURIComponent(username)}`)
    const hash = opts.scroll ? '#profile-feed' : undefined
    if (view && view !== 'feed') return { path, query: { secao: view }, hash }
    return hash ? { path, hash } : path
  }
}
