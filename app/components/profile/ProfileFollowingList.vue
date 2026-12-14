<script setup lang="ts">
import type { ProfileFriend } from '~/types/profile'

/**
 * Visão "Amigos": quem o usuário segue, por nome, com link para cada perfil.
 * No próprio perfil, no topo: busca de usuários para seguir e "Convidar amigo" (WhatsApp).
 * Com a busca ativa, os resultados ocupam o lugar da lista; sem resultados, convite.
 */
const props = defineProps<{ userId: string, own: boolean }>()
const { t } = useI18n()
const { user } = useAuth()
const queries = useProfileQueries()
const profilePath = useProfilePath()
const { setFollowing } = useFollow()
const search = useUserSearch()
const inviteOpen = useState('ui:invite:open', () => false)
onBeforeUnmount(() => (inviteOpen.value = false))

const list = usePagedList(
  () => `profile:following:${props.userId}`,
  offset => queries.following(props.userId, offset),
)

const busy = ref<string | null>(null)

/** Seguir / deixar de seguir pela busca: atualiza o resultado, a lista e o número de amigos. */
async function toggleFollow(friend: ProfileFriend) {
  busy.value = friend.id
  try {
    const result = await setFollowing(friend, !friend.followed_by_viewer)
    if (!result) return
    search.setFollowed(friend.id, result.followed)
    await Promise.all([
      list.reload(),
      user.value ? refreshNuxtData(`profile:${user.value.username}`) : Promise.resolve(),
    ])
  }
  finally {
    busy.value = null
  }
}
</script>

<template>
  <div class="profile-following">
    <div v-if="own" class="profile-following__toolbar">
      <label class="profile-following__search" for="user-search-input">
        <span class="profile-following__sr">{{ t('friends.search.label') }}</span>
        <BaseIcon name="search" :size="18" class="profile-following__search-icon" />
        <input
          id="user-search-input"
          v-model="search.query.value"
          class="profile-following__input"
          type="search"
          autocomplete="off"
          :placeholder="t('friends.search.label')"
          data-cy="user-search-input"
        >
      </label>
      <BaseButton variant="outline" data-cy="invite-open" @click="inviteOpen = true">
        <BaseIcon name="user-plus" :size="16" />
        {{ t('invite.cta') }}
      </BaseButton>
    </div>

    <!-- Resultados da busca (no lugar da lista enquanto a busca está ativa). -->
    <div v-if="own && search.active.value" class="profile-following__results" aria-live="polite" data-cy="user-search-results">
      <p v-if="search.failed.value" class="profile-following__message" role="alert">
        {{ t('errors.INTERNAL_SERVER_ERROR') }}
      </p>
      <p v-else-if="search.loading.value && search.results.value.length === 0" class="profile-following__message">
        {{ t('friends.search.loading') }}
      </p>
      <div v-else-if="search.searched.value && search.results.value.length === 0" class="profile-following__empty" data-cy="user-search-empty">
        <p class="profile-following__message">
          {{ t('friends.search.noResults', { query: search.searched.value }) }}
        </p>
        <BaseButton data-cy="invite-open-empty" @click="inviteOpen = true">
          <BaseIcon name="user-plus" :size="16" />
          {{ t('invite.cta') }}
        </BaseButton>
      </div>
      <ol v-if="search.results.value.length" class="profile-following__list">
        <li v-for="friend in search.results.value" :key="friend.id" class="friend-card" :data-cy="`user-result-${friend.username}`">
          <NuxtLink :to="profilePath(friend.username)" class="friend-card__link">
            <UserAvatar :name="friend.name" :size="48" />
            <span class="friend-card__info">
              <strong class="friend-card__name">{{ friend.name }}</strong>
              <span class="friend-card__username">@{{ friend.username }}</span>
            </span>
          </NuxtLink>
          <BaseButton
            :variant="friend.followed_by_viewer ? 'outline' : 'primary'"
            class="friend-card__follow"
            :loading="busy === friend.id"
            :aria-pressed="friend.followed_by_viewer"
            data-cy="user-result-follow"
            @click="toggleFollow(friend)"
          >
            <BaseIcon :name="friend.followed_by_viewer ? 'user-check' : 'user-plus'" :size="15" />
            {{ friend.followed_by_viewer ? t('profile.following') : t('profile.follow') }}
          </BaseButton>
        </li>
      </ol>
      <div v-if="search.hasMore.value" class="profile-following__more">
        <BaseButton variant="outline" :loading="search.loading.value" @click="search.loadMore">
          {{ t('profile.loadMore') }}
        </BaseButton>
      </div>
    </div>

    <ProfilePagedList
      v-else
      :count="list.items.value.length"
      :loading="list.loading.value"
      :failed="list.failed.value"
      :has-more="list.hasMore.value"
      :loading-more="list.loadingMore.value"
      :empty-text="own ? t('profile.empty.friendsOwn') : t('profile.empty.friends')"
      @more="list.loadMore"
    >
      <li v-for="friend in list.items.value" :key="friend.id" class="friend-card" :data-cy="`friend-${friend.username}`">
        <NuxtLink :to="profilePath(friend.username)" class="friend-card__link">
          <UserAvatar :name="friend.name" :size="52" />
          <span class="friend-card__info">
            <strong class="friend-card__name">{{ friend.name }}</strong>
            <span class="friend-card__username">@{{ friend.username }}</span>
          </span>
          <span v-if="friend.followed_by_viewer && !own" class="friend-card__badge">
            <BaseIcon name="user-check" :size="14" />
            {{ t('profile.following') }}
          </span>
          <BaseIcon name="chevron-right" :size="18" class="friend-card__chevron" />
        </NuxtLink>
      </li>
    </ProfilePagedList>

    <InviteFriendModal v-if="own" :open="inviteOpen" @close="inviteOpen = false" />
  </div>
