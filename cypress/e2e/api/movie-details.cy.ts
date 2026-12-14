// A regra de negócio central de ponta a ponta (seções 0.9 e 8).
const MOVIE = 'query($id: ID!) { movie(id: $id) { id locale title overview genres { name } } }'

const movieRequests = (id: number) =>
  cy.task<Array<{ path: string }>>('tmdb:requests').then(reqs => reqs.filter(r => r.path === `/movie/${id}`).length)

describe('API: detalhes do filme (MySQL primeiro, TMDB uma vez, três idiomas)', () => {
  beforeEach(() => {
    cy.task('db:reset')
  })

  it('primeiro clique em pt-BR grava os três idiomas; en-US e es-ES não chamam o TMDB', () => {
    cy.gql(MOVIE, { id: '1001' }, { 'x-locale': 'pt-BR' }).its('body.data.movie').should('deep.include', {
      locale: 'PT_BR',
      title: 'O Rolo da Meia-Noite',
    })
    movieRequests(1001).should('eq', 1)
    cy.task('db:query', { sql: 'SELECT locale FROM movie_translations WHERE tmdb_id = 1001 ORDER BY locale' })
      .should('deep.eq', [{ locale: 'en-US' }, { locale: 'es-ES' }, { locale: 'pt-BR' }])

    cy.gql(MOVIE, { id: '1001' }, { 'x-locale': 'en-US' }).its('body.data.movie').should('deep.include', {
      locale: 'EN_US',
      title: 'The Midnight Reel',
    })
    cy.gql(MOVIE, { id: '1001' }, { 'x-locale': 'es-ES' }).then((res) => {
      expect(res.body.data.movie).to.deep.include({ locale: 'ES_ES', title: 'La Bobina de Medianoche' })
      expect(res.body.data.movie.genres.map((g: { name: string }) => g.name)).to.deep.eq(['Acción', 'Aventura'])
    })
    movieRequests(1001).should('eq', 1)
  })

  it('filme inexistente → NOT_FOUND e nada gravado', () => {
    cy.gql(MOVIE, { id: '999001' }).then((res) => {
      expect(res.status).to.eq(404)
      expect(res.body.errors[0].extensions.code).to.eq('NOT_FOUND')
    })
    cy.task('db:query', { sql: 'SELECT COUNT(*) AS n FROM movies' }).its('0.n').should('eq', 0)
  })

  it('TMDB fora do ar → TMDB_UNAVAILABLE (503) e nada gravado', () => {
    cy.task('tmdb:config', { unavailable: true })
    cy.gql(MOVIE, { id: '1002' }).then((res) => {
      expect(res.status).to.eq(503)
      expect(res.body.errors[0].extensions.code).to.eq('TMDB_UNAVAILABLE')
    })
    cy.task('db:query', { sql: 'SELECT COUNT(*) AS n FROM movies' }).its('0.n').should('eq', 0)
    cy.task('tmdb:config', { unavailable: false })
  })
})
