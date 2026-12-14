const REVIEW = 'mutation($i: CreateReviewInput!) { createReview(input: $i) { id movie_id rating review user_id } }'

describe('API: avaliações', () => {
  beforeEach(() => {
    cy.task('db:reset')
    cy.clearCookies()
  })

  it('avaliar e reavaliar (upsert mantém o id)', () => {
    cy.seedUser().then((user) => {
      cy.login(user.email, user.password)
      cy.gql(REVIEW, { i: { movie_id_from_api: '1001', rating: 5, review: 'Ótimo' } }).then((first) => {
        expect(first.body.data.createReview).to.include({ movie_id: '1001', rating: 5, review: 'Ótimo', user_id: user.id })
        cy.gql(REVIEW, { i: { movie_id_from_api: '1001', rating: 3 } }).its('body.data.createReview').should('deep.include', {
          id: first.body.data.createReview.id,
          rating: 3,
          review: null,
        })
      })
      cy.gql('query($u: ID!) { TotalEvaluatedMoviesByUser(user_id: $u) { total } }', { u: user.id })
        .its('body.data.TotalEvaluatedMoviesByUser.total').should('eq', 1)
    })
  })

  it('nota fora da faixa → BAD_USER_INPUT', () => {
    cy.seedUser().then((user) => {
      cy.login(user.email, user.password)
      cy.gql(REVIEW, { i: { movie_id_from_api: '1001', rating: 11 } }).then((res) => {
        expect(res.status).to.eq(400)
        expect(res.body.errors[0].message).to.eq('A nota deve ser um inteiro de 1 a 10.')
        expect(res.body.errors[0].extensions.code).to.eq('BAD_USER_INPUT')
      })
    })
  })
})
