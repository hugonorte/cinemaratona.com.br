// Busca geral de filmes no cabeçalho (ícone ao lado do menu hamburguer).
describe('UI: busca de filmes no cabeçalho', () => {
  beforeEach(() => {
    cy.task('db:reset')
    cy.clearCookies()
  })

  it('desktop: o ícone abre "Buscar Filme" e o resultado leva à página do filme', () => {
    cy.viewport(1280, 800)
    cy.visit('/')
    cy.hydrated()
    cy.get('[data-cy=header-search-input]').should('not.be.visible')
    cy.get('[data-cy=header-search-toggle]').click().should('have.attr', 'aria-expanded', 'true')
    cy.get('[data-cy=header-search-input]').should('be.visible').and('be.focused').and('have.attr', 'placeholder', 'Buscar Filme')
    cy.get('[data-cy=header-search-input]').type('sint')
    cy.get('[data-cy=header-search-result-2501]').should('contain', 'Filme Sintético 2501').click()
    cy.location('pathname').should('eq', '/movie/2501')
    // Ao navegar, a busca fecha e o campo é limpo.
    cy.get('[data-cy=header-search-input]').should('not.be.visible').and('have.value', '')
  })

  it('celular: o ícone fica ao lado do menu hamburguer; Esc fecha e devolve o foco; sem resultados avisa', () => {
    cy.viewport(390, 844)
    cy.visit('/')
    cy.hydrated()
    cy.get('.app-header__tools').within(() => {
      cy.get('[data-cy=header-search-toggle]').should('be.visible')
      cy.get('.app-header__toggle').should('be.visible')
    })
    cy.get('[data-cy=header-search-toggle]').click()
    cy.get('[data-cy=header-search-input]').type('xyz')
    cy.get('[data-cy=header-search-results]').should('contain', 'Nenhum filme encontrado para "xyz"')
    cy.get('[data-cy=header-search-input]').type('{esc}')
    cy.get('[data-cy=header-search-input]').should('not.be.visible')
    cy.get('[data-cy=header-search-toggle]').should('be.focused')

    // Abrir o menu fecha a busca (e vice-versa).
    cy.get('[data-cy=header-search-toggle]').click()
    cy.get('.app-header__toggle').click()
    cy.get('#mobile-drawer').should('be.visible')
    cy.get('[data-cy=header-search-input]').should('not.be.visible')
    cy.get('[data-cy=header-search-toggle]').click()
    cy.get('#mobile-drawer').should('not.be.visible')
    cy.get('[data-cy=header-search-input]').should('be.visible')
  })
})
