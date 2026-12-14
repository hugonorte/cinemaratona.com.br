/**
 * Carrega o usuário da sessão uma vez, no servidor; o estado chega ao navegador no payload.
 * Sem cookie não há sessão possível, então nem consulta a API.
 */
export default defineNuxtPlugin(async () => {
  if (!import.meta.server) return
  const cookie = useRequestHeaders(['cookie']).cookie
  if (!cookie) return
  await useAuth().fetchMe()
})
