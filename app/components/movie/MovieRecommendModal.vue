<script setup lang="ts">
/**
 * Modal "Recomendar esse filme": busca apenas entre os amigos seguidos pelo usuário logado
 * e permite enviar a indicação para um único amigo por vez (anti-spam).
 */
interface RecommendFriend {
  id: string
  name: string
  username: string
}

const props = defineProps<{
  open: boolean
  movie: { id: string, title: string }
}>()
const emit = defineEmits<{ close: [] }>()

const { t } = useI18n()
const gql = useGraphql()
const toast = useToast()

const query = ref('')
const results = ref<RecommendFriend[]>([])
const selected = ref<RecommendFriend | null>(null)
const loading = ref(false)
const searched = ref('')
const failed = ref(false)
const sending = ref(false)

let timer: ReturnType<typeof setTimeout> | null = null
let seq = 0

function reset() {
  if (timer) clearTimeout(timer)
  timer = null
  seq++
  query.value = ''
  results.value = []
  selected.value = null
  loading.value = false
  searched.value = ''
  failed.value = false
  sending.value = false
}

watch(() => props.open, (open) => {
  if (!open) reset()
})

onBeforeUnmount(() => {
  if (timer) clearTimeout(timer)
})

async function runSearch(term: string) {
  const id = ++seq
  loading.value = true
  failed.value = false
  try {
    const res = await gql<{ searchMyFriends: { items: RecommendFriend[] } }>(
      `query SearchMyFriends($query: String!) {
        searchMyFriends(query: $query, offset: 0, limit: 10) {
          items { id name username }
        }
      }`,
      { query: term },
    )
    if (id !== seq) return
    if (!res.data?.searchMyFriends) {
      failed.value = true
      results.value = []
      return
    }
    results.value = res.data.searchMyFriends.items
    searched.value = term
  }
  finally {
    if (id === seq) loading.value = false
  }
}

watch(query, (val) => {
  if (timer) clearTimeout(timer)
  const term = val.trim()
  if (!term) {
    seq++
    results.value = []
    searched.value = ''
    failed.value = false
    loading.value = false
    return
  }
  timer = setTimeout(() => {
    void runSearch(term)
  }, 220)
})

function selectFriend(friend: RecommendFriend) {
  selected.value = selected.value?.id === friend.id ? null : friend
}

async function submit() {
  if (!selected.value || sending.value) return
  sending.value = true
  try {
    const friend = selected.value
    const res = await gql<{ recommendMovieToFriend: boolean }>(
      `mutation RecommendMovie($input: RecommendMovieInput!) {
        recommendMovieToFriend(input: $input)
      }`,
      { input: { movie_id_from_api: props.movie.id, friend_id: friend.id } },
    )
    if (!res.data?.recommendMovieToFriend) {
      toast.show(t(`errors.${res.errors[0]?.extensions?.code ?? 'INTERNAL_SERVER_ERROR'}`))
      return
    }
    toast.show(t('toast.recommended', { title: props.movie.title, name: friend.name }))
    emit('close')
  }
  finally {
    sending.value = false
  }
}
</script>

