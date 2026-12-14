<script setup lang="ts">
/** Hero: foto de sala de cinema com letreiro + chamada principal. */
const { t } = useI18n()
const localePath = useLocalePath()
const { user } = useAuth()
const authModal = useAuthModal()
</script>

<template>
  <section id="inicio" class="hero" aria-labelledby="hero-title">
    <div class="container hero__grid">
      <div class="hero__content">
        <h1 id="hero-title" class="hero__title">
          <span class="hero__title-line">{{ t('home.hero.titleLine1') }}</span>
          <span class="hero__title-line hero__title-line--red">{{ t('home.hero.titleLine2') }}</span>
        </h1>
        <p class="hero__subtitle">
          {{ t('home.hero.subtitle') }}
        </p>
        <div class="hero__cta">
          <BaseButton v-if="user" size="lg" :to="{ path: localePath('/'), hash: '#em-alta' }">
            {{ t('home.hero.explore') }}
          </BaseButton>
          <BaseButton v-else size="lg" @click="authModal.open('register')">
            {{ t('auth.register') }}
          </BaseButton>
          <p class="hero__proof">
            <BaseIcon name="star" filled :size="16" class="hero__proof-icon" />
            <span>{{ t('home.hero.socialProof') }}</span>
          </p>
        </div>
      </div>

      <div class="hero__visual">
        <img
          class="hero__photo"
          src="/images/hero-cinema.jpg"
          :alt="t('home.hero.photoAlt')"
          width="736"
          height="1288"
          fetchpriority="high"
        >
        <CinemaMarquee class="hero__marquee" />
        <AudienceSilhouettes class="hero__audience" />
      </div>
    </div>
  </section>
</template>

<style lang="scss" scoped>
.hero {
  position: relative;
  overflow: hidden;
  padding: 20px 0 36px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.05);

  @include mq(md) {
    padding: 24px 0 42px;
  }

  &::before {
    content: '';
    position: absolute;
    inset: 0;
    pointer-events: none;
    background:
      radial-gradient(circle at 26% 52%, rgba(229, 25, 35, 0.22) 0%, transparent 52%),
      radial-gradient(circle at 78% 35%, rgba(229, 25, 35, 0.14) 0%, transparent 48%);
  }

  // Mobile: texto primeiro (o que importa acima da dobra), foto depois.
  // A partir de md: foto à esquerda, texto à direita (como no design).
  &__grid {
    position: relative;
    display: grid;
    gap: 28px;

    @include mq(md) {
      grid-template-columns: 1.05fr 1fr;
      align-items: center;
      gap: 44px;
      min-height: 470px;
    }
  }

  &__content {
    position: relative;
    z-index: 4;
    text-align: center;

    @include mq(md) {
      order: 2;
      max-width: 520px;
      text-align: left;
    }
  }

  &__title {
    margin-bottom: 16px;
    font-family: $font-display;
    font-size: clamp(2.7rem, 11vw, 4.95rem);
    font-weight: 400;
    letter-spacing: 0.02em;
    line-height: 0.94;
    text-transform: uppercase;

    @include mq(md) {
      margin-bottom: 20px;
      font-size: clamp(3.3rem, 5.6vw, 4.95rem);
    }
  }

  &__title-line {
    display: block;
    color: #f3f1f5;
    text-shadow: 0 4px 24px rgba(0, 0, 0, 0.65);

    &--red {
      color: $red-primary;
      text-shadow: 0 0 32px rgba(229, 25, 35, 0.42);
    }
  }

  &__subtitle {
    max-width: 460px;
    margin: 0 auto 26px;
    color: $text-secondary;
    font-size: 1rem;
    line-height: 1.65;

    @include mq(md) {
      margin: 0 0 30px;
      font-size: 1.05rem;
    }
  }

  &__cta {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 16px;

    @include mq(md) {
      align-items: flex-start;
    }
  }

  &__proof {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    color: $text-secondary;
    font-size: 0.875rem;
  }

  &__proof-icon {
    color: $red-primary;
    filter: drop-shadow(0 0 6px rgba(229, 25, 35, 0.7));
  }

  &__visual {
    position: relative;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    min-height: 300px;
    overflow: hidden;
    border-radius: $radius-lg;
    background: #0b090d;
    isolation: isolate;

    @include mq(sm) {
      min-height: 360px;
    }

    @include mq(md) {
      order: 1;
      min-height: 430px;
    }

    // Vinheta que funde a foto com o fundo da página
    &::after {
      content: '';
      position: absolute;
      inset: 0;
      z-index: 2;
      pointer-events: none;
      background:
        linear-gradient(90deg, rgba(7, 6, 8, 0.72) 0%, rgba(7, 6, 8, 0.12) 22%, rgba(7, 6, 8, 0.18) 72%, rgba(7, 6, 8, 0.98) 100%),
        linear-gradient(180deg, rgba(7, 6, 8, 0.55) 0%, transparent 25%, transparent 65%, rgba(7, 6, 8, 0.96) 100%);
    }

    @include hover {
      .hero__photo {
        transform: scale(1.08);
      }
    }
  }

  &__photo {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: center 30%;
    filter: contrast(1.12) saturate(1.15) brightness(0.76);
    transform: scale(1.03);
    transition: transform 8s ease;
  }

  &__marquee {
    margin-bottom: 80px;

    @include mq(md) {
      margin-bottom: 120px;
    }
  }

  &__audience {
    position: absolute;
    left: 0;
    right: 0;
    bottom: -4px;
    z-index: 3;
    width: 100%;
    pointer-events: none;
    opacity: 0.95;
  }
}
</style>
