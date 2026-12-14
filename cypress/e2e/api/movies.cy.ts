// Marcar como assistido, listar, verificar e idempotência.
const MARK = 'mutation($i: GeneralMovieInput!) { markMovieAsWatched(input: $i) { movie_id user_id } }'
const LIST = 'query($u: ID!) { watchedMoviesByUser(user_id: $u) { total movies { id movie_id_from_api title release_date poster } } }'
const CHECK = 'query($u: ID!, $m: ID!) { checkUserWatchedMovie(user_id: $u, movie_id: $m) }'

describe('API: filmes assistidos', () => {
  beforeEach(() => {
    cy.task('db:reset')
    cy.clearCookies()
  })

  it('marca, lista, verifica e é idempotente', () => {
    cy.seedUser().then((user) => {
      cy.login(user.email, user.password)
      cy.gql(MARK, { i: { movie_id_from_api: '1001' } }).its('body.data.markMovieAsWatched').should('deep.eq', { movie_id: '1001', user_id: user.id })
      cy.gql(MARK, { i: { movie_id_from_api: '1001' } }).then((res) => {
        expect(res.status).to.eq(200)
        expect(res.body.errors).to.eq(undefined)
      })
      cy.task('db:query', { sql: 'SELECT COUNT(*) AS n FROM user_watched_movies WHERE user_id = ?', params: [user.id] })
        .its('0.n').should('eq', 1)

      cy.clearCookies()
      cy.gql(LIST, { u: user.id }, { 'x-locale': 'pt-BR' }).its('body.data.watchedMoviesByUser').should('deep.eq', {
        total: 1,
        movies: [{ id: '1001', movie_id_from_api: '1001', title: 'O Rolo da Meia-Noite', release_date: '2021-05-14', poster: '/pt-best-1001.jpg' }],
      })
      cy.gql(CHECK, { u: user.id, m: '1001' }).its('body.data.checkUserWatchedMovie').should('eq', true)
      cy.gql(CHECK, { u: user.id, m: '1002' }).its('body.data.checkUserWatchedMovie').should('eq', false)
    })
  })

  it('marcar sem sessão → 401', () => {
    cy.gql(MARK, { i: { movie_id_from_api: '1001' } }).its('status').should('eq', 401)
  })
})
