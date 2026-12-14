// Curtir reviews: coração na review e um item no feed de quem curtiu e de quem escreveu.
const REVIEW = 'mutation($i: CreateReviewInput!) { createReview(input: $i) { id } }'

/** Texto do elemento com os espaços normalizados (os links da frase trazem quebras de linha). */
function textOf(selector: string) {
  return cy.get(selector).invoke('text').then(text => text.replace(/\s+/g, ' ').trim())
}

describe('UI: curtir reviews', () => {
  beforeEach(() => {
    cy.task('db:reset')
    cy.clearCookies()
  })

  it('curtir gera item no feed dos dois; o autor só vê o total', () => {
    cy.seedUser({ name: 'Ana Autora', username: 'ana-autora' }).then((ana) => {
      cy.login(ana.email, ana.password)
      cy.gql(REVIEW, { i: { movie_id_from_api: '2001', rating: 9, review: 'Obra-prima.' } })
      cy.clearCookies()

      cy.seedUser({ name: 'Fabi Fã', username: 'fabi-fa' }).then((fabi) => {
        cy.login(fabi.email, fabi.password)
        cy.visit('/perfil/ana-autora?secao=reviews')
        cy.hydrated()
        cy.get('[data-cy=review-like]').should('have.attr', 'aria-pressed', 'false').and('contain', '0').click()
        cy.get('[data-cy=review-like]').should('have.attr', 'aria-pressed', 'true').and('contain', '1')
        cy.task('db:query', { sql: 'SELECT COUNT(*) AS n FROM review_likes WHERE user_id = ?', params: [fabi.id] }).its('0.n').should('eq', 1)

        // Feed de quem curtiu.
        cy.visit('/perfil/fabi-fa')
        textOf('[data-cy=activity-review_like] p').should('eq', 'Curtiu o review de @ana-autora sobre o filme Filme Sintético 2001')

        // Feed de quem escreveu.
        cy.visit('/perfil/ana-autora')
        textOf('[data-cy=activity-review_liked] p').should('eq', 'Recebeu uma curtida de @fabi-fa no review do filme Filme Sintético 2001')

        // A autora, no próprio perfil, vê só o total (sem botão).
        cy.clearCookies()
        cy.login(ana.email, ana.password)
        cy.visit('/perfil/ana-autora?secao=reviews')
        cy.hydrated()
        cy.get('[data-cy=review-like]').should('match', 'span').and('contain', '1')
      })
    })
  })

  it('anônimo é convidado a entrar ao curtir', () => {
    cy.seedUser({ name: 'Ana Autora', username: 'ana-autora' }).then((ana) => {
      cy.login(ana.email, ana.password)
      cy.gql(REVIEW, { i: { movie_id_from_api: '2001', rating: 9, review: 'Obra-prima.' } })
      cy.clearCookies()
      cy.visit('/perfil/ana-autora?secao=reviews')
      cy.hydrated()
      cy.get('[data-cy=review-like]').click()
      cy.get('[role=dialog]').should('be.visible')
      cy.get('[data-cy=review-like]').should('have.attr', 'aria-pressed', 'false')
    })
  })
})
