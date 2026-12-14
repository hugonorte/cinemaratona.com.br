<script setup lang="ts">
import type { IconName } from '~/types/icon'

/** Rodapé: marca, navegação, conta, suporte. Itens sem página própria avisam "em breve". */
const { t } = useI18n()
const profilePath = useProfilePath()
const links = useNavLinks('footer')
const { user } = useAuth()
const authModal = useAuthModal()
const toast = useToast()

const socials: { name: IconName, label: string }[] = [
  { name: 'instagram', label: 'Instagram' },
  { name: 'facebook', label: 'Facebook' },
  { name: 'x', label: 'X' },
  { name: 'tiktok', label: 'TikTok' },
  { name: 'youtube', label: 'YouTube' },
]
const supportKeys = ['help', 'contact', 'terms', 'privacy'] as const

const soon = () => toast.show(t('toast.comingSoon'))
const year = new Date().getFullYear()
</script>

<template>
  <footer class="app-footer">
    <div class="container">
      <div class="app-footer__grid">
        <div class="app-footer__brand">
          <BrandLogo />
          <p class="app-footer__tagline">
            {{ t('footer.tagline') }}
          </p>
          <ul class="app-footer__socials" :aria-label="t('footer.socials')">
            <li v-for="social in socials" :key="social.name">
              <button type="button" class="app-footer__social" :aria-label="social.label" @click="soon">
                <BaseIcon :name="social.name" :size="17" />
              </button>
            </li>
          </ul>
        </div>

        <nav :aria-labelledby="'footer-nav-title'">
          <h3 id="footer-nav-title" class="app-footer__title">
            {{ t('footer.navigation') }}
          </h3>
          <ul class="app-footer__links">
            <li v-for="link in links" :key="link.key">
              <NuxtLink :to="link.to">{{ t(`nav.${link.key}`) }}</NuxtLink>
            </li>
          </ul>
        </nav>

        <div>
          <h3 class="app-footer__title">
            {{ t('footer.account') }}
          </h3>
          <ul class="app-footer__links">
            <template v-if="user">
              <li><NuxtLink :to="profilePath(user.username)">{{ t('nav.profile') }}</NuxtLink></li>
              <li><NuxtLink :to="profilePath(user.username, 'favoritos')">{{ t('nav.myFavorites') }}</NuxtLink></li>
            </template>
            <template v-else>
              <li><button type="button" @click="authModal.open('login')">{{ t('login.submit') }}</button></li>
              <li><button type="button" @click="authModal.open('register')">{{ t('auth.register') }}</button></li>
            </template>
          </ul>
        </div>

        <div>
          <h3 class="app-footer__title">
            {{ t('footer.support') }}
          </h3>
          <ul class="app-footer__links">
            <li v-for="key in supportKeys" :key="key">
              <button type="button" @click="soon">{{ t(`footer.${key}`) }}</button>
            </li>
          </ul>
        </div>

        <div class="app-footer__popcorn">
          <PopcornNeon />
        </div>
      </div>
    </div>

    <div class="app-footer__bottom">
      <div class="container app-footer__bottom-inner">
        <span>{{ t('footer.copyright', { year }) }}</span>
        <span class="app-footer__tmdb">{{ t('footer.tmdb') }}</span>
      </div>
    </div>
  </footer>
</template>

<style lang="scss" scoped>
.app-footer {
  position: relative;
  overflow: hidden;
  padding-top: 40px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  background: linear-gradient(180deg, rgba(11, 9, 13, 0.92) 0%, #050406 100%);

  @include mq(md) {
    padding-top: 56px;
  }

  &__grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 32px 24px;
    padding-bottom: 36px;
    align-items: start;

    @include mq(sm) {
      grid-template-columns: 1.5fr 1fr 1fr 1fr;
      gap: 36px;
      padding-bottom: 48px;
    }

    @include mq(lg) {
      grid-template-columns: 1.55fr 1fr 1fr 1fr 1.1fr;
    }
  }

  &__brand {
    grid-column: 1 / -1;

    @include mq(sm) {
      grid-column: auto;
    }
  }

  &__tagline {
    max-width: 260px;
    margin: 16px 0 22px;
    color: $text-secondary;
    font-size: 0.88rem;
    line-height: 1.6;
  }

  &__socials {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }

  &__social {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 40px;
    height: 40px;
    border: 1px solid rgba(255, 255, 255, 0.06);
    border-radius: 8px;
    background: rgba(255, 255, 255, 0.04);
    color: $text-secondary;
    transition: all $transition;

    @include hover {
      border-color: rgba(229, 25, 35, 0.45);
      background: rgba(229, 25, 35, 0.18);
      color: $white;
      transform: translateY(-2px);
    }
  }

  &__title {
    margin-bottom: 14px;
    color: $white;
    font-family: $font-heading;
    font-size: 0.82rem;
    font-weight: 700;
    letter-spacing: 0.09em;
    text-transform: uppercase;
  }

  &__links {
    display: flex;
    flex-direction: column;
    gap: 4px;

    a,
    button {
      display: inline-block;
      padding: 6px 0;
      color: $text-secondary;
      font-size: 0.86rem;
      text-align: left;
      transition:
        color $transition,
        padding-left $transition;

      @include hover {
        color: $white;
        padding-left: 4px;
      }
    }
  }

  &__popcorn {
    display: none;

    @include mq(lg) {
      display: flex;
      align-items: center;
      justify-content: flex-end;
    }
  }

  &__bottom {
    padding: 20px 0 calc(20px + env(safe-area-inset-bottom));
    border-top: 1px solid rgba(255, 255, 255, 0.07);
  }

  &__bottom-inner {
    display: flex;
    flex-direction: column;
    gap: 8px;
    color: $text-muted;
    font-size: 0.8rem;

    @include mq(sm) {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
    }
  }

  &__tmdb {
    font-size: 0.74rem;
  }
}
</style>
