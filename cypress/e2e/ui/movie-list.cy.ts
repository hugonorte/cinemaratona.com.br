// Listagem genérica (/filmes): critérios na URL; chega-se pelos links do elenco, da direção e dos
// gêneros na página do filme e pelo "Ver todos" da home. Cenários no mock do TMDB (filme 1001).
const cards = () => cy.get('[data-cy=movie-list] [data-cy=movie-card-link]')

describe('UI: listagem de filmes', () => {
  beforeEach(() => {
    cy.task('db:reset')
    cy.clearCookies()
  })

  it('página do filme: ator, diretora e gênero levam às listagens com o título certo', () => {
    cy.visit('/movie/1001')
    cy.hydrated()
    cy.get('[data-cy=movie-cast-link]').first().should('have.attr', 'href', '/filmes?ator=10011').click()
    cy.location('search').should('eq', '?ator=10011')
    cy.get('[data-cy=movie-list-title]').should('have.text', 'Filmes com Ator Um 1001')
    cy.title().should('eq', 'Filmes com Ator Um 1001 — Cinemaratona')
    cards().should('have.length', 3).first().should('have.attr', 'href', '/movie/1001')

    cy.go('back')
    cy.hydrated()
    cy.get('[data-cy=movie-director-link]').should('have.text', 'Diretora 1001').click()
    cy.get('[data-cy=movie-list-title]').should('have.text', 'Filmes dirigidos por Diretora 1001')
    cards().should('have.length', 2)

    cy.go('back')
    cy.hydrated()
    cy.get('[data-cy=movie-genres-link]').first().should('have.text', 'Ação').click()
    cy.location('search').should('eq', '?genero=28')
    cy.get('[data-cy=movie-list-title]').should('have.text', 'Filmes de Ação')
    cards().should('have.length', 3)
  })

  it('critérios combinados: o principal no título, os demais como etiquetas', () => {
    cy.visit('/movie/1001') // grava os nomes dos gêneros
    cy.visit('/filmes?genero=28&ano=2021&ordem=nota')
    cy.hydrated()
    cy.get('[data-cy=movie-list-title]').should('have.text', 'Filmes de Ação')
    cy.get('[data-cy=movie-list-chips] li').then($li => [...$li].map(li => li.textContent!.trim()))
      .should('deep.equal', ['Ano: 2021', 'Melhores notas'])
  })

  it('"Ver mais" traz a página seguinte e some na última', () => {
    cy.visit('/filmes?genero=99')
    cy.hydrated()
    cards().should('have.length', 20)
    cy.get('[data-cy=load-more]').click()
    cards().should('have.length', 25)
    cy.get('[data-cy=load-more]').should('not.exist')
  })

  it('home: "Ver todos" de "Em alta" e de "Preferidos" abre a lista completa', () => {
    cy.visit('/')
    cy.hydrated()
    cy.get('#em-alta').contains('a', 'Ver todos').should('have.attr', 'href', '/filmes?lista=em-alta').click()
    cy.get('[data-cy=movie-list-title]').should('have.text', 'Filmes que estão em alta')
    cards().should('have.length', 20).first().should('have.attr', 'href', '/movie/2701')

    cy.visit('/')
    cy.hydrated()
    cy.get('#preferidos').contains('a', 'Ver todos').click()
    cy.location('search').should('eq', '?lista=melhores')
    cy.get('[data-cy=movie-list-title]').should('have.text', 'Filmes Preferidos dos Usuários')
  })

  it('lista de lançamentos e critério inválido (404)', () => {
    cy.visit('/filmes?lista=lancamentos')
    cy.get('[data-cy=movie-list-title]').should('have.text', 'Lançamentos')
    cards().first().should('have.attr', 'href', '/movie/2851')

    for (const url of ['/filmes?ator=abc', '/filmes?ano=1500', '/filmes?lista=em-alta&genero=28', '/filmes?ordem=qualquer']) {
      cy.request({ url, failOnStatusCode: false }).its('status').should('eq', 404)
    }
  })
})
