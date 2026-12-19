<script setup lang="ts">
// <html lang>, hreflang e canonical por idioma (@nuxtjs/i18n).
const i18nHead = useLocaleHead()
const { t } = useI18n()
const baseUrl = String((useRuntimeConfig().public.i18n as { baseUrl?: string } | undefined)?.baseUrl ?? 'https://cinemaratona.com.br').replace(/\/$/, '')
const defaultOgImage = `${baseUrl}/images/og-default.jpg`

useHead(() => ({
  htmlAttrs: { lang: i18nHead.value.htmlAttrs?.lang },
  link: [...(i18nHead.value.link ?? [])],
  meta: [...(i18nHead.value.meta ?? [])],
  titleTemplate: title => (title ? `${title} — Cinemaratona` : `Cinemaratona — ${t('meta.tagline')}`),
}))
useSeoMeta({
  description: () => t('meta.description'),
  ogSiteName: 'Cinemaratona',
  ogType: 'website',
  ogImage: defaultOgImage,
  ogImageWidth: 1200,
  ogImageHeight: 630,
  ogImageType: 'image/jpeg',
  ogImageAlt: () => `Cinemaratona — ${t('meta.tagline')}`,
  twitterCard: 'summary_large_image',
  twitterImage: defaultOgImage,
})
</script>

<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>
