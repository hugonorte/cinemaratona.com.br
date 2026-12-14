/**
 * Seguir / deixar de seguir outro usuário. Sem sessão, pede login.
 * Retorna o novo estado e o total de seguidores do perfil, ou null se falhar.
 */
export function useFollow() {
  const { user } = useAuth()
  const authModal = useAuthModal()
  const toast = useToast()
  const { t } = useI18n()
  const gql = useGraphql()

  async function setFollowing(
    target: { id: string, name: string },
    follow: boolean,
  ): Promise<{ followed: boolean, followers: number } | null> {
    if (!user.value) {
      toast.show(t('toast.loginToFollow'))
      authModal.open('login', { stayOnPage: true })
      return null
    }
    const field = follow ? 'followUser' : 'unfollowUser'
    const res = await gql<Record<string, { followed_by_viewer: boolean, followers_count: number }>>(
      `mutation Follow($id: ID!) { result: ${field}(user_id: $id) { followed_by_viewer followers_count } }`,
      { id: target.id },
    )
    const result = res.data?.result
    if (!result) {
      toast.show(t(`errors.${res.errors[0]?.extensions?.code ?? 'INTERNAL_SERVER_ERROR'}`))
      return null
    }
    toast.show(t(follow ? 'toast.followed' : 'toast.unfollowed', { name: target.name }))
    return { followed: result.followed_by_viewer, followers: result.followers_count }
  }

  return { setFollowing }
}
