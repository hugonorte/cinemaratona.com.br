// Modal de cadastro: só pode ser fechado clicando no ícone "x" (bloqueia clique no fundo e Esc).
describe('UI: modal de cadastro', () => {
  it('não fecha ao clicar no fundo cinza ou pressionar Esc; fecha apenas no botão "x"', () => {
    cy.visit('/')
    cy.hydrated()
    cy.contains('button', 'Cadastre-se').first().click()
    cy.get('[role=dialog]').should('be.visible')
    cy.get('[data-cy=register-first-name]').should('be.visible')

    // Clique no fundo cinza (backdrop) não fecha o modal.
    cy.get('.base-modal').click(10, 10, { force: true })
    cy.get('[role=dialog]').should('be.visible')

    // Pressionar Esc também não fecha o modal.
    cy.get('body').type('{esc}')
    cy.get('[role=dialog]').should('be.visible')

    // Clicar no botão "x" fecha o modal.
    cy.get('.base-modal__close').click()
    cy.get('[role=dialog]').should('not.exist')
  })

  it('abrindo por "Entrar" e trocando para a aba "Cadastre-se" também bloqueia fundo e Esc', () => {
    cy.visit('/')
    cy.hydrated()
    cy.get('[data-cy=header-login]').click()
    cy.get('[role=dialog]').should('be.visible')

    // Troca para a aba de cadastro dentro do modal.
    cy.get('[role=dialog]').contains('button[role=tab]', 'Cadastre-se').click()
    cy.get('[data-cy=register-first-name]').should('be.visible')

    // Clique nas laterais cinzas não fecha o modal.
    cy.get('.base-modal').click(20, 300, { force: true })
    cy.get('[role=dialog]').should('be.visible')
    cy.get('.base-modal').click(1250, 300, { force: true })
    cy.get('[role=dialog]').should('be.visible')

    // Esc não fecha o modal.
    cy.get('body').type('{esc}')
    cy.get('[role=dialog]').should('be.visible')

    // Botão "x" fecha.
    cy.get('.base-modal__close').click()
    cy.get('[role=dialog]').should('not.exist')
  })
})
