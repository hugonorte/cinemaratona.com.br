import type { Ref } from 'vue'

/** Estado de um menu suspenso: fecha ao clicar fora do `root` ou ao apertar Esc. */
export function useDropdown(root: Ref<HTMLElement | null>) {
  const open = ref(false)

  function onDocumentClick(event: MouseEvent) {
    if (root.value && !root.value.contains(event.target as Node)) open.value = false
  }
  function onKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape') open.value = false
  }

  onMounted(() => {
    document.addEventListener('click', onDocumentClick)
    document.addEventListener('keydown', onKeydown)
  })
  onBeforeUnmount(() => {
    document.removeEventListener('click', onDocumentClick)
    document.removeEventListener('keydown', onKeydown)
  })

  return { open, toggle: () => (open.value = !open.value), close: () => (open.value = false) }
}
