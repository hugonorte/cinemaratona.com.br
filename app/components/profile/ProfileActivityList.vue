<script setup lang="ts">
/** Visão "Feed": histórico de interações, 5 por vez, do mais recente para o mais antigo. */
const props = defineProps<{ userId: string, own: boolean }>()
const { t, locale } = useI18n()
const queries = useProfileQueries()

const list = usePagedList(
  () => `profile:activity:${props.userId}:${locale.value}`,
  offset => queries.activity(props.userId, offset),
)
</script>

<template>
  <ProfilePagedList
    :count="list.items.value.length"
    :loading="list.loading.value"
    :failed="list.failed.value"
    :has-more="list.hasMore.value"
    :loading-more="list.loadingMore.value"
    :empty-text="own ? t('profile.empty.feedOwn') : t('profile.empty.feed')"
    @more="list.loadMore"
  >
    <ActivityCard v-for="item in list.items.value" :key="item.id" :activity="item" :own="own" />
  </ProfilePagedList>
</template>
