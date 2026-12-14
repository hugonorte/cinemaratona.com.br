<script setup lang="ts">
/** Atalho antigo: /me leva ao perfil público do usuário logado (/perfil/{username}). */
definePageMeta({ middleware: 'auth' })

const { user, userLocale } = useAuth()
const localePath = useLocalePath()

if (user.value) {
  await navigateTo(localePath(`/perfil/${user.value.username}`, userLocale.value ?? undefined), { replace: true })
}
</script>

<template>
  <div />
</template>
