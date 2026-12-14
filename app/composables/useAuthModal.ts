/** Modal de entrar/cadastrar (estado global: qualquer componente pode abri-lo). */
export type AuthMode = 'login' | 'register'

export function useAuthModal() {
  const isOpen = useState('ui:authModal:open', () => false)
  const mode = useState<AuthMode>('ui:authModal:mode', () => 'register')

  function open(next: AuthMode = 'register') {
    mode.value = next
    isOpen.value = true
  }

  function close() {
    isOpen.value = false
  }

  return { isOpen, mode, open, close }
}
