<script setup lang="ts">
import type { ProfileStat } from '~/types/profile'

/**
 * Cabeçalho do perfil: avatar com anel neon, nome (h1), números e uma coluna lateral
 * (letreiro + ações, no slot `actions`). Mobile: tudo centralizado em uma coluna.
 */
defineProps<{
  name: string
  stats: ProfileStat[]
  statsLoading?: boolean
}>()
</script>

<template>
  <section class="profile-hero" aria-labelledby="profile-name">
    <div class="container profile-hero__grid">
      <div class="profile-hero__avatar">
        <UserAvatar :name="name" fill />
      </div>

      <div class="profile-hero__identity">
        <h1 id="profile-name" class="profile-hero__name" data-cy="me-name">{{ name }}</h1>
        <slot name="subtitle" />
        <ProfileStats class="profile-hero__stats" :stats="stats" :loading="statsLoading" />
      </div>

      <div class="profile-hero__side">
        <NeonSign class="profile-hero__neon" />
        <div class="profile-hero__actions">
          <slot name="actions" />
        </div>
      </div>
    </div>
  </section>
</template>

<style lang="scss" scoped>
.profile-hero {
  position: relative;
  overflow: hidden;
  padding: 32px 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.05);
  isolation: isolate;

  @include mq(sm) {
    padding: 44px 0 40px;
  }

  // Fundo: parede de pôsteres escurecida (cobre tudo no celular; à direita a partir de sm)
  &::before {
    content: '';
    position: absolute;
    inset: 0;
    z-index: -2;
    background:
      linear-gradient(180deg, rgba(7, 6, 8, 0.7) 0%, $bg-primary 100%),
      url('/images/profile-bg.jpg') center 20% / cover no-repeat;
    filter: saturate(0.6);

    @include mq(sm) {
      background:
        linear-gradient(90deg, $bg-primary 0%, rgba(7, 6, 8, 0.92) 38%, rgba(7, 6, 8, 0.55) 70%, rgba(7, 6, 8, 0.85) 100%),
        linear-gradient(180deg, rgba(7, 6, 8, 0.35) 0%, transparent 40%, $bg-primary 100%),
        url('/images/profile-bg.jpg') right 30% / 58% auto no-repeat;
    }
  }

  &::after {
    content: '';
    position: absolute;
    inset: 0;
    z-index: -1;
    pointer-events: none;
    background:
      radial-gradient(circle at 18% 45%, rgba(229, 25, 35, 0.2) 0%, transparent 42%),
      radial-gradient(circle at 82% 30%, rgba(229, 25, 35, 0.22) 0%, transparent 40%);
  }

  // Mobile: uma coluna centralizada. sm: avatar + identidade, lateral embaixo. md: três colunas.
  &__grid {
    display: grid;
    justify-items: center;
    gap: 20px;
    text-align: center;

    @include mq(sm) {
      grid-template-columns: auto 1fr;
      justify-items: stretch;
      align-items: center;
      gap: 28px;
      text-align: left;
    }

    @include mq(lg) {
      grid-template-columns: auto 1fr auto;
      gap: 40px;
    }
  }

  &__avatar {
    width: 132px;
    height: 132px;
    flex-shrink: 0;

    @include mq(sm) {
      width: 168px;
      height: 168px;
    }

    @include mq(sm) {
      :deep(.user-avatar) {
        font-size: 3.2rem;
      }
    }

    :deep(.user-avatar) {
      font-size: 2.6rem;
      border: 3px solid rgba(255, 255, 255, 0.9);
      box-shadow:
        0 0 0 6px rgba(229, 25, 35, 0.18),
        0 0 36px rgba(229, 25, 35, 0.45);
    }
  }

  &__name {
    color: $white;
    font-family: $font-heading;
    font-size: clamp(1.6rem, 3vw, 2.1rem);
    font-weight: 700;
    line-height: 1.15;
    overflow-wrap: anywhere;
  }

  &__stats {
    margin-top: 20px;
  }

  &__side {
    display: flex;
    flex-direction: column-reverse;
    gap: 18px;
    width: 100%;

    @include mq(sm) {
      grid-column: 1 / -1;
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      gap: 28px;
    }

    @include mq(lg) {
      grid-column: auto;
      flex-direction: column;
      align-items: flex-end;
      justify-content: space-between;
      align-self: stretch;
      width: auto;
    }
  }

  &__neon {
    display: none;

    @include mq(sm) {
      display: block;
      font-size: 2.8rem;
    }

    @include mq(lg) {
      font-size: clamp(3.4rem, 6.5vw, 5.6rem);
    }
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: center;
    gap: 12px;

    @include mq(sm) {
      justify-content: flex-end;
    }
  }
}
</style>
