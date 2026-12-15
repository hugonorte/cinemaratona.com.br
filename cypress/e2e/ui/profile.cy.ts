// Perfil público: /perfil/{username}, feed paginado, visões por ícone e botão "Seguir".
const FAV = 'mutation($i: GeneralMovieInput!) { markMovieAsFavorite(input: $i) { movie_id } }'
const WATCHED = 'mutation($i: GeneralMovieInput!) { markMovieAsWatched(input: $i) { movie_id } }'
const REVIEW = 'mutation($i: CreateReviewInput!) { createReview(input: $i) { id } }'

describe('UI: perfil', () => {
  beforeEach(() => {
    cy.task('db:reset')
    cy.clearCookies()
  })

  it('perfil de outro usuário: feed com "ver mais", visões e seguir', () => {
    cy.seedUser({ name: 'Bia Cinéfila', username: 'bia-cinefila' }).then((bia) => {
      // Histórico da Bia: 6 interações (o feed mostra 5 e oferece "ver mais").
      cy.login(bia.email, bia.password)
      for (const id of [2001, 2002, 2003, 2004]) cy.gql(WATCHED, { i: { movie_id_from_api: String(id) } })
      cy.gql(FAV, { i: { movie_id_from_api: '2005' } })
      cy.gql(REVIEW, { i: { movie_id_from_api: '2006', rating: 8, review: 'Excelente.' } })
      cy.clearCookies()

      cy.seedUser({ name: 'Caio Visitante' }).then((caio) => {
        cy.login(caio.email, caio.password)
        cy.visit('/perfil/bia-cinefila')
        cy.hydrated()
        cy.get('[data-cy=me-name]').should('contain', 'Bia Cinéfila')
        cy.get('[data-cy=profile-username]').should('contain', '@bia-cinefila')

        // Feed: 5 cards, do mais recente para o mais antigo; "ver mais" traz o sexto.
        cy.get('[data-cy=profile-feed] li').should('have.length', 5)
        cy.get('[data-cy=profile-feed] li').first().should('have.attr', 'data-cy', 'activity-review')
        cy.get('[data-cy=load-more]').click()
        cy.get('[data-cy=profile-feed] li').should('have.length', 6)
        cy.get('[data-cy=load-more]').should('not.exist')

        // Ícones ao lado do título trocam a visão principal; abaixo de cada um, fixo, o nome dele.
        cy.get('[data-cy=profile-tab-caption]').then($c => [...$c].map(c => c.textContent!.trim()))
          .should('deep.equal', ['Feed', 'Favoritos', 'Reviews', 'Ranking'])
        // Cada nome fica centralizado exatamente abaixo do seu ícone.
        cy.get('[role=tab]').each(($tab, i) => {
          cy.get('[data-cy=profile-tab-caption]').eq(i).then(($cap) => {
            const tab = $tab[0]!.getBoundingClientRect()
            const cap = $cap[0]!.getBoundingClientRect()
            expect(Math.abs((tab.left + tab.width / 2) - (cap.left + cap.width / 2))).to.be.lessThan(1)
            expect(cap.top).to.be.greaterThan(tab.bottom - 1)
          })
        })
        cy.get('[data-cy=profile-tab-favoritos]').click()
        cy.location('search').should('eq', '?secao=favoritos')
        cy.get('[data-cy=profile-feed] li').should('have.length', 1)
        cy.get('[data-cy=profile-tab-reviews]').click()
        cy.get('[data-cy=profile-feed]').should('contain', 'Excelente.')
        // Ranking é montado à mão pelo dono: a Bia ainda não montou, e o visitante não vê o botão de adicionar.
        cy.get('[data-cy=profile-tab-ranking]').click()
        cy.get('[data-cy=profile-empty]').should('contain', 'ainda não montou o ranking')
        cy.get('[data-cy=ranking-open-search]').should('not.exist')

        // Seguir: Caio passa a ter Bia como amiga; Bia ganha um seguidor.
        cy.get('[data-cy=follow]').should('contain', 'Seguir').click()
        cy.get('[data-cy=follow]').should('contain', 'Seguindo').and('have.attr', 'aria-pressed', 'true')
        cy.get('[data-cy=profile-username]').should('contain', '1 seguidor')
        cy.task('db:query', {
          sql: 'SELECT status FROM friendships WHERE user_id = ? AND friend_id = ?',
          params: [caio.id, bia.id],
        }).its('0.status').should('eq', 'accepted')
      })
    })
  })

  it('os números do topo abrem as listas (assistidos, quero ver com streaming, avaliados, amigos)', () => {
    const TO_WATCH = 'mutation($i: GeneralMovieInput!) { markMovieAsMovieToBeWatched(input: $i) { movie_id } }'
    cy.seedUser({ name: 'Leo Amigo', username: 'leo-amigo' }).then((leo) => {
      cy.seedUser({ name: 'Nina Listas', username: 'nina-listas' }).then((nina) => {
        cy.login(nina.email, nina.password)
        for (const id of ['2001', '2003']) cy.gql(WATCHED, { i: { movie_id_from_api: id } })
        cy.gql(TO_WATCH, { i: { movie_id_from_api: '2002' } })
        cy.gql(REVIEW, { i: { movie_id_from_api: '2004', rating: 6 } })
        cy.gql('mutation($u: ID!) { followUser(user_id: $u) { id } }', { u: leo.id })
        cy.clearCookies()

        cy.visit('/perfil/nina-listas')
        cy.hydrated()

        cy.get('[data-cy=stat-link-watched]').click()
        cy.location('search').should('eq', '?secao=assistidos')
        cy.location('hash').should('eq', '#profile-feed')
        cy.get('[data-cy=stat-link-watched]').should('have.attr', 'aria-current', 'true')
        cy.get('#profile-feed-title').should('contain', 'Assistidos')
        cy.get('[data-cy=profile-feed] > div > ol > li').should('have.length', 2)

        cy.get('[data-cy=stat-link-toWatch]').click()
        cy.get('#profile-feed-title').should('contain', 'Quero ver')
        cy.get('[data-cy=list-item-2002] [data-cy=list-streaming] [data-cy=streaming-8] img')
          .should('have.attr', 'src', '/images/streamings/netflix.svg')

        cy.get('[data-cy=stat-link-evaluated]').click()
        cy.get('[data-cy=list-item-2004]').should('contain', '6')

        cy.get('[data-cy=stat-link-friends]').click()
        cy.get('[data-cy=friend-leo-amigo]').should('contain', 'Leo Amigo').and('contain', '@leo-amigo').find('a').click()
        cy.location('pathname').should('eq', '/perfil/leo-amigo')
      })
    })
  })

  it('no próprio perfil não há botão "Seguir" nem "Sair" no corpo da página', () => {
    cy.seedUser({ name: 'Dora Dona' }).then((dora) => {
      cy.login(dora.email, dora.password)
      cy.visit(`/perfil/${dora.username}`)
      cy.hydrated()
      cy.get('[data-cy=me-name]').should('contain', 'Dora Dona')
      cy.get('[data-cy=follow]').should('not.exist')
      cy.get('main [data-cy=logout]').should('not.exist')
      cy.get('[data-cy=profile-empty]').should('exist')
    })
  })

  it('anônimo vê o perfil e, ao clicar em "Seguir", é convidado a entrar', () => {
    cy.seedUser({ name: 'Eva Publica', username: 'eva-publica' })
    cy.visit('/perfil/eva-publica')
    cy.hydrated()
    cy.get('[data-cy=follow]').click()
    cy.get('[role=dialog]').should('be.visible')
  })

  it('lançamentos abaixo do feed: uma fileira de miniaturas e "Veja mais" leva à lista completa', () => {
    cy.seedUser({ name: 'Leo Lancamentos', username: 'leo-lancamentos' })
    cy.viewport(1280, 900)
    cy.visit('/perfil/leo-lancamentos')
    cy.hydrated()
    cy.get('#profile-releases-title').should('contain', 'Lançamentos')
    // 5 no desktop, todos com link para o filme (lista now_playing do mock: 2851...).
    cy.get('#profile-releases [data-cy=movie-card-link]').filter(':visible').should('have.length', 5)
      .first().should('have.attr', 'href', '/movie/2851')
    cy.viewport(390, 844)
    cy.get('#profile-releases [data-cy=movie-card-link]').filter(':visible').should('have.length', 4)

    cy.get('[data-cy=profile-releases-view-all]').should('contain', 'Veja mais')
      .and('have.attr', 'href', '/filmes?lista=lancamentos').click()
    cy.get('[data-cy=movie-list-title]').should('have.text', 'Lançamentos')
  })

  it('username inexistente responde 404', () => {
    cy.request({ url: '/perfil/ninguem-aqui', failOnStatusCode: false }).its('status').should('eq', 404)
  })
})
