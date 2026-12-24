// Ranking pessoal no perfil: vazio com CTA, busca para adicionar, lista numerada que se
// reordena arrastando (mouse) ou pelos botões, persistida no banco.
const positionsSql = 'SELECT movie_id, position FROM user_rankings WHERE user_id = ? ORDER BY position'

/** Confere a ordem da lista (com nova tentativa até a tela atualizar). */
function expectOrder(ids: string[]) {
  cy.get('[data-cy=ranking-list] > li').should(($li) => {
    expect([...$li].map(li => li.getAttribute('data-cy')!.replace('ranking-item-', ''))).to.deep.equal(ids)
  })
}

/**
 * Arrasta o item `id` com o mouse até a altura do item `overId`, com pointer events nativos.
 * Mede e dispara no mesmo passo (sem o Cypress rolar a página entre a medida e o evento) e
 * solta o botão numa tarefa seguinte, como acontece com um mouse de verdade.
 */
function dragOnto(id: string, overId: string) {
  cy.window().then((win) => {
    const doc = win.document
    const item = doc.querySelector<HTMLElement>(`[data-cy=ranking-item-${id}]`)!
    const over = doc.querySelector<HTMLElement>(`[data-cy=ranking-item-${overId}]`)!
    const body = item.querySelector<HTMLElement>('.profile-movie-card__body')!
    const rect = item.getBoundingClientRect()
    const x = rect.left + rect.width / 2
    const startY = rect.top + 20
    const endY = over.getBoundingClientRect().top + 10
    const opts = { pointerId: 1, pointerType: 'mouse', button: 0, bubbles: true, clientX: x }
    body.dispatchEvent(new win.PointerEvent('pointerdown', { ...opts, clientY: startY }))
    for (let step = 1; step <= 10; step++) {
      win.dispatchEvent(new win.PointerEvent('pointermove', { ...opts, clientY: startY + ((endY - startY) * step) / 10 }))
    }
    cy.get('.ranking-sortable--dragging').should('exist')
    cy.window().then(w => w.dispatchEvent(new w.PointerEvent('pointerup', { ...opts, clientY: endY })))
  })
}