<template>
  <BaseModal :open="open" size="md" labelledby="movie-recommend-title" @close="emit('close')">
    <form class="movie-recommend-modal" data-cy="recommend-modal" @submit.prevent="submit">
      <h2 id="movie-recommend-title" class="movie-recommend-modal__title">
        {{ t('moviePage.recommend.title', { title: movie.title }) }}
      </h2>

      <label class="movie-recommend-modal__label" for="recommend-friend-search">
        {{ t('moviePage.recommend.searchLabel') }}
      </label>
      <span class="movie-recommend-modal__input-wrap">
        <BaseIcon name="search" :size="18" class="movie-recommend-modal__icon" />
        <input
          id="recommend-friend-search"
          v-model="query"
          class="movie-recommend-modal__input"
          type="search"
          autocomplete="off"
          :placeholder="t('moviePage.recommend.searchPlaceholder')"
          data-cy="recommend-search-input"
        >
      </span>

      <div class="movie-recommend-modal__results" aria-live="polite">
        <p v-if="!query.trim()" class="movie-recommend-modal__message">
          {{ t('moviePage.recommend.hint') }}
        </p>
        <p v-else-if="failed" class="movie-recommend-modal__message" role="alert">
          {{ t('errors.INTERNAL_SERVER_ERROR') }}
        </p>
        <p v-else-if="loading && results.length === 0" class="movie-recommend-modal__message">
          {{ t('moviePage.recommend.loading') }}
        </p>
        <p v-else-if="searched && results.length === 0" class="movie-recommend-modal__message">
          {{ t('moviePage.recommend.noResults', { query: searched }) }}
        </p>

        <ul v-if="results.length" class="movie-recommend-modal__list" role="listbox">
          <li v-for="friend in results" :key="friend.id">
            <button
              type="button"
              role="option"
              class="movie-recommend-modal__friend"
              :class="{ 'movie-recommend-modal__friend--selected': selected?.id === friend.id }"
              :aria-selected="selected?.id === friend.id"
              :data-cy="`recommend-friend-${friend.username}`"
              @click="selectFriend(friend)"
            >
              <UserAvatar :name="friend.name" :size="36" />
              <span class="movie-recommend-modal__friend-info">
                <strong class="movie-recommend-modal__friend-name">{{ friend.name }}</strong>
                <span class="movie-recommend-modal__friend-user">@{{ friend.username }}</span>
              </span>
              <BaseIcon v-if="selected?.id === friend.id" name="check" :size="18" class="movie-recommend-modal__check" />
            </button>
          </li>
        </ul>
      </div>

      <BaseButton
        type="submit"
        block
        size="lg"
        :disabled="!selected"
        :loading="sending"
        data-cy="recommend-submit"
      >
        {{ t('moviePage.recommend.submit') }}
      </BaseButton>
    </form>
  </BaseModal>
</template>

<style lang="scss" scoped>
.movie-recommend-modal {
  &__title {
    margin-bottom: 18px;
    padding-right: 36px;
    font-family: $font-heading;
    font-size: 1.15rem;
    font-weight: 700;
    line-height: 1.35;
  }

  &__label {
    display: block;
    margin-bottom: 8px;
    color: $text-secondary;
    font-size: 0.85rem;
    font-weight: 600;
  }

  &__input-wrap {
    position: relative;
    display: block;
  }

  &__icon {
    position: absolute;
    top: 50%;
    left: 14px;
    color: $text-muted;
    transform: translateY(-50%);
    pointer-events: none;
  }

  &__input {
    width: 100%;
    min-height: 48px;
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

  &__results {
    margin: 14px 0 18px;
    max-height: 240px;
    overflow-y: auto;
  }

  &__message {
    padding: 14px 8px;
    color: $text-muted;
    font-size: 0.88rem;
    text-align: center;
  }

  &__list {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  &__friend {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    padding: 10px 12px;
    border: 1px solid $border-subtle;
    border-radius: $radius-md;
    background: $bg-card;
    color: $white;
    text-align: left;
    cursor: pointer;
    transition:
      border-color $transition,
      background $transition;

    @include hover {
      border-color: $border-hover;
      background: $bg-card-hover;
    }

    &:focus-visible {
      outline: 2px solid $gold;
      outline-offset: 2px;
    }

    &--selected {
      border-color: rgba(229, 25, 35, 0.6);
      background: rgba(229, 25, 35, 0.14);
    }
  }

  &__friend-info {
    display: flex;
    flex: 1 1 0;
    flex-direction: column;
    min-width: 0;
  }

  &__friend-name {
    font-family: $font-heading;
    font-size: 0.92rem;
    font-weight: 700;
    overflow-wrap: anywhere;
  }

  &__friend-user {
    color: $text-muted;
    font-size: 0.8rem;
  }

  &__check {
    color: $red-bright;
  }
}
</style>
