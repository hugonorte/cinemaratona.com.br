<script setup lang="ts">
import type { ProfileUser } from '~/types/profile'

/** "Seguir" / "Seguindo" no perfil de outro usuário. Clicar em "Seguindo" deixa de seguir. */
const props = defineProps<{ user: ProfileUser }>()
const emit = defineEmits<{ change: [value: { followed: boolean, followers: number }] }>()

const { t } = useI18n()
const { setFollowing } = useFollow()
const busy = ref(false)

async function toggle() {
  busy.value = true
  try {
    const result = await setFollowing(props.user, !props.user.followed_by_viewer)
    if (result) emit('change', result)
  }
  finally {
    busy.value = false
  }
}
</script>

<template>
  <BaseButton
    class="follow-button"
    :class="{ 'follow-button--active': user.followed_by_viewer }"
    :variant="user.followed_by_viewer ? 'outline' : 'primary'"
    size="lg"
    :loading="busy"
    :aria-pressed="user.followed_by_viewer"
    data-cy="follow"
    @click="toggle"
  >
    <BaseIcon :name="user.followed_by_viewer ? 'user-check' : 'user-plus'" :size="18" />
    {{ user.followed_by_viewer ? t('profile.following') : t('profile.follow') }}
  </BaseButton>
</template>

<style lang="scss" scoped>
.follow-button {
  min-width: 168px;

  &--active {
    border-color: rgba(229, 25, 35, 0.55);
  }
}
</style>
