/** Notificação flutuante única (estado global). */
export interface ToastState {
  id: number
  message: string
  visible: boolean
}

const DURATION_MS = 3200
let hideTimer: ReturnType<typeof setTimeout> | undefined

export function useToast() {
  const toast = useState<ToastState>('ui:toast', () => ({ id: 0, message: '', visible: false }))

  function show(message: string) {
    toast.value = { id: toast.value.id + 1, message, visible: true }
    if (import.meta.client) {
      clearTimeout(hideTimer)
      hideTimer = setTimeout(hide, DURATION_MS)
    }
  }

  function hide() {
    toast.value = { ...toast.value, visible: false }
  }

  return { toast: readonly(toast), show, hide }
}
