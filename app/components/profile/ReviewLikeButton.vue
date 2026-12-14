<script setup lang="ts">
/**
 * Coração de curtir uma review, com o total. Alterna curtir / descurtir (otimista: muda na
 * hora e volta se a API recusar). Sem sessão, pede login. Na própria review, só mostra o total.
 */
const props = defineProps<{
  reviewId: string
  count: number
  liked: boolean
  /** A review é de quem está vendo: não pode curtir. */
  own?: boolean
}>()

const { t } = useI18n()
const { user } = useAuth()
const authModal = useAuthModal()
const toast = useToast()
const gql = useGraphql()

const liked = ref(props.liked)
const count = ref(props.count)
const busy = ref(false)
watch(() => [props.liked, props.count] as const, ([l, c]) => {
  liked.value = l
  count.value = c
})

async function toggle() {
  if (props.own || busy.value) return
  if (!user.value) {
    toast.show(t('toast.loginToLike'))
    authModal.open('login', { stayOnPage: true })
    return
  }
  const next = !liked.value
  liked.value = next
  count.value += next ? 1 : -1
  busy.value = true
  try {
    const field = next ? 'likeReview' : 'unlikeReview'
    const res = await gql<Record<string, { likes_count: number, liked_by_viewer: boolean }>>(
      `mutation ReviewLike($id: ID!) { result: ${field}(review_id: $id) { likes_count liked_by_viewer } }`,
      { id: props.reviewId },
    )
    const result = res.data?.result
    if (!result) {
      liked.value = !next
      count.value += next ? -1 : 1
      toast.show(t(`errors.${res.errors[0]?.extensions?.code ?? 'INTERNAL_SERVER_ERROR'}`))
      return
    }
    liked.value = result.liked_by_viewer
    count.value = result.likes_count
  }
  finally {
    busy.value = false
  }
}
</script>

<template>
  <span v-if="own" class="review-like review-like--own" :aria-label="t('reviewLike.count', { n: count }, count)" data-cy="review-like">
    <BaseIcon name="heart" :size="16" />
    <span class="review-like__count" aria-hidden="true">{{ count }}</span>
  </span>
  <button
    v-else
    type="button"
    class="review-like"
    :class="{ 'review-like--on': liked }"
    :aria-pressed="liked"
    :aria-label="liked ? t('reviewLike.unlike', { n: count }, count) : t('reviewLike.like', { n: count }, count)"
    data-cy="review-like"
    @click="toggle"
  >
    <BaseIcon name="heart" :filled="liked" :size="16" class="review-like__icon" />
    <span class="review-like__count" aria-hidden="true">{{ count }}</span>
  </button>
</template>

<style lang="scss" scoped>
.review-like {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 40px;
  min-height: 40px;
  padding: 6px 12px;
  border: 1px solid $border-subtle;
  border-radius: $radius-pill;
  color: $text-secondary;
  font-size: 0.85rem;
  font-weight: 600;
  transition:
    border-color $transition,
    color $transition,
    background $transition;

  &:is(button) {
    @include hover {
      border-color: $border-hover;
      color: $white;
    }
  }

  &:focus-visible {
    outline: 2px solid $gold;
    outline-offset: 2px;
  }

  &--on {
    border-color: rgba(229, 25, 35, 0.55);
    background: rgba(229, 25, 35, 0.12);
    color: $red-bright;
  }

  &--on &__icon {
    animation: review-like-pop 0.3s $ease-out;

    @include reduced-motion {
      animation: none;
    }
  }

  &--own {
    border-style: dashed;
    color: $text-muted;
  }
}

@keyframes review-like-pop {
  50% {
    transform: scale(1.3);
  }
}
</style>
