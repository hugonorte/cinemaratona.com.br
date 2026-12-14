/** Modal de entrar/cadastrar (estado global: qualquer componente pode abri-lo). */
export type AuthMode = 'login' | 'register'

export interface AuthModalOptions {
  /**
   * Após o sucesso, fica na página atual em vez de ir para o perfil. Use quando o modal abre
   * porque uma ação exige login (marcar filme, seguir, curtir...): a pessoa termina o que fazia.
   */
  stayOnPage?: boolean
}

export function useAuthModal() {
  const isOpen = useState('ui:authModal:open', () => false)
  const mode = useState<AuthMode>('ui:authModal:mode', () => 'register')
  const stayOnPage = useState('ui:authModal:stayOnPage', () => false)

  function open(next: AuthMode = 'register', options: AuthModalOptions = {}) {
    mode.value = next
    stayOnPage.value = options.stayOnPage ?? false
    isOpen.value = true
  }

  function close() {
    isOpen.value = false
  }

  return { isOpen, mode, stayOnPage, open, close }
}
