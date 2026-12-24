// Sessão pelo navegador: login, SSR autenticado, sessão mantida com access expirado, logout.
describe('UI: sessão', () => {
  beforeEach(() => {
    cy.task('db:reset')
    cy.clearCookies()
  })

  it('login pela página /login leva ao perfil (/perfil/{username}) com o nome do usuário', () => {
    cy.seedUser({ name: 'Joana Teste' }).then((user) => {
      cy.visit('/login')
      cy.hydrated()
      cy.get('[data-cy=login-email]').type(user.email)
      cy.get('[data-cy=login-password]').type(user.password, { log: false })
      cy.get('[data-cy=login-submit]').click()
      cy.location('pathname').should('eq', `/perfil/${user.username}`)
      cy.get('[data-cy=me-name]').should('contain', 'Joana Teste')
    })
  })

  it('cadastro valida localmente nome, username, regras de senha forte e confirmação', () => {
    cy.intercept('POST', '/api/graphql', (req) => {
      if (String(req.body?.query).includes('createUser')) throw new Error('createUser não deveria ser chamado')
    })
    cy.visit('/login?cadastro')
    cy.hydrated()
    cy.get('[data-cy=register-first-name]').type('A')
    cy.get('[data-cy=register-last-name]').type('B')
    cy.get('[data-cy=register-username]').type('ana_cine')
    cy.get('[data-cy=login-email]').type('curto@example.test')
    cy.get('[data-cy=login-password]').type('SenhaSegura123!', { log: false })
    cy.get('[data-cy=register-password-confirm]').type('SenhaSegura123!', { log: false })

    cy.get('[data-cy=register-first-name]').clear().type('Ana')
    cy.get('[data-cy=register-last-name]').clear().type('Silva')
    cy.get('[data-cy=register-username]').clear().type('123invalido')
    cy.get('[data-cy=username-status]').should('contain', 'começar com uma letra')
    cy.get('[data-cy=register-username]').should('have.attr', 'aria-invalid', 'true')

    cy.get('[data-cy=register-username]').clear().type('ana_cine')
    cy.get('[data-cy=login-password]').clear().type('fraca', { log: false })
    cy.get('[data-cy=password-rule-minLength]').should('have.attr', 'data-met', 'false')
    cy.get('[data-cy=login-password]').clear().type('SenhaSegura123!', { log: false })
    cy.get('[data-cy=password-rule-minLength]').should('have.attr', 'data-met', 'true')
    cy.get('[data-cy=password-rule-hasUppercase]').should('have.attr', 'data-met', 'true')
    cy.get('[data-cy=password-rule-hasNumber]').should('have.attr', 'data-met', 'true')
    cy.get('[data-cy=password-rule-hasSpecial]').should('have.attr', 'data-met', 'true')

    cy.get('[data-cy=register-password-confirm]').clear().type('OutraSenha123!', { log: false })
    cy.get('[data-cy=password-confirm-error]').should('contain', 'não conferem')
    cy.get('[data-cy=login-submit]').click()
    cy.get('[data-cy=login-error]').should('contain', 'não conferem')
    cy.location('pathname').should('eq', '/login')
  })

  it('login pelo botão "Entrar" do topo (modal) leva ao perfil', () => {
    cy.seedUser({ name: 'Bruno Modal' }).then((user) => {
      cy.visit('/dica-rapida')
      cy.hydrated()
      cy.get('[data-cy=header-login]').click()
      cy.get('[role=dialog]').within(() => {
        cy.get('[data-cy=login-email]').type(user.email)
        cy.get('[data-cy=login-password]').type(user.password, { log: false })
        cy.get('[data-cy=login-submit]').click()
      })
      cy.location('pathname').should('eq', `/perfil/${user.username}`)
      cy.get('[data-cy=me-name]').should('contain', 'Bruno Modal')
    })
  })

  it('login pedido por uma ação (marcar filme) continua na página do filme', () => {
    cy.seedUser().then((user) => {
      cy.visit('/movie/2001')
      cy.hydrated()
      cy.get('[data-cy=movie-watched]').click()
      cy.get('[role=dialog]').within(() => {
        cy.get('[data-cy=login-email]').type(user.email)
        cy.get('[data-cy=login-password]').type(user.password, { log: false })
        cy.get('[data-cy=login-submit]').click()
      })
      cy.get('[role=dialog]').should('not.exist')
      cy.location('pathname').should('eq', '/movie/2001')
    })
  })

  it('senha errada mostra o erro traduzido pelo código', () => {
    cy.seedUser().then((user) => {
      cy.visit('/login')
      cy.hydrated()
      cy.get('[data-cy=login-email]').type(user.email)
      cy.get('[data-cy=login-password]').type('senha-errada-1')
      cy.get('[data-cy=login-submit]').click()
      cy.get('[data-cy=login-error]').should('contain', 'E-mail ou senha inválidos.')
    })
  })

  it('o perfil chega do servidor já autenticado (HTML antes da hidratação) e com private, no-store', () => {
    cy.seedUser({ name: 'Renata SSR' }).then((user) => {
      cy.login(user.email, user.password)
      cy.request(`/perfil/${user.username}`).then((res) => {
        expect(res.status).to.eq(200)
        expect(res.body).to.contain('Renata SSR')
        expect(res.headers['cache-control']).to.include('private')
        expect(res.headers['cache-control']).to.include('no-store')
      })
    })
  })

  it('/me sem sessão redireciona para /login', () => {
    cy.visit('/me')
    cy.location('pathname').should('eq', '/login')
  })

  it('/me com sessão redireciona para /perfil/{username}', () => {
    cy.seedUser({ name: 'Atalho Me' }).then((user) => {
      cy.login(user.email, user.password)
      cy.visit('/me')
      cy.location('pathname').should('eq', `/perfil/${user.username}`)
    })
  })

  it('sessão mantida após recarregar com o access expirado', () => {
    cy.seedUser({ name: 'Paula Refresh' }).then((user) => {
      cy.login(user.email, user.password)
      cy.visit(`/perfil/${user.username}`)
      cy.get('[data-cy=me-name]').should('contain', 'Paula Refresh')
      cy.wait((Cypress.expose('accessTtlSeconds') + 1) * 1000)
      cy.reload()
      cy.location('pathname').should('eq', `/perfil/${user.username}`)
      cy.get('[data-cy=me-name]').should('contain', 'Paula Refresh')
    })
  })

  it('logout numa página com cards de filme não quebra (estado da watchlist volta a vazio)', () => {
    cy.seedUser().then((user) => {
      cy.login(user.email, user.password)
      cy.visit('/', { onBeforeLoad: win => cy.spy(win.console, 'error').as('consoleError') })
      cy.hydrated()
      cy.get('#em-alta [data-cy=movie-card-link]').should('have.length.greaterThan', 0)
      cy.get('[data-cy=account-menu]').click()
      cy.get('[data-cy=logout]').click()
      cy.location('pathname').should('eq', '/login')
      cy.get('@consoleError').should('not.have.been.called')
    })
  })

  it('logout encerra a sessão', () => {
    cy.seedUser().then((user) => {
      cy.login(user.email, user.password)
      cy.visit(`/perfil/${user.username}`)
      cy.hydrated()
      cy.get('[data-cy=account-menu]').click()
      cy.get('[data-cy=logout]').click()
      cy.location('pathname').should('eq', '/login')
      cy.getCookie('cr_rt').should('be.null')
      cy.visit('/me')
      cy.location('pathname').should('eq', '/login')
    })
  })
})
