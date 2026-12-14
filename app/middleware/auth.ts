/** Páginas que exigem sessão: sem usuário, vai para /login no idioma atual. */
export default defineNuxtRouteMiddleware(() => {
  const { user } = useAuth()
  if (!user.value) return navigateTo(useLocalePath()('/login'))
})
