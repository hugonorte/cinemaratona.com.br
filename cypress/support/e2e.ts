/// <reference types="cypress" />

export interface TestUser {
  id: string
  name: string
  /** URL do perfil: /perfil/{username}. */
  username: string
  email: string
  password: string
  locale?: string
}

declare global {
  // eslint-disable-next-line ts/no-namespace
  namespace Cypress {
    interface Chainable {
      /** POST /api/graphql com o header anti-CSRF (não falha em status de erro). */
      gql: (query: string, variables?: Record<string, unknown>, headers?: Record<string, string>) => Chainable<Cypress.Response<any>>
      /** Login pela API: os cookies HttpOnly ficam no navegador. */
      login: (email: string, password: string) => Chainable<Cypress.Response<any>>
      /** Cria um usuário fictício no banco de E2E. */
      seedUser: (overrides?: Partial<TestUser>) => Chainable<TestUser>
      /** Espera o Vue hidratar a página (antes de clicar ou digitar). */
      hydrated: () => Chainable<JQuery<HTMLElement>>
    }
  }
}

Cypress.Commands.add('gql', (query: string, variables: Record<string, unknown> = {}, headers: Record<string, string> = {}) => {
  return cy.request({
    method: 'POST',
    url: '/api/graphql',
    body: { query, variables },
    headers: { 'x-requested-with': 'cinemaratona', ...headers },
    failOnStatusCode: false,
  })
})

Cypress.Commands.add('hydrated', () => cy.get('main[data-hydrated=true]'))

Cypress.Commands.add('login', (email: string, password: string) => {
  return cy.gql(
    'mutation($email: String!, $password: String!) { login(email: $email, password: $password) { access_token user { id name email locale } } }',
    { email, password },
  )
})

function uuidv7Like(): string {
  const hex = Date.now().toString(16).padStart(12, '0')
  const rand = Array.from(crypto.getRandomValues(new Uint8Array(10)), b => b.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-7${rand.slice(0, 3)}-${(8 + (Number.parseInt(rand[3]!, 16) % 4)).toString(16)}${rand.slice(4, 7)}-${rand.slice(7, 19)}`
}

Cypress.Commands.add('seedUser', (overrides: Partial<TestUser> = {}) => {
  const id = overrides.id ?? uuidv7Like()
  const user: TestUser = {
    id,
    name: overrides.name ?? 'Pessoa E2E',
    username: overrides.username ?? `e2e-${id.slice(-12)}`,
    email: overrides.email ?? `e2e.${id.slice(-8)}@example.test`,
    password: overrides.password ?? 'senha-e2e-123',
    locale: overrides.locale ?? 'pt-BR',
  }
  return cy.task('db:seed', user).then(() => user)
})
