// Home: listas "em alta" (/movie/popular) e "preferidos dos usuários" (/movie/top_rated) e menu.
describe('UI: home e menu principal', () => {
  beforeEach(() => {
    cy.task('db:reset')
    cy.clearCookies()
  })

  it('mostra as duas listas do TMDB com os títulos da versão antiga', () => {
    cy.visit('/')
    cy.hydrated()
    cy.get('#em-alta-title').should('contain', 'Filmes que estão em alta')
    cy.get('#em-alta li').should('have.length', 20).first().should('contain', 'Filme Sintético 2701').and('contain', 'Comédia')
    cy.get('#preferidos-title').should('contain', 'Filmes Preferidos dos Usuários')
    cy.get('#preferidos li').should('have.length', 20).first().should('contain', 'Filme Sintético 2751')
    cy.get('#lancamentos').should('not.exist')
    cy.get('#em-alta [data-cy=movie-card-link]').first().should('have.attr', 'href', '/movie/2701')
  })

  it('menu do topo e hamburguer: só Início e Dica rápida (busca, idioma e conta continuam)', () => {
    cy.visit('/')
    cy.hydrated()
    cy.get('.app-header__links a').then($a => [...$a].map(a => a.textContent!.trim())).should('deep.equal', ['Início', 'Dica rápida'])
    cy.get('[data-cy=header-search-toggle]').should('be.visible')
    cy.get('[data-cy=locale-switcher]').should('be.visible')

    cy.viewport(390, 844)
    cy.get('.app-header__toggle').click()
    cy.get('#mobile-drawer nav a').then($a => [...$a].map(a => a.textContent!.trim())).should('deep.equal', ['Início', 'Dica rápida'])
    cy.get('#mobile-drawer').contains('button', 'Português').should('exist')

    // O rodapé continua com as seções da home.
    cy.get('footer').contains('a', 'Preferidos dos usuários').should('have.attr', 'href', '/#preferidos')
  })

  it('logado: Meu perfil no lugar de Início, no topo e no hamburguer', () => {
    cy.seedUser({ name: 'Nina Nav', username: 'nina-nav' }).then((nina) => {
      cy.login(nina.email, nina.password)
      cy.visit('/')
      cy.hydrated()
      cy.get('.app-header__links a').then($a => [...$a].map(a => a.textContent!.trim())).should('deep.equal', ['Meu perfil', 'Dica rápida'])
      cy.get('.app-header__links').contains('a', 'Meu perfil').should('have.attr', 'href', '/perfil/nina-nav')

      cy.viewport(390, 844)
      cy.get('.app-header__toggle').click()
      cy.get('#mobile-drawer nav a').then($a => [...$a].map(a => a.textContent!.trim())).should('deep.equal', ['Meu perfil', 'Dica rápida'])
      cy.get('#mobile-drawer nav').contains('a', 'Meu perfil').click()
      cy.location('pathname').should('eq', '/perfil/nina-nav')
    })
  })
})
