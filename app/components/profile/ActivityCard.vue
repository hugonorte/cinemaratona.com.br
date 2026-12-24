<script setup lang="ts">
import type { Activity } from '~/types/profile'

/** Um item do feed: data + frase ("marcou o filme X como favorito") + pôster ou avatar. */
const props = withDefaults(defineProps<{ activity: Activity, own?: boolean }>(), { own: false })

const { t } = useI18n()
const shortDate = useShortDate()
const profilePath = useProfilePath()
const moviePath = useMoviePath()
const gql = useGraphql()
const toast = useToast()

const KEYS = {
  FAVORITE: 'favorite',
  WATCHED: 'watched',
  TO_WATCH: 'toWatch',
  REVIEW: 'review',
  RATING: 'rating',
  FOLLOW: 'follow',
  RANKING: 'ranking',
  REVIEW_LIKE: 'reviewLike',
  REVIEW_LIKED: 'reviewLiked',
  RECOMMENDATION: 'recommendation',
  REC_LIKED: 'recLiked',
} as const

const keypath = computed(() => `profile.activity.${KEYS[props.activity.type]}`)
const canLikeRecommendation = computed(() => props.own && props.activity.type === 'RECOMMENDATION')
const showFullName = computed(() => props.activity.type === 'RECOMMENDATION' || props.activity.type === 'REC_LIKED')

const liked = ref(Boolean(props.activity.liked))
const liking = ref(false)
watch(() => props.activity.liked, (val) => {
  liked.value = Boolean(val)
})

async function toggleLike() {
  if (!canLikeRecommendation.value || liking.value) return
  const next = !liked.value
  liked.value = next
  liking.value = true
  try {
    const field = next ? 'likeRecommendation' : 'unlikeRecommendation'
    const res = await gql<Record<string, { id: string, liked: boolean }>>(
      `mutation RecommendationLike($id: ID!) { result: ${field}(activity_id: $id) { id liked } }`,
      { id: props.activity.id },
    )
    const result = res.data?.result
    if (!result) {
      liked.value = !next
      toast.show(t(`errors.${res.errors[0]?.extensions?.code ?? 'INTERNAL_SERVER_ERROR'}`))
      return
    }
    liked.value = result.liked
  }
  finally {
    liking.value = false
  }
}
</script>

<template>
  <li class="activity-card" :data-cy="`activity-${activity.type.toLowerCase()}`">
    <NuxtLink
      v-if="activity.movie"
      :to="moviePath(activity.movie.id)"
      class="activity-card__thumb"
      :aria-label="t('profile.openMovie', { title: activity.movie.title })"
    >
      <MoviePoster :path="activity.movie.poster_path" :title="activity.movie.title" size="w185" />
    </NuxtLink>
    <NuxtLink
      v-else-if="activity.target_user"
      :to="profilePath(activity.target_user.username)"
      class="activity-card__thumb activity-card__thumb--avatar"
      tabindex="-1"
      aria-hidden="true"
    >
      <UserAvatar :name="activity.target_user.name" :size="56" />
    </NuxtLink>

    <div class="activity-card__body">
      <time class="activity-card__date" :datetime="activity.created_at">{{ shortDate(activity.created_at) }}</time>
      <i18n-t :keypath="keypath" tag="p" class="activity-card__text" scope="global">
        <template #movie>
          <NuxtLink v-if="activity.movie" :to="moviePath(activity.movie.id)" class="activity-card__movie">
            {{ activity.movie.title }}
          </NuxtLink>
        </template>
        <template #user>
          <NuxtLink v-if="activity.target_user" :to="profilePath(activity.target_user.username)" class="activity-card__user">
            {{ showFullName ? activity.target_user.name : `@${activity.target_user.username}` }}
          </NuxtLink>
        </template>
        <template #rating>
          <strong class="activity-card__rating">{{ activity.rating }}</strong>
        </template>
      </i18n-t>
    </div>

    <button
      v-if="canLikeRecommendation"
      type="button"
      class="activity-card__like"
      :class="{ 'activity-card__like--on': liked }"
      :aria-pressed="liked"
      :aria-label="liked ? t('profile.activity.unlikeRecommendation') : t('profile.activity.likeRecommendation')"
      :title="liked ? t('profile.activity.unlikeRecommendation') : t('profile.activity.likeRecommendation')"
      :disabled="liking"
      data-cy="recommendation-like"
      @click="toggleLike"
    >
      <BaseIcon name="heart" :filled="liked" :size="18" class="activity-card__like-icon" />
    </button>
  </li>
</template>

<style lang="scss" scoped>
.activity-card {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px;
  border: 1px solid $border-subtle;
  border-left: 3px solid $red-primary;
  border-radius: $radius-md;
  background: $bg-card;
  transition:
    border-color $transition,
    background $transition;

  @include mq(sm) {
    gap: 18px;
    padding: 14px 18px;
  }

  @include hover {
    border-color: $border-hover;
    background: $bg-card-hover;
  }

  &__thumb {
    display: block;
    flex-shrink: 0;
    width: 52px;
    aspect-ratio: 2 / 3;
    overflow: hidden;
    border: 1px solid $border-strong;
    border-radius: $radius-sm;

    @include mq(sm) {
      width: 60px;
    }

    &--avatar {
      display: flex;
      align-items: center;
      justify-content: center;
      aspect-ratio: auto;
      border: none;
    }
  }

  &__body {
    flex: 1 1 0;
    min-width: 0;
  }

  &__date {
    display: block;
    margin-bottom: 4px;
    color: $gold;
    font-family: $font-heading;
    font-size: 0.78rem;
    font-weight: 700;
    letter-spacing: 0.04em;
  }

  &__text {
    color: $text-secondary;
    font-size: 0.92rem;
    line-height: 1.5;
    overflow-wrap: anywhere;
  }

  &__movie,
  &__user {
    color: $white;
    font-weight: 600;
    text-align: left;
    text-decoration: underline;
    text-decoration-color: rgba(229, 25, 35, 0.6);
    text-underline-offset: 3px;
    transition: color $transition;

    @include hover {
      color: $red-bright;
    }
  }

  &__rating {
    color: $gold;
  }

  &__like {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 40px;
    height: 40px;
    border: 1px solid $border-subtle;
    border-radius: $radius-pill;
    background: rgba(255, 255, 255, 0.03);
    color: $text-secondary;
    cursor: pointer;
    transition:
      border-color $transition,
      background $transition,
      color $transition;

    @include hover {
      border-color: $border-hover;
      color: $white;
    }

    &:focus-visible {
      outline: 2px solid $gold;
      outline-offset: 2px;
    }

    &:disabled {
      opacity: 0.5;
      cursor: default;
    }

    &--on {
      border-color: rgba(229, 25, 35, 0.55);
      background: rgba(229, 25, 35, 0.14);
      color: $red-bright;

      @include hover {
        border-color: rgba(229, 25, 35, 0.75);
        color: $red-bright;
      }
    }

    &--on &-icon {
      animation: activity-like-pop 0.3s $ease-out;

      @include reduced-motion {
        animation: none;
      }
    }
  }
}

@keyframes activity-like-pop {
  50% {
    transform: scale(1.25);
  }
}
</style>
