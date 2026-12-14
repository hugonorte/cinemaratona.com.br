<script setup lang="ts">
import type { Activity } from '~/types/profile'

/** Um item do feed: data + frase ("marcou o filme X como favorito") + pôster ou avatar. */
const props = defineProps<{ activity: Activity }>()

const { t } = useI18n()
const shortDate = useShortDate()
const profilePath = useProfilePath()
const moviePath = useMoviePath()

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
} as const

const keypath = computed(() => `profile.activity.${KEYS[props.activity.type]}`)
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
            @{{ activity.target_user.username }}
          </NuxtLink>
        </template>
        <template #rating>
          <strong class="activity-card__rating">{{ activity.rating }}</strong>
        </template>
      </i18n-t>
    </div>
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
}
</style>
