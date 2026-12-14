<script setup lang="ts">
// <html lang>, hreflang e canonical por idioma (@nuxtjs/i18n).
const i18nHead = useLocaleHead()
const { t } = useI18n()

useHead(() => ({
  htmlAttrs: { lang: i18nHead.value.htmlAttrs?.lang },
  link: [...(i18nHead.value.link ?? [])],
  meta: [...(i18nHead.value.meta ?? [])],
  titleTemplate: title => (title ? `${title} — Cinemaratona` : `Cinemaratona — ${t('meta.tagline')}`),
}))
useSeoMeta({ description: () => t('meta.description') })
</script>

<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>
