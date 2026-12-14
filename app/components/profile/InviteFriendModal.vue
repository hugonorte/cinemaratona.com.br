<script setup lang="ts">
/**
 * "Convidar amigo": monta a mensagem de convite com o link de cadastro e abre o WhatsApp
 * (wa.me), onde o usuário escolhe o contato. Nada é enviado pelo Cinemaratona.
 */
defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: [] }>()

const { t } = useI18n()
const { user } = useAuth()
const localePath = useLocalePath()
const requestUrl = useRequestURL()

/** Link absoluto da página de cadastro (login aberto no modo cadastro), no idioma atual. */
const signupLink = computed(() => `${requestUrl.origin}${localePath('/login')}?cadastro`)
const message = computed(() => t('invite.message', { name: user.value?.name ?? '', link: signupLink.value }))
const whatsappUrl = computed(() => `https://wa.me/?text=${encodeURIComponent(message.value)}`)
</script>

<template>
  <BaseModal :open="open" size="sm" labelledby="invite-title" @close="emit('close')">
    <div class="invite-modal" data-cy="invite-modal">
      <h2 id="invite-title" class="invite-modal__title">
        {{ t('invite.title') }}
      </h2>
      <p class="invite-modal__intro">
        {{ t('invite.intro') }}
      </p>

      <p class="invite-modal__label">
        {{ t('invite.preview') }}
      </p>
      <blockquote class="invite-modal__message" data-cy="invite-message">
        {{ message }}
      </blockquote>

      <a
        :href="whatsappUrl"
        target="_blank"
        rel="noopener noreferrer"
        class="invite-modal__whatsapp"
        data-cy="invite-whatsapp"
      >
        <BaseIcon name="whatsapp" :size="20" />
        {{ t('invite.whatsapp') }}
      </a>
    </div>
  </BaseModal>
</template>

<style lang="scss" scoped>
.invite-modal {
  &__title {
    padding-right: 36px;
    font-family: $font-heading;
    font-size: 1.2rem;
    font-weight: 700;
  }

  &__intro {
    margin: 6px 0 18px;
    color: $text-secondary;
    font-size: 0.9rem;
    line-height: 1.5;
  }

  &__label {
    margin-bottom: 6px;
    color: $text-muted;
    font-size: 0.78rem;
    font-weight: 600;
  }

  &__message {
    margin-bottom: 20px;
    padding: 12px 14px;
    border: 1px solid $border-subtle;
    border-left: 3px solid $red-primary;
    border-radius: $radius-sm;
    background: $bg-card;
    color: $text-primary;
    font-size: 0.88rem;
    line-height: 1.55;
    overflow-wrap: anywhere;
  }

  // Botão do WhatsApp com a cor da marca (token), para o usuário reconhecer de imediato.
  &__whatsapp {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    min-height: 48px;
    padding: 12px 20px;
    border-radius: $radius-sm;
    background: $whatsapp-green;
    color: $white;
    font-size: 0.95rem;
    font-weight: 700;
    transition:
      filter $transition,
      box-shadow $transition;

    @include hover {
      filter: brightness(1.08);
      box-shadow: 0 8px 22px rgba($whatsapp-green, 0.35);
    }

    &:focus-visible {
      outline: 2px solid $gold;
      outline-offset: 2px;
    }
  }
}
</style>