describe('UI: ranking do perfil', () => {
  beforeEach(() => {
    cy.task('db:reset')
    cy.clearCookies()
  })

  it('vazio → buscar e adicionar → reordenar (arrastar e botões) → persiste', () => {
    cy.seedUser({ name: 'Rita Ranking', username: 'rita-ranking' }).then((rita) => {
      cy.login(rita.email, rita.password)
      // Janela alta: a lista inteira cabe na tela, longe das bordas que rolam a página no arraste.
      cy.viewport(1280, 1600)
      cy.visit('/perfil/rita-ranking?secao=ranking')
      cy.hydrated()

      // Vazio: mensagem + CTA "Adicionar Filmes" que abre a busca.
      cy.get('[data-cy=ranking-empty]').should('contain', 'Você ainda não montou o seu ranking')
      cy.get('[data-cy=ranking-open-search]').should('contain', 'Adicionar Filmes').click()
      cy.get('[data-cy=ranking-search]').should('be.visible')
      cy.get('[data-cy=ranking-search-input]').should('be.focused').type('sint')
      cy.get('[data-cy=ranking-search-result]').should('have.length', 20).first().should('contain', 'Filme Sintético 2501')

      // "Adicionar ao ranking" ao lado de cada resultado; já adicionado vira "No ranking".
      for (const i of [0, 1, 2]) {
        cy.get('[data-cy=ranking-search-result]').eq(i).find('[data-cy=ranking-add]').should('contain', 'Adicionar ao ranking').click()
        cy.get('[data-cy=ranking-search-result]').eq(i).find('[data-cy=ranking-added]').should('contain', 'No ranking')
      }
      cy.get('body').type('{esc}')
      cy.get('[data-cy=ranking-search]').should('not.exist')

      cy.get('[data-cy=ranking-count]').should('contain', '3/100 filmes')
      expectOrder(['2501', '2502', '2503'])
      cy.get('[data-cy=ranking-list] > li').first().find('.profile-movie-card__position').invoke('text').invoke('trim').should('eq', '1')

      // Arrastar com o mouse: o 3º vai para o topo.
      dragOnto('2503', '2501')
      expectOrder(['2503', '2501', '2502'])
      cy.task('db:query', { sql: positionsSql, params: [rita.id] })
        .should('deep.equal', [{ movie_id: 2503, position: 1 }, { movie_id: 2501, position: 2 }, { movie_id: 2502, position: 3 }])

      // Botões (teclado): descer o 1º.
      cy.get('[data-cy=ranking-down-2503]').click()
      expectOrder(['2501', '2503', '2502'])

      // Remover fecha o buraco.
      cy.get('[data-cy=ranking-remove-2502]').click()
      expectOrder(['2501', '2503'])
      cy.task('db:query', { sql: positionsSql, params: [rita.id] })
        .should('deep.equal', [{ movie_id: 2501, position: 1 }, { movie_id: 2503, position: 2 }])

      // Recarregar: a ordem vem do banco.
      cy.reload()
      expectOrder(['2501', '2503'])

      // Entrar no ranking vira registro no feed.
      cy.hydrated()
      cy.get('[data-cy=profile-tab-feed]').click()
      cy.get('[data-cy=activity-ranking]').should('have.length', 3).first()
        .should('contain', 'Adicionou o filme Filme Sintético 2503 ao ranking')
      cy.get('[data-cy=profile-tab-ranking]').click()

      // Visitante vê a lista numerada, sem controles de edição.
      cy.clearCookies()
      cy.visit('/perfil/rita-ranking?secao=ranking')
      cy.hydrated()
      expectOrder(['2501', '2503'])
      cy.get('[data-cy=ranking-up-2503]').should('not.exist')
      cy.get('[data-cy=ranking-open-search]').should('not.exist')
    })
  })

  it('compartilhar: ícone ao lado de "Adicionar Filmes" gera wa.me com o permalink do ranking', () => {
    const ADD = 'mutation($i: GeneralMovieInput!) { addMovieToRanking(input: $i) { position } }'
    cy.seedUser({ name: 'Zeca Share', username: 'zeca-share' }).then((zeca) => {
      cy.login(zeca.email, zeca.password)
      for (const id of ['2501', '2502']) cy.gql(ADD, { i: { movie_id_from_api: id } })
      cy.visit('/perfil/zeca-share?secao=ranking')
      cy.hydrated()
      cy.get('[data-cy=ranking-open-search]').parent().find('[data-cy=ranking-share]').should('have.attr', 'aria-label', 'Compartilhar meu ranking no WhatsApp')

      cy.location('origin').then((origin) => {
        const permalink = `${origin}/perfil/zeca-share?secao=ranking#profile-feed`
        const text = `Olha o meu top 2 de filmes no Cinemaratona: ${permalink}`
        cy.get('[data-cy=ranking-share]')
          .should('have.attr', 'href', `https://wa.me/?text=${encodeURIComponent(text)}`)
          .and('have.attr', 'target', '_blank')

        // O amigo abre o permalink (sem conta) e vê o ranking numerado. Antes, outra página:
        // o permalink só difere da atual pela âncora e não recarregaria.
        cy.clearCookies()
        cy.visit('/login')
        cy.visit(permalink)
        cy.hydrated()
        expectOrder(['2501', '2502'])
        cy.get('[data-cy=ranking-share]').should('not.exist')
      })
    })
  })

  it('busca sem resultados avisa o usuário', () => {
    cy.seedUser({ name: 'Sol Busca', username: 'sol-busca' }).then((sol) => {
      cy.login(sol.email, sol.password)
      cy.visit('/perfil/sol-busca?secao=ranking')
      cy.hydrated()
      cy.get('[data-cy=ranking-open-search]').click()
      cy.get('[data-cy=ranking-search-input]').type('x')
      cy.get('[data-cy=ranking-search]').should('contain', 'Digite pelo menos 2 letras')
      cy.get('[data-cy=ranking-search-input]').type('yz')
      cy.get('[data-cy=ranking-search]').should('contain', 'Nenhum filme encontrado para "xyz"')
    })
  })

  it('favoritos: toggle adiciona ao final do ranking e remove; visitante não vê o controle', () => {
    const FAV = 'mutation($i: GeneralMovieInput!) { markMovieAsFavorite(input: $i) { movie_id } }'
    cy.seedUser({ name: 'Lia Favorita', username: 'lia-favorita' }).then((lia) => {
      cy.login(lia.email, lia.password)
      for (const id of ['2501', '2502', '2503']) cy.gql(FAV, { i: { movie_id_from_api: id } })

      cy.visit('/perfil/lia-favorita?secao=favoritos')
      cy.hydrated()

      // Toggle inicialmente desligado em cada favorito.
      cy.get('[data-cy=favorite-ranking-toggle-2501]').should('have.attr', 'aria-pressed', 'false').click()
      cy.get('[data-cy=favorite-ranking-toggle-2501]').should('have.attr', 'aria-pressed', 'true')

      cy.get('[data-cy=favorite-ranking-toggle-2502]').should('have.attr', 'aria-pressed', 'false').click()
      cy.get('[data-cy=favorite-ranking-toggle-2502]').should('have.attr', 'aria-pressed', 'true')

      // Desmarcar remove do ranking e mantém a consistência das posições.
      cy.get('[data-cy=favorite-ranking-toggle-2501]').click()
      cy.get('[data-cy=favorite-ranking-toggle-2501]').should('have.attr', 'aria-pressed', 'false')

      // Adicionar outro entra na última posição.
      cy.get('[data-cy=favorite-ranking-toggle-2503]').click()
      cy.get('[data-cy=favorite-ranking-toggle-2503]').should('have.attr', 'aria-pressed', 'true')

      cy.task('db:query', { sql: positionsSql, params: [lia.id] })
        .should('deep.equal', [{ movie_id: 2502, position: 1 }, { movie_id: 2503, position: 2 }])

      // Ao abrir a aba Ranking, os filmes já aparecem na ordem esperada.
      cy.get('[data-cy=profile-tab-ranking]').click()
      expectOrder(['2502', '2503'])

      // Visitante vendo os favoritos não vê o toggle de ranking.
      cy.clearCookies()
      cy.visit('/perfil/lia-favorita?secao=favoritos')
      cy.hydrated()
      cy.get('[data-cy=favorite-item-2501]').should('exist')
      cy.get('[data-cy=favorite-ranking-toggle-2501]').should('not.exist')
    })
  })
})