</template>

<style lang="scss" scoped>
.profile-following {
  // Mobile: busca em cima, botão embaixo ocupando a linha; sm: lado a lado.
  &__toolbar {
    display: grid;
    gap: 10px;
    margin-bottom: 16px;

    @include mq(sm) {
      grid-template-columns: minmax(0, 1fr) auto;
      align-items: center;
    }
  }

  &__search {
    position: relative;
    display: block;
  }

  &__sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }

  &__search-icon {
    position: absolute;
    top: 50%;
    left: 14px;
    color: $text-muted;
    transform: translateY(-50%);
    pointer-events: none;
  }

  &__input {
    width: 100%;
    min-height: 46px;
    padding: 10px 14px 10px 42px;
    border: 1px solid $border-strong;
    border-radius: $radius-sm;
    background: $bg-card;
    color: $white;
    font: inherit;
    font-size: 0.95rem;

    &::placeholder {
      color: $text-muted;
    }

    &::-webkit-search-cancel-button {
      appearance: none;
    }

    &:focus {
      border-color: $red-primary;
      outline: none;
    }
  }

  &__message {
    color: $text-secondary;
    font-size: 0.9rem;
    text-align: center;
  }

  &__empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 14px;
    padding: 28px 20px;
    border: 1px dashed $border-strong;
    border-radius: $radius-md;
  }

  &__list {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  &__more {
    display: flex;
    justify-content: center;
    margin-top: 16px;
  }
}

.friend-card {
  // Resultado da busca: link do perfil + botão seguir lado a lado.
  .profile-following__list & {
    display: flex;
    align-items: center;
    gap: 10px;
    padding-right: 12px;
    border: 1px solid $border-subtle;
    border-radius: $radius-md;
    background: $bg-card;
  }

  .profile-following__list &__link {
    flex: 1;
    min-width: 0;
    border: none;
    background: none;
  }

  &__link {
    display: flex;
    align-items: center;
    gap: 14px;
    min-height: 76px;
    padding: 12px;
    border: 1px solid $border-subtle;
    border-radius: $radius-md;
    background: $bg-card;
    transition:
      border-color $transition,
      background $transition;

    @include mq(sm) {
      padding: 12px 18px;
    }

    @include hover {
      border-color: $border-hover;
      background: $bg-card-hover;
    }

    &:focus-visible {
      outline: 2px solid $gold;
      outline-offset: 2px;
    }
  }

  &__info {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  &__name {
    overflow: hidden;
    color: $white;
    font-family: $font-heading;
    font-size: 0.98rem;
    font-weight: 700;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__username {
    overflow: hidden;
    color: $text-muted;
    font-size: 0.82rem;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__follow {
    flex-shrink: 0;
  }

  &__badge {
    display: none;
    align-items: center;
    gap: 5px;
    padding: 4px 10px;
    border: 1px solid rgba(229, 25, 35, 0.45);
    border-radius: $radius-pill;
    color: $red-bright;
    font-size: 0.75rem;
    font-weight: 600;

    @include mq(sm) {
      display: inline-flex;
    }
  }

  &__chevron {
    flex-shrink: 0;
    color: $text-muted;
  }
}
</style>
