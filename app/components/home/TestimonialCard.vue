<script setup lang="ts">
defineProps<{ name: string, quote: string }>()
</script>

<template>
  <article class="testimonial-card">
    <header class="testimonial-card__header">
      <UserAvatar :name="name" />
      <div>
        <h3 class="testimonial-card__name">
          {{ name }}
        </h3>
        <StarRating :model-value="5" :size="14" />
      </div>
    </header>
    <blockquote class="testimonial-card__quote">
      <span class="testimonial-card__mark" aria-hidden="true">“</span>{{ quote }}<span class="testimonial-card__mark testimonial-card__mark--close" aria-hidden="true">”</span>
    </blockquote>
  </article>
</template>

<style lang="scss" scoped>
.testimonial-card {
  display: flex;
  flex-direction: column;
  gap: 18px;
  height: 100%;
  padding: 22px 20px 24px;
  border: 1px solid $border-subtle;
  border-radius: $radius-lg;
  background: linear-gradient(180deg, rgba(22, 19, 26, 0.85) 0%, rgba(14, 12, 17, 0.95) 100%);
  transition:
    transform $transition,
    border-color $transition,
    box-shadow $transition;

  @include mq(md) {
    padding: 26px 26px 28px;
  }

  @include hover {
    border-color: rgba(229, 25, 35, 0.35);
    box-shadow: 0 12px 32px rgba(0, 0, 0, 0.5);
    transform: translateY(-4px);
  }

  &__header {
    display: flex;
    align-items: center;
    gap: 14px;
  }

  &__name {
    margin-bottom: 4px;
    color: $white;
    font-size: 0.98rem;
    font-weight: 700;
  }

  &__quote {
    padding: 0 6px;
    color: $text-secondary;
    font-size: 0.9rem;
    line-height: 1.65;
  }

  &__mark {
    margin-right: 4px;
    color: $red-primary;
    font-family: Georgia, serif;
    font-size: 1.9rem;
    font-weight: 700;
    line-height: 0;
    vertical-align: -0.25em;

    &--close {
      margin: 0 0 0 4px;
    }
  }
}
</style>
