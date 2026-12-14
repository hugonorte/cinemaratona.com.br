<script setup lang="ts">
/** Card de recurso: ícone neon (traço) + título + descrição. */
defineProps<{ icon: 'tips' | 'lists' | 'ratings' | 'community', title: string, description: string }>()
</script>

<template>
  <article class="feature-card">
    <div class="feature-card__icon" aria-hidden="true">
      <svg viewBox="0 0 48 48">
        <g v-if="icon === 'tips'">
          <path d="M24 8a10 10 0 0 0-6 18v4h12v-4a10 10 0 0 0-6-18Z" />
          <line x1="19" y1="34" x2="29" y2="34" />
          <line x1="21" y1="38" x2="27" y2="38" />
          <line x1="24" y1="2" x2="24" y2="5" />
          <line x1="8" y1="18" x2="11" y2="18" />
          <line x1="37" y1="18" x2="40" y2="18" />
          <line x1="12.5" y1="7" x2="14.7" y2="9.2" />
          <line x1="35.5" y1="7" x2="33.3" y2="9.2" />
        </g>
        <path v-else-if="icon === 'lists'" d="M13 8h22a2 2 0 0 1 2 2v30l-13-8-13 8V10a2 2 0 0 1 2-2Z" />
        <polygon v-else-if="icon === 'ratings'" points="24 7 29.2 17.6 41 19.3 32.5 27.6 34.5 39.3 24 33.8 13.5 39.3 15.5 27.6 7 19.3 18.8 17.6 24 7" />
        <g v-else>
          <circle cx="19" cy="17" r="6" />
          <path d="M8 36c0-5.5 4.8-9.5 11-9.5s11 4 11 9.5Z" />
          <circle cx="32" cy="18" r="5" />
          <path d="M31 27c5.2.5 9 3.8 9 9h-8" />
        </g>
      </svg>
    </div>
    <h3 class="feature-card__title">
      {{ title }}
    </h3>
    <p class="feature-card__description">
      {{ description }}
    </p>
  </article>
</template>

<style lang="scss" scoped>
.feature-card {
  height: 100%;
  padding: 20px 16px;
  border: 1px solid transparent;
  border-radius: $radius-md;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.02) 0%, transparent 100%);
  text-align: center;
  transition: all $transition;

  @include mq(md) {
    padding: 24px 18px;
  }

  @include hover {
    border-color: rgba(229, 25, 35, 0.28);
    background: rgba(255, 255, 255, 0.03);
    transform: translateY(-4px);

    .feature-card__icon {
      transform: scale(1.1);
      filter: drop-shadow(0 0 18px rgba(255, 43, 54, 0.9));
    }
  }

  &__icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 58px;
    height: 58px;
    margin: 0 auto 16px;
    color: $red-neon;
    filter: drop-shadow(0 0 12px rgba(229, 25, 35, 0.65));
    transition:
      transform $transition,
      filter $transition;

    svg {
      width: 48px;
      height: 48px;
      fill: none;
      stroke: currentColor;
      stroke-width: 1.75;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
  }

  &__title {
    margin-bottom: 10px;
    color: $white;
    font-size: 1rem;
    font-weight: 700;
    line-height: 1.35;
  }

  &__description {
    color: $text-secondary;
    font-size: 0.875rem;
    line-height: 1.55;
  }
}
</style>
