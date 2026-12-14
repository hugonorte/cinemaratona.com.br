<script setup lang="ts">
import type { MovieUserReview } from '~/composables/useMovieUserState'

/** Modal "Dê a sua nota para esse filme": nota de 1 a 10 (obrigatória) e review opcional. */
const props = defineProps<{
  open: boolean
  title: string
  current: MovieUserReview | null
  save: (rating: number, review: string) => Promise<boolean>
}>()
const emit = defineEmits<{ close: [] }>()

const REVIEW_MAX = 5000
const { t } = useI18n()
const rating = ref(0)
const review = ref('')
const saving = ref(false)
const showError = ref(false)

// Ao abrir, começa da avaliação atual (editar substitui a anterior).
watch(() => props.open, (open) => {
  if (!open) return
  rating.value = props.current?.rating ?? 0
  review.value = props.current?.review ?? ''
  showError.value = false
}, { immediate: true })

async function submit() {
  if (!rating.value) {
    showError.value = true
    return
  }
  saving.value = true
  try {
    if (await props.save(rating.value, review.value)) emit('close')
  }
  finally {
    saving.value = false
  }
}
</script>

<template>
  <BaseModal :open="open" size="md" labelledby="movie-review-title" @close="emit('close')">
    <form class="movie-review-modal" data-cy="review-modal" @submit.prevent="submit">
      <h2 id="movie-review-title" class="movie-review-modal__title">
        {{ t('moviePage.review.title') }}
      </h2>
      <p class="movie-review-modal__movie">
        {{ title }}
      </p>

      <p class="movie-review-modal__label">
        {{ t('moviePage.review.ratingLabel') }}
        <strong v-if="rating" class="movie-review-modal__score">{{ rating }}/10</strong>
      </p>
      <RatingScale v-model="rating" :label="t('moviePage.review.ratingLabel')" />
      <p v-if="showError && !rating" class="movie-review-modal__error" role="alert">
        {{ t('moviePage.review.ratingRequired') }}
      </p>

      <label class="movie-review-modal__label movie-review-modal__label--text" for="movie-review-text">
        {{ t('moviePage.review.textLabel') }}
      </label>
      <textarea
        id="movie-review-text"
        v-model="review"
        class="movie-review-modal__textarea"
        rows="5"
        :maxlength="REVIEW_MAX"
        :placeholder="t('moviePage.review.textPlaceholder')"
        data-cy="review-text"
      />
      <p class="movie-review-modal__counter">
        {{ review.length }}/{{ REVIEW_MAX }}
      </p>

      <BaseButton type="submit" block size="lg" :loading="saving" data-cy="review-submit">
        {{ t('moviePage.review.submit') }}
      </BaseButton>
    </form>
  </BaseModal>
</template>

<style lang="scss" scoped>
.movie-review-modal {
  &__title {
    padding-right: 36px;
    font-family: $font-heading;
    font-size: 1.2rem;
    font-weight: 700;
  }

  &__movie {
    margin: 4px 0 20px;
    color: $text-secondary;
    font-size: 0.9rem;
  }

  &__label {
    display: block;
    margin-bottom: 8px;
    color: $text-muted;
    font-size: 0.8rem;
    font-weight: 600;

    &--text {
      margin-top: 20px;
    }
  }

  &__score {
    margin-left: 6px;
    color: $gold;
  }

  &__error {
    margin-top: 8px;
    color: $red-neon;
    font-size: 0.82rem;
  }

  &__textarea {
    display: block;
    width: 100%;
    min-height: 120px;
    padding: 12px 14px;
    border: 1px solid $border-strong;
    border-radius: $radius-sm;
    background: $bg-card;
    color: $white;
    font: inherit;
    font-size: 0.92rem;
    line-height: 1.5;
    resize: vertical;

    &::placeholder {
      color: $text-muted;
    }

    &:focus {
      border-color: $red-primary;
      outline: none;
    }
  }

  &__counter {
    margin: 6px 0 18px;
    color: $text-muted;
    font-size: 0.75rem;
    text-align: right;
  }
}
</style>
