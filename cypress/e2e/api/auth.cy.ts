// Critérios Cypress da seção 7.9: cookies, refresh transparente, 401, CSRF, Origin e logout.
const ME = '{ me { id name email } }'

describe('API: autenticação por cookies na mesma origem', () => {
  beforeEach(() => {
    cy.task('db:reset')
    cy.clearCookies()
  })

  it('login define os dois cookies com os atributos da seção 7.3 e devolve user (sem access_token no corpo)', () => {
    cy.seedUser().then((user) => {
      cy.login(user.email, user.password).then((res) => {
        expect(res.status).to.eq(200)
        expect(res.body.data.login).not.to.have.property('access_token')
        expect(res.body.data.login.user).to.include({ id: user.id, email: user.email })

        const raw: string[] = ([] as string[]).concat(res.headers['set-cookie'] ?? [])
        const at = raw.find(c => c.startsWith('cr_at='))!
        const rt = raw.find(c => c.startsWith('cr_rt='))!
        for (const c of [at, rt]) {
          expect(c).to.match(/;\s*HttpOnly/i)
          expect(c).to.match(/;\s*SameSite=Lax/i)
          expect(c).to.match(/;\s*Path=\//i)
          expect(c).not.to.match(/;\s*Domain=/i)
        }
        expect(at).to.match(new RegExp(`Max-Age=${Cypress.expose('accessTtlSeconds')}`))
        expect(rt).to.match(/Max-Age=\d+/)
      })
      cy.getCookie('cr_at').should('have.property', 'httpOnly', true)
      cy.getCookie('cr_rt').should('have.property', 'httpOnly', true)
    })
  })

  it('senha errada → mensagem exata "Invalid credentials"', () => {
    cy.seedUser().then((user) => {
      cy.login(user.email, 'senha-errada-1').then((res) => {
        expect(res.status).to.eq(401)
        expect(res.body.errors[0].message).to.eq('Invalid credentials')
      })
    })
  })

  it('access expirado + refresh válido: me funciona e a resposta traz cookies novos', () => {
    cy.seedUser().then((user) => {
      cy.login(user.email, user.password)
      cy.getCookie('cr_rt').then((before) => {
        // TTL do access no ambiente de E2E: alguns segundos.
        cy.wait((Cypress.expose('accessTtlSeconds') + 1) * 1000)
        cy.gql(ME).then((res) => {
          expect(res.status).to.eq(200)
          expect(res.body.data.me.id).to.eq(user.id)
          const raw: string[] = ([] as string[]).concat(res.headers['set-cookie'] ?? [])
          expect(raw.some(c => c.startsWith('cr_at='))).to.eq(true)
          expect(raw.some(c => c.startsWith('cr_rt='))).to.eq(true)
        })
        cy.getCookie('cr_rt').its('value').should('not.eq', before!.value)
      })
    })
  })

  it('com os dois cookies inválidos, me → HTTP 401', () => {
    cy.setCookie('cr_at', 'invalido')
    cy.setCookie('cr_rt', 'invalido')
    cy.gql(ME).then((res) => {
      expect(res.status).to.eq(401)
      expect(res.body.errors[0].extensions.code).to.eq('UNAUTHENTICATED')
    })
  })

  it('POST /api/graphql sem o header anti-CSRF é rejeitado', () => {
    cy.request({ method: 'POST', url: '/api/graphql', body: { query: '{ __typename }' }, failOnStatusCode: false })
      .its('status')
      .should('eq', 403)
  })

  it('POST com Origin de outro site → 403', () => {
    cy.gql('{ __typename }', {}, { origin: 'https://evil.example' }).its('status').should('eq', 403)
  })

  it('logout apaga os cookies e o refresh antigo deixa de funcionar', () => {
    cy.seedUser().then((user) => {
      cy.login(user.email, user.password)
      cy.getCookie('cr_rt').then((rt) => {
        cy.gql('mutation { logout }').its('body.data.logout').should('eq', true)
        cy.getCookie('cr_at').should('be.null')
        cy.getCookie('cr_rt').should('be.null')
        cy.setCookie('cr_rt', rt!.value)
        cy.gql('mutation { refreshToken { user { id } } }')
          .its('status')
          .should('eq', 401)
      })
    })
  })

  it('respostas de /api/graphql têm Cache-Control no-store', () => {
    cy.gql('{ __typename }').its('headers.cache-control').should('include', 'no-store')
  })
})
