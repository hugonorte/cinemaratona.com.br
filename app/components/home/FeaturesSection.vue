<script setup lang="ts">
const { t } = useI18n()
const features = ['tips', 'lists', 'ratings', 'community'] as const
</script>

<template>
  <section id="recursos" v-reveal class="features" aria-labelledby="features-title">
    <div class="container">
      <SectionHeading id="features-title" divider>
        {{ t('home.features.title') }}
      </SectionHeading>
      <ul class="features__grid">
        <li v-for="key in features" :key="key">
          <FeatureCard :icon="key" :title="t(`home.features.${key}.title`)" :description="t(`home.features.${key}.description`)" />
        </li>
      </ul>
    </div>
  </section>
</template>

<style lang="scss" scoped>
.features {
  padding: 48px 0 40px;

  @include mq(md) {
    padding: 64px 0 56px;
  }

  &__grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 12px;

    @include mq(sm) {
      grid-template-columns: repeat(2, 1fr);
      gap: 20px;
    }

    @include mq(lg) {
      grid-template-columns: repeat(4, 1fr);
      gap: 28px;
    }
  }
}
</style>
