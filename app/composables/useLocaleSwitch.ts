import { toGraphqlLocale } from '../../layers/api/server/lib/locale'
import type { Locale } from '../../layers/api/server/lib/locale'
import type { AuthUser } from './useAuth'

/**
 * Troca o idioma da interface. Com usuário logado, grava a preferência em users.locale
 * (ela vence o idioma da URL nos próximos acessos, seção 8.1).
 */
export function useLocaleSwitch() {
  const { setLocale } = useI18n()
  const switchLocalePath = useSwitchLocalePath()
  const { user } = useAuth()
  const gql = useGraphql()

  async function switchTo(code: Locale): Promise<void> {
    if (user.value) {
      const res = await gql<{ updateMyLocale: AuthUser }>(
        `mutation UpdateMyLocale($locale: Locale!) { updateMyLocale(locale: $locale) { id name username locale } }`,
        { locale: toGraphqlLocale(code) },
      )
      if (res.data?.updateMyLocale) user.value = res.data.updateMyLocale
    }
    const target = switchLocalePath(code)
    await setLocale(code)
    await navigateTo(target)
  }

  return { switchTo }
}
