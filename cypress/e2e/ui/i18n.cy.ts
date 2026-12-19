// Idiomas: URLs com prefixo, troca de idioma persistida em users.locale.
describe('UI: idiomas', () => {
  beforeEach(() => {
    cy.task('db:reset')
    cy.clearCookies()
  })

  it('/login, /en-US/login e /es-ES/login mostram os textos no idioma (sem logo, título ou subtítulo no card)', () => {
    cy.visit('/login')
    cy.title().should('contain', 'Entrar')
    cy.get('.login-page__card').within(() => {
      cy.get('h1').should('not.exist')
      cy.get('.login-page__subtitle').should('not.exist')
      cy.get('.brand-logo').should('not.exist')
    })
    cy.visit('/en-US/login')
    cy.title().should('contain', 'Sign in')
    cy.visit('/es-ES/login')
    cy.title().should('contain', 'Iniciar sesión')
  })

  it('troca de idioma pelo header (no perfil) persiste em users.locale e vale no próximo login', () => {
    cy.seedUser({ name: 'Lucía Idioma' }).then((user) => {
      cy.login(user.email, user.password)
      cy.visit(`/perfil/${user.username}`)
      // No perfil o h1 é o nome do usuário (design/perfil.html); o idioma aparece no <title>.
      cy.title().should('eq', 'Minha conta — Cinemaratona')
      cy.hydrated()
      // O seletor de idioma fica no header, não mais no corpo da página.
      cy.get('[data-cy=profile-feed]').find('select').should('not.exist')
      cy.get('[data-cy=locale-switcher]').click()
      cy.get('[data-cy=locale-option-es-ES]').click()
      cy.location('pathname').should('eq', `/es-ES/perfil/${user.username}`)
      cy.title().should('eq', 'Mi cuenta — Cinemaratona')
      cy.hydrated()
      cy.task('db:query', { sql: 'SELECT locale FROM users WHERE id = ?', params: [user.id] }).its('0.locale').should('eq', 'es-ES')

      // Sai (menu da conta) e entra de novo pela página em pt-BR: a interface abre no idioma escolhido.
      cy.get('[data-cy=account-menu]').click()
      cy.get('[data-cy=logout]').click()
      cy.clearCookies()
      cy.visit('/login')
      cy.hydrated()
      cy.get('[data-cy=login-email]').type(user.email)
      cy.get('[data-cy=login-password]').type(user.password, { log: false })
      cy.get('[data-cy=login-submit]').click()
      cy.location('pathname').should('eq', `/es-ES/perfil/${user.username}`)
      cy.title().should('eq', 'Mi cuenta — Cinemaratona')
    })
  })
})
