// Dica rápida: gênero → streaming → filmes com nota ≥ 8 → "Fazer nova busca".
describe('UI: Dica rápida', () => {
  beforeEach(() => {
    cy.task('db:reset')
    cy.clearCookies()
  })

  it('link no menu principal, passo a passo até os filmes e nova busca', () => {
    cy.viewport(1280, 900)
    cy.visit('/')
    cy.hydrated()
    cy.get('.app-header__nav').contains('a', 'Dica rápida').click()
    cy.location('pathname').should('eq', '/dica-rapida')

    // Passo 1: gênero.
    cy.get('[data-cy=quick-tip-step-genre]').should('contain', 'Que tipo de filme você quer assistir?')
    cy.get('[data-cy=quick-tip-genre-35]').should('contain', 'Comédia').click()

    // Passo 2: streaming (logos locais).
    cy.location('search').should('eq', '?genero=35')
    cy.get('[data-cy=quick-tip-step-streaming]').should('contain', 'Comédia')
    cy.get('[data-cy=quick-tip-provider-8] img').should('have.attr', 'src', '/images/streamings/netflix.svg')
    cy.get('[data-cy=quick-tip-provider-8]').click()

    // Passo 3: filmes, da maior nota para a menor; cada um leva à página do filme.
    cy.location('search').should('eq', '?genero=35&streaming=8')
    cy.get('[data-cy=quick-tip-results]').should('contain', 'Comédia · Netflix')
    cy.get('[data-cy=quick-tip-results] li').should('have.length', 3).first().should('contain', 'Filme Sintético 2611').and('contain', '8,7')
    cy.get('[data-cy=quick-tip-result-2611]').should('have.attr', 'href', '/movie/2611')

    // Voltar do navegador volta um passo.
    cy.go('back')
    cy.get('[data-cy=quick-tip-step-streaming]').should('exist')
    cy.go('forward')
    cy.get('[data-cy=quick-tip-restart]').should('contain', 'Fazer nova busca').click()
    cy.location('search').should('eq', '')
    cy.get('[data-cy=quick-tip-step-genre]').should('exist')
  })

  it('sem filmes para a combinação: avisa e oferece nova busca', () => {
    cy.visit('/dica-rapida?genero=18&streaming=337')
    cy.hydrated()
    cy.get('[data-cy=quick-tip-empty]').should('contain', 'Não encontramos filmes de Drama').and('contain', 'Disney+')
    cy.get('[data-cy=quick-tip-restart]').click()
    cy.get('[data-cy=quick-tip-step-genre]').should('exist')
  })

  it('o link também está no menu hamburguer (celular)', () => {
    cy.viewport(390, 844)
    cy.visit('/')
    cy.hydrated()
    cy.get('.app-header__toggle').click()
    cy.get('#mobile-drawer').contains('a', 'Dica rápida').click()
    cy.location('pathname').should('eq', '/dica-rapida')
  })
})
