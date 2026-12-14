<script setup lang="ts">
/**
 * Depoimentos em carrossel: 1 card no celular, 3 a partir de md (os extras são ocultados
 * por CSS, sem medir a tela em JavaScript). Os pontos avançam um depoimento por vez.
 */
const { t } = useI18n()

// Depoimentos ilustrativos em i18n (home.testimonials.items.0..N-1)
const COUNT = 5
const items = computed(() =>
  Array.from({ length: COUNT }, (_, i) => ({
    name: t(`home.testimonials.items.${i}.name`),
    quote: t(`home.testimonials.items.${i}.quote`),
  })),
)

const current = ref(0)
const visible = computed(() =>
  [0, 1, 2].map(offset => items.value[(current.value + offset) % items.value.length]!),
)
</script>

<template>
  <section id="comunidade" v-reveal class="testimonials" aria-labelledby="testimonials-title">
    <div class="container">
      <SectionHeading id="testimonials-title">
        {{ t('home.testimonials.title') }}
      </SectionHeading>

      <ul class="testimonials__grid" aria-live="polite">
        <li v-for="(item, index) in visible" :key="`${current}-${index}`" class="testimonials__item">
          <TestimonialCard :name="item.name" :quote="item.quote" />
        </li>
      </ul>

      <CarouselDots v-model="current" :count="items.length" :label="t('home.testimonials.navigate')" />
    </div>
  </section>
</template>

<style lang="scss" scoped>
.testimonials {
  padding: 44px 0 56px;

  @include mq(md) {
    padding: 52px 0 72px;
  }

  &__grid {
    display: grid;
    gap: 24px;
    margin-top: 28px;

    @include mq(md) {
      grid-template-columns: repeat(3, 1fr);
      margin-top: 34px;
    }
  }

  &__item {
    animation: testimonials-in 0.4s $ease-out;

    // No celular só o primeiro aparece
    &:not(:first-child) {
      display: none;

      @include mq(md) {
        display: block;
      }
    }

    @include reduced-motion {
      animation: none;
    }
  }
}

@keyframes testimonials-in {
  from {
    opacity: 0;
    transform: translateY(8px);
  }

  to {
    opacity: 1;
    transform: none;
  }
}
</style>
