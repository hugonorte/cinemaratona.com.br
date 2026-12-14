<script setup lang="ts">
/** Visão "Avaliados": todas as notas do usuário (com ou sem review), mais recentes primeiro. */
const props = defineProps<{ userId: string, own: boolean }>()
const { t, locale } = useI18n()
const queries = useProfileQueries()

const list = usePagedList(
  () => `profile:rated:${props.userId}:${locale.value}`,
  offset => queries.rated(props.userId, offset),
)
</script>

<template>
  <ProfilePagedList
    :count="list.items.value.length"
    :loading="list.loading.value"
    :failed="list.failed.value"
    :has-more="list.hasMore.value"
    :loading-more="list.loadingMore.value"
    :empty-text="own ? t('profile.empty.ratedOwn') : t('profile.empty.rated')"
    @more="list.loadMore"
  >
    <ProfileMovieCard
      v-for="item in list.items.value"
      :key="item.id"
      :movie="item.movie"
      :rating="item.rating"
      :date="item.updated_at"
      :data-cy="`list-item-${item.movie.id}`"
    >
      <template v-if="item.review">
        <blockquote class="profile-rated-list__text">
          {{ item.review }}
        </blockquote>
        <ReviewLikeButton
          class="profile-rated-list__like"
          :review-id="item.id"
          :count="item.likes_count"
          :liked="item.liked_by_viewer"
          :own="own"
        />
      </template>
    </ProfileMovieCard>
  </ProfilePagedList>
</template>

<style lang="scss" scoped>
.profile-rated-list__like {
  margin-top: 10px;
}

.profile-rated-list__text {
  margin-top: 10px;
  padding-left: 12px;
  border-left: 2px solid rgba(229, 25, 35, 0.5);
  color: $text-secondary;
  font-size: 0.9rem;
  line-height: 1.6;
  white-space: pre-line;
  overflow-wrap: anywhere;
}
</style>
