<script setup lang="ts">
/**
 * Visão "Ranking": top filmes do usuário (até 100), na ordem que ele escolheu.
 * - Dono, ranking vazio: mensagem + "Adicionar Filmes" (abre a busca).
 * - Dono, com filmes: lista numerada que se reordena arrastando; adicionar mais e remover.
 * - Visitante: só a lista numerada (ou o aviso de ranking vazio).
 */
const props = defineProps<{ userId: string, own: boolean }>()
const { t } = useI18n()
const ranking = useRanking(toRef(props, 'userId'))
const searchOpen = useState('ui:rankingSearch:open', () => false)
onBeforeUnmount(() => (searchOpen.value = false))

const max = RANKING_MAX

// Compartilhar: permalink público do ranking (abre o perfil já na seção e rola até ela),
// enviado pelo WhatsApp (wa.me), onde o usuário escolhe o amigo.
const { user } = useAuth()
const profilePath = useProfilePath()
const router = useRouter()
const requestUrl = useRequestURL()
const shareUrl = computed(() => {
  if (!user.value) return null
  const permalink = `${requestUrl.origin}${router.resolve(profilePath(user.value.username, 'ranking', { scroll: true })).fullPath}`
  const text = t('profile.ranking.share.message', { n: ranking.items.value.length, link: permalink })
  return `https://wa.me/?text=${encodeURIComponent(text)}`
})
</script>

<template>
  <div class="profile-ranking">
    <ProfilePagedList
      v-if="ranking.loading.value || ranking.failed.value || (!own && ranking.items.value.length === 0)"
      :count="ranking.items.value.length"
      :loading="ranking.loading.value"
      :failed="ranking.failed.value"
      :empty-text="t('profile.empty.ranking')"
    />

    <div v-else-if="own && ranking.items.value.length === 0" class="profile-ranking__empty" data-cy="ranking-empty">
      <BaseIcon name="trophy" :size="34" class="profile-ranking__empty-icon" />
      <p class="profile-ranking__empty-text">
        {{ t('profile.empty.rankingOwn') }}
      </p>
      <BaseButton size="lg" data-cy="ranking-open-search" @click="searchOpen = true">
        <BaseIcon name="plus" :size="16" />
        {{ t('profile.ranking.cta') }}
      </BaseButton>
    </div>

    <template v-else>
      <div v-if="own" class="profile-ranking__toolbar">
        <span class="profile-ranking__count" data-cy="ranking-count">
          {{ t('profile.ranking.count', { n: ranking.items.value.length, max }) }}
        </span>
        <div class="profile-ranking__toolbar-actions">
          <BaseButton
            variant="outline"
            :disabled="ranking.full.value"
            data-cy="ranking-open-search"
            @click="searchOpen = true"
          >
            <BaseIcon name="plus" :size="15" />
            {{ t('profile.ranking.cta') }}
          </BaseButton>
          <a
            v-if="shareUrl"
            :href="shareUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="profile-ranking__share"
            :aria-label="t('profile.ranking.share.label')"
            :title="t('profile.ranking.share.label')"
            data-cy="ranking-share"
          >
            <BaseIcon name="share" :size="18" />
          </a>
        </div>
      </div>

      <RankingSortableList
        v-if="own"
        :items="ranking.items.value"
        @move="ranking.move"
        @remove="ranking.remove($event.movie)"
      />
      <ol v-else class="profile-ranking__readonly" data-cy="ranking-list">
        <ProfileMovieCard
          v-for="item in ranking.items.value"
          :key="item.movie.id"
          :movie="item.movie"
          :position="item.position"
          :rating="item.rating"
          :data-cy="`ranking-item-${item.movie.id}`"
        />
      </ol>
    </template>

    <RankingSearchModal
      v-if="own"
      :open="searchOpen"
      :ranked-ids="ranking.ids.value"
      :full="ranking.full.value"
      :add="ranking.add"
      @close="searchOpen = false"
    />
  </div>
</template>

<style lang="scss" scoped>
.profile-ranking {
  &__empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 16px;
    padding: 32px 20px;
    border: 1px dashed $border-strong;
    border-radius: $radius-md;
    text-align: center;
  }

  &__empty-icon {
    color: $red-bright;
    filter: drop-shadow(0 0 10px rgba(229, 25, 35, 0.45));
  }

  &__empty-text {
    max-width: 420px;
    color: $text-secondary;
    font-size: 0.92rem;
    line-height: 1.5;
  }

  &__toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 16px;
  }

  &__toolbar-actions {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  // Ícone de compartilhar (quadrado, mesma altura do botão ao lado).
  &__share {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 44px;
    height: 44px;
    border: 1px solid $border-strong;
    border-radius: $radius-sm;
    color: $text-primary;
    transition:
      border-color $transition,
      color $transition;

    @include hover {
      border-color: $border-hover;
      color: $red-bright;
    }

    &:focus-visible {
      outline: 2px solid $gold;
      outline-offset: 2px;
    }
  }

  &__count {
    color: $text-secondary;
    font-size: 0.88rem;
    font-weight: 600;
  }

  &__readonly {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
}
</style>
