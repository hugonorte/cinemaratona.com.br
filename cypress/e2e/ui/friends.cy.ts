// Amigos no próprio perfil: buscar usuários para seguir e convidar amigos pelo WhatsApp.
describe('UI: amigos (busca e convite)', () => {
  beforeEach(() => {
    cy.task('db:reset')
    cy.clearCookies()
  })

  it('busca um usuário, segue pela busca e ele aparece na lista de amigos', () => {
    cy.seedUser({ name: 'Joana Bússola', username: 'joana-bussola' })
    cy.seedUser({ name: 'Eu Mesmo', username: 'eu-mesmo' }).then((me) => {
      cy.login(me.email, me.password)
      cy.visit('/perfil/eu-mesmo?secao=amigos')
      cy.hydrated()
      cy.get('[data-cy=user-search-input]').should('have.attr', 'placeholder', 'Buscar usuários')
      cy.get('[data-cy=invite-open]').should('contain', 'Convidar amigo')

      // Sem acento e em maiúsculas também encontra.
      cy.get('[data-cy=user-search-input]').type('BUSSOLA')
      cy.get('[data-cy=user-result-joana-bussola]').should('contain', 'Joana Bússola')
        .find('[data-cy=user-result-follow]').should('contain', 'Seguir').click()
      cy.get('[data-cy=user-result-joana-bussola] [data-cy=user-result-follow]')
        .should('contain', 'Seguindo').and('have.attr', 'aria-pressed', 'true')
      cy.get('[data-cy=stat-friends]').should('have.text', '1')

      // Limpando a busca, volta a lista de amigos, já com a Joana.
      cy.get('[data-cy=user-search-input]').clear()
      cy.get('[data-cy=friend-joana-bussola]').should('contain', '@joana-bussola')
    })
  })

  it('busca sem resultado oferece o convite; o convite abre o WhatsApp com a mensagem e o link de cadastro', () => {
    cy.seedUser({ name: 'Eu Mesmo', username: 'eu-mesmo' }).then((me) => {
      cy.login(me.email, me.password)
      cy.visit('/perfil/eu-mesmo?secao=amigos')
      cy.hydrated()
      cy.get('[data-cy=user-search-input]').type('ninguem aqui')
      cy.get('[data-cy=user-search-empty]').should('contain', 'Nenhum usuário encontrado para "ninguem aqui"')
      cy.get('[data-cy=invite-open-empty]').should('contain', 'Convidar amigo').click()

      cy.location('origin').then((origin) => {
        const link = `${origin}/login?cadastro`
        const message = `Eu Mesmo está convidando você para participar do Cinemaratona, clique no link ${link} e descubra dicas de filmes para assistir hoje mesmo`
        cy.get('[data-cy=invite-message]').invoke('text').invoke('trim').should('eq', message)
        cy.get('[data-cy=invite-whatsapp]')
          .should('have.attr', 'href', `https://wa.me/?text=${encodeURIComponent(message)}`)
          .and('have.attr', 'target', '_blank')
      })

      // O link do convite abre a página de login já no cadastro.
      cy.clearCookies()
      cy.visit('/login?cadastro')
      cy.get('#auth-first-name').should('be.visible')
    })
  })

  it('no perfil de outra pessoa não há busca nem convite', () => {
    cy.seedUser({ name: 'Outra Pessoa', username: 'outra-pessoa' })
    cy.seedUser({ name: 'Eu Mesmo', username: 'eu-mesmo' }).then((me) => {
      cy.login(me.email, me.password)
      cy.visit('/perfil/outra-pessoa?secao=amigos')
      cy.hydrated()
      cy.get('[data-cy=profile-empty]').should('exist')
      cy.get('[data-cy=user-search-input]').should('not.exist')
      cy.get('[data-cy=invite-open]').should('not.exist')
    })
  })
})
