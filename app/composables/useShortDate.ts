/**
 * Formata datas curtas (13/12/2026) no idioma atual. No SSR e na hidratação usa UTC (HTML
 * igual no servidor e no navegador); depois de montado, o fuso do navegador.
 */
export function useShortDate() {
  const { locale } = useI18n()
  const mounted = ref(false)
  onMounted(() => (mounted.value = true))

  return (iso: string) => formatShortDate(iso, locale.value, mounted.value ? undefined : 'UTC')
}
