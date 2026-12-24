// Página do filme: /movie/{id do TMDB}, ficha, elenco, ações do usuário e nota/review.
const FAV = 'mutation($i: GeneralMovieInput!) { markMovieAsFavorite(input: $i) { movie_id } }'

describe('UI: página do filme', () => {
  beforeEach(() => {
    cy.task('db:reset')
    cy.clearCookies()
  })

  it('mostra título, ficha, nota média e elenco; anônimo é convidado a entrar', () => {
    cy.visit('/movie/2001')
    cy.hydrated()
    cy.get('[data-cy=movie-title]').should('have.text', 'Filme Sintético 2001 (2020)')
    cy.title().should('eq', 'Filme Sintético 2001 (2020): onde assistir, sinopse e elenco — Cinemaratona')
    cy.get('[data-cy=movie-average]').should('have.text', '5,0').and('have.attr', 'data-tier', 'average')
    cy.get('[data-cy=movie-country]').should('contain', 'Estados Unidos')
    cy.get('[data-cy=movie-originalTitle]').should('have.text', 'Synthetic Movie 2001')
    cy.get('[data-cy=movie-director]').should('have.text', 'Diretora 2001')
    cy.get('[data-cy=movie-overview]').should('have.text', 'Sinopse 2001')
    cy.get('[data-cy=movie-releaseDate]').should('have.text', '01/01/2020')
    cy.get('[data-cy=movie-cast] li').should('have.length', 3).first().should('contain', 'Ator Um 2001').and('contain', 'Protagonista')
    cy.get('[data-cy=movie-listed]').should('contain', 'Quero assistir')
    // Sem nenhum relacionado no TMDB (mock), a seção não aparece.
    cy.get('#movie-related-title').should('not.exist')

    cy.get('[data-cy=movie-watched]').click()
    cy.get('[role=dialog]').should('be.visible')
  })

  it('relacionados: 4 miniaturas abaixo da ficha (ator principal → diretora → gênero), cada uma leva ao filme', () => {
    cy.visit('/movie/1001')
    cy.hydrated()
    cy.get('[data-cy=movie-related] [data-cy=movie-related-link]')
      .should('have.length', 4)
      .then($a => [...$a].map(a => a.getAttribute('href')))
      .should('deep.equal', ['/movie/2801', '/movie/2802', '/movie/2803', '/movie/2804'])
    cy.get('#movie-related-title').should('have.text', 'Filmes relacionados')
    cy.get('[data-cy=movie-related] li').first().should('contain', 'Filme Sintético 2801').and('contain', '2020')
    cy.get('[data-cy=movie-related-link]').first().click()
    cy.location('pathname').should('eq', '/movie/2801')
    cy.get('[data-cy=movie-title]').should('contain', 'Filme Sintético 2801')
  })

  it('logado: assistido, favorito, lista e nota com review persistem', () => {
    cy.seedUser({ name: 'Gil Avaliador' }).then((user) => {
      cy.login(user.email, user.password)
      cy.visit('/movie/2002')
      cy.hydrated()

      cy.get('[data-cy=movie-watched]').click().should('have.attr', 'aria-pressed', 'true')
      cy.get('[data-cy=movie-favorite]').click().should('have.attr', 'aria-pressed', 'true')
      cy.get('[data-cy=movie-listed]').click().should('have.attr', 'aria-pressed', 'true')

      cy.get('[data-cy=open-review]').click()
      cy.get('[data-cy=review-submit]').click()
      cy.get('[data-cy=review-modal]').should('contain', 'Escolha uma nota de 1 a 10.')
      cy.get('[data-cy=rate-8]').click()
      cy.get('[data-cy=review-text]').type('Gostei muito.')
      cy.get('[data-cy=review-submit]').click()
      cy.get('[data-cy=review-modal]').should('not.exist')
      cy.get('[data-cy=open-review]').should('contain', '8/10')

      cy.task('db:query', { sql: 'SELECT rating, review FROM reviews WHERE user_id = ?', params: [user.id] })
        .its('0').should('deep.equal', { rating: 8, review: 'Gostei muito.' })

      // Recarregar: o estado chega do servidor.
      cy.reload()
      cy.get('[data-cy=movie-watched]').should('have.attr', 'aria-pressed', 'true')
      cy.get('[data-cy=movie-favorite]').should('have.attr', 'aria-pressed', 'true')
      cy.get('[data-cy=movie-listed]').should('have.attr', 'aria-pressed', 'true')
      cy.get('[data-cy=open-review]').should('contain', '8/10')

      // Alternar de volta.
      cy.hydrated()
      cy.get('[data-cy=movie-watched]').click().should('have.attr', 'aria-pressed', 'false')
      cy.get('[data-cy=movie-listed]').click().should('have.attr', 'aria-pressed', 'false')
      cy.task('db:query', { sql: 'SELECT COUNT(*) AS n FROM user_watched_movies WHERE user_id = ?', params: [user.id] })
        .its('0.n').should('eq', 0)
    })
  })

  it('marcar como favorito também marca o filme como assistido e atualiza o botão', () => {
    cy.seedUser({ name: 'Bia Favorita' }).then((user) => {
      cy.login(user.email, user.password)
      cy.visit('/movie/2003')
      cy.hydrated()

      cy.get('[data-cy=movie-watched]').should('have.attr', 'aria-pressed', 'false')
      cy.get('[data-cy=movie-favorite]').click().should('have.attr', 'aria-pressed', 'true')
      cy.get('[data-cy=movie-watched]').should('have.attr', 'aria-pressed', 'true')

      cy.task('db:query', { sql: 'SELECT COUNT(*) AS n FROM user_watched_movies WHERE user_id = ? AND movie_id = 2003', params: [user.id] })
        .its('0.n').should('eq', 1)

      cy.reload()
      cy.get('[data-cy=movie-favorite]').should('have.attr', 'aria-pressed', 'true')
      cy.get('[data-cy=movie-watched]').should('have.attr', 'aria-pressed', 'true')
    })
  })

  it('assistido alterna "Quero assistir" ↔ "Quero reassistir" e permite recomendar o filme apenas a amigos seguidos', () => {
    const FOLLOW = 'mutation($id: ID!) { followUser(user_id: $id) { id } }'
    cy.seedUser({ name: 'Ana Indicadora', username: 'ana-indicadora' }).then((ana) => {
      cy.seedUser({ name: 'Carlos Amigo', username: 'carlos-amigo' }).then((carlos) => {
        cy.seedUser({ name: 'Carlos Estranho', username: 'carlos-estranho' }).then(() => {
          cy.login(ana.email, ana.password)
          cy.gql(FOLLOW, { id: carlos.id })

          cy.visit('/movie/2003')
          cy.hydrated()

          // Antes de marcar como assistido: "Quero assistir" e sem botão de recomendar.
          cy.get('[data-cy=movie-listed]').should('contain', 'Quero assistir')
          cy.get('[data-cy=movie-recommend]').should('not.exist')

          // Ao marcar como assistido: vira "Quero reassistir" e aparece "Recomendar esse filme".
          cy.get('[data-cy=movie-watched]').click().should('have.attr', 'aria-pressed', 'true')
          cy.get('[data-cy=movie-listed]').should('contain', 'Quero reassistir')
          cy.get('[data-cy=movie-recommend]').should('be.visible').and('contain', 'Recomendar esse filme')

          // Desmarcar assistido volta para "Quero assistir" e oculta o botão de recomendar.
          cy.get('[data-cy=movie-watched]').click().should('have.attr', 'aria-pressed', 'false')
          cy.get('[data-cy=movie-listed]').should('contain', 'Quero assistir')
          cy.get('[data-cy=movie-recommend]').should('not.exist')

          // Marca como assistido novamente e abre o modal de recomendação.
          cy.get('[data-cy=movie-watched]').click().should('have.attr', 'aria-pressed', 'true')
          cy.get('[data-cy=movie-recommend]').click()
          cy.get('[data-cy=recommend-modal]')
            .should('be.visible')
            .and('contain', 'Recomende o filme Filme Sintético 2003 a um amigo.')
            .and('contain', 'Digite o nome de um amigo para compartilhar esse filme')

          // Busca retorna apenas amigos seguidos (Carlos Amigo), nunca Carlos Estranho.
          cy.get('[data-cy=recommend-search-input]')
            .should('have.attr', 'placeholder', 'Nome de um amigo')
            .type('Carlos')
          cy.get('[data-cy=recommend-friend-carlos-amigo]').should('be.visible')
          cy.get('[data-cy=recommend-friend-carlos-estranho]').should('not.exist')

          // Seleciona 1 amigo e envia.
          cy.get('[data-cy=recommend-submit]').should('be.disabled')
          cy.get('[data-cy=recommend-friend-carlos-amigo]').click()
          cy.get('[data-cy=recommend-submit]').should('not.be.disabled').click()
          cy.get('[data-cy=recommend-modal]').should('not.exist')

          // Visitante (mesmo quem recomendou) não vê a recomendação privada no feed de Carlos.
          cy.visit('/perfil/carlos-amigo')
          cy.hydrated()
          cy.get('[data-cy=activity-recommendation]').should('not.exist')

          // Logado como Carlos (destinatário): vê a recomendação e pode curtir no coração.
          cy.login(carlos.email, carlos.password)
          cy.visit('/perfil/carlos-amigo')
          cy.hydrated()
          cy.get('[data-cy=activity-recommendation]')
            .first()
            .should('contain', 'O usuário Ana Indicadora indicou o filme Filme Sintético 2003 para você.')
            .find('[data-cy=recommendation-like]')
            .should('have.attr', 'aria-pressed', 'false')
            .click()
            .should('have.attr', 'aria-pressed', 'true')

          // Logado como Ana (remetente): recebe no feed que Carlos curtiu a recomendação.
          cy.login(ana.email, ana.password)
          cy.visit('/perfil/ana-indicadora')
          cy.hydrated()
          cy.get('[data-cy=activity-rec_liked]')
            .first()
            .should('contain', 'O usuário Carlos Amigo curtiu a sua recomendação')
        })
      })
    })
  })

  it('clicar na capa de um filme (perfil) leva à página do filme', () => {
    cy.seedUser({ name: 'Hana Favoritos', username: 'hana-favoritos' }).then((user) => {
      cy.login(user.email, user.password)
      cy.gql(FAV, { i: { movie_id_from_api: '2003' } })
      cy.visit('/perfil/hana-favoritos?secao=favoritos')
      cy.hydrated()
      cy.get('[data-cy=profile-feed] li a').first().click()
      cy.location('pathname').should('eq', '/movie/2003')
      cy.get('[data-cy=movie-title]').should('contain', 'Filme Sintético 2003')
    })
  })

  it('"Disponível em": logos locais dos streamings do Brasil, abaixo do botão de nota', () => {
    cy.visit('/movie/2002')
    cy.hydrated()
    cy.get('[data-cy=open-review] ~ [data-cy=movie-streaming]').should('exist')
    cy.get('[data-cy=streaming-8] img').should('have.attr', 'src', '/images/streamings/netflix.svg').and('have.attr', 'alt', 'Netflix')
    cy.get('[data-cy=streaming-307] img').should('have.attr', 'src', '/images/streamings/globoplay.svg')
    // Serviço sem logo local: logo do TMDB + nome.
    cy.get('[data-cy=streaming-167]').should('contain', 'Claro video')
    // Ordem de destaque do TMDB.
    cy.get('[data-cy=movie-streaming] li').first().find('[data-cy=streaming-8]').should('exist')
    cy.request('/images/streamings/netflix.svg').its('status').should('eq', 200)

    cy.visit('/movie/2001')
    cy.get('[data-cy=movie-streaming-empty]').should('contain', 'Não está em nenhum streaming')
  })

  it('id inválido ou inexistente responde 404', () => {
    cy.request({ url: '/movie/abc', failOnStatusCode: false }).its('status').should('eq', 404)
    cy.request({ url: '/movie/999999', failOnStatusCode: false }).its('status').should('eq', 404)
  })
})
