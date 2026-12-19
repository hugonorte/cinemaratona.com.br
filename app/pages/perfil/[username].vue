<script setup lang="ts">
/**
 * Perfil público (/perfil/{username}): hero com os números totais e, abaixo, o feed com as
 * visões Feed / Favoritos / Reviews / Ranking (?secao=). Quem vê o perfil de outra pessoa
 * tem o botão "Seguir". Renderizado no servidor; os dados respeitam a visibilidade de quem vê.
 */
import { PROFILE_VIEWS } from '~/types/profile'
import type { ProfileStat, ProfileView } from '~/types/profile'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const { user: viewer, userLocale } = useAuth()
const profilePath = useProfilePath()
const localePath = useLocalePath()

const username = computed(() => String(route.params.username ?? '').toLowerCase())
const own = computed(() => viewer.value?.username === username.value)

// No próprio perfil, a preferência de idioma do usuário vence o idioma da URL (seção 8.1).
if (own.value && userLocale.value && userLocale.value !== locale.value) {
  await navigateTo(localePath(`/perfil/${username.value}`, userLocale.value))
}

const { data: profile, status } = await useProfile(username)
if (status.value === 'success' && !profile.value) {
  throw createError({ statusCode: 404, statusMessage: t('profile.notFound'), fatal: true })
}

const loading = computed(() => status.value === 'pending')

// Visão do feed na URL (?secao=favoritos), para poder compartilhar e voltar.
const view = computed<ProfileView>({
  get: () => {
    const value = String(route.query.secao ?? 'feed')
    return (PROFILE_VIEWS as readonly string[]).includes(value) ? value as ProfileView : 'feed'
  },
  set: next => router.replace(profilePath(username.value, next)),
})

const seoTitle = computed(() => {
  if (own.value) return t('me.title')
  const name = profile.value?.user.name
  if (!name) return t('nav.profile')
  if (view.value === 'ranking') return t('profile.seoTitle.ranking', { name })
  if (view.value === 'favoritos') return t('profile.seoTitle.favorites', { name })
  return t('profile.seoTitle.default', { name })
})

const seoDescription = computed(() => {
  const name = profile.value?.user.name
  if (!name) return undefined
  if (view.value === 'ranking') return t('profile.seoDescription.ranking', { name })
  if (view.value === 'favoritos') return t('profile.seoDescription.favorites', { name })
  return t('profile.seoDescription.default', { name })
})

const baseUrl = String((useRuntimeConfig().public.i18n as { baseUrl?: string } | undefined)?.baseUrl ?? 'https://cinemaratona.com.br').replace(/\/$/, '')
const profileOgImage = `${baseUrl}/images/og-profile.jpg`

useSeoMeta({
  title: () => seoTitle.value,
  ogTitle: () => `${seoTitle.value} — Cinemaratona`,
  description: () => seoDescription.value,
  ogDescription: () => seoDescription.value,
  ogImage: profileOgImage,
  ogImageAlt: () => seoTitle.value,
  twitterImage: profileOgImage,
})

// Cada número abre a lista correspondente na área principal (e rola até ela).
const statLink = (target: ProfileView) => ({
  to: profilePath(username.value, target, { scroll: true }),
  active: view.value === target,
})
const stats = computed<ProfileStat[]>(() => [
  { key: 'watched', label: t('me.stats.watched'), value: profile.value?.watched ?? 0, ...statLink('assistidos') },
  { key: 'toWatch', label: t('me.stats.toWatch'), value: profile.value?.toWatch ?? 0, ...statLink('quero-ver') },
  { key: 'evaluated', label: t('me.stats.evaluated'), value: profile.value?.evaluated ?? 0, ...statLink('avaliados') },
  { key: 'friends', label: t('me.stats.friends'), value: profile.value?.user.following_count ?? 0, ...statLink('amigos') },
])

function onFollowChange(result: { followed: boolean, followers: number }) {
  if (!profile.value) return
  profile.value = {
    ...profile.value,
    user: { ...profile.value.user, followed_by_viewer: result.followed, followers_count: result.followers },
  }
}
</script>

<template>
  <div v-if="profile" class="profile-page">
    <ProfileHero :name="profile.user.name" :stats="stats" :stats-loading="loading">
      <template #subtitle>
        <p class="profile-page__handle" data-cy="profile-username">
          @{{ profile.user.username }}
          <span class="profile-page__followers">· {{ t('profile.followers', { n: profile.user.followers_count }, profile.user.followers_count) }}</span>
        </p>
      </template>
      <template v-if="!own" #actions>
        <FollowButton :user="profile.user" @change="onFollowChange" />
      </template>
    </ProfileHero>

    <ProfileFeed v-model="view" :user-id="profile.user.id" :own="own" />

    <ProfileReleases />
  </div>
</template>

<style lang="scss" scoped>
.profile-page {
  padding-bottom: 32px;

  &__handle {
    margin-top: 4px;
    color: $text-secondary;
    font-size: 0.92rem;
    font-weight: 600;
  }

  &__followers {
    color: $text-muted;
    font-weight: 400;
  }
}
</style>
