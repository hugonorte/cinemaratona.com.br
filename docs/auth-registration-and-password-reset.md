# Autenticação: Cadastro com Username Único, Senha Forte, Turnstile e Esqueci Minha Senha

Documentação consolidada das funcionalidades de autenticação, segurança de borda (Cloudflare), envio de e-mail transacional (Resend) e validações entregues com TDD e validadas no pipeline CI/CD.

---

## 1. Cadastro de Usuário (`AuthForm.vue` e API GraphQL)

### 1.1 Ordem e experiência de uso (UI/UX)
Na aba **Cadastre-se** (`app/components/auth/AuthForm.vue`), os elementos seguem esta ordem natural de DOM e foco por teclado:
1. **Continuar com Google** (`data-cy="google-auth-btn"`) + divisor **"ou"** (prioridade para o cadastro rápido).
2. **Nome** (`#auth-first-name`, `data-cy="register-first-name"`, `autocomplete="given-name"`).
3. **Sobrenome** (`#auth-last-name`, `data-cy="register-last-name"`, `autocomplete="family-name"`) — combinados no envio como `name`.
4. **Nome de usuário no Cinemaratona** (`#auth-username`, `data-cy="register-username"`).
5. **E-mail** (`#auth-email`, `data-cy="login-email"`).
6. **Senha** (`#auth-password`, `data-cy="login-password"`) com botão de visibilidade **olho aberto/fechado** (`data-cy="login-password-toggle"`).
7. **Painel dinâmico de regras de senha forte** (`data-cy="password-rules"`).
8. **Confirmar senha** (`#auth-password-confirm`, `data-cy="register-password-confirm"`) com botão independente de **olho aberto/fechado** (`data-cy="register-password-confirm-toggle"`).
9. **Widget Cloudflare Turnstile** (`data-cy="register-turnstile"`, exibido quando `NUXT_PUBLIC_TURNSTILE_SITE_KEY` está configurado).

Todos os textos, hints e erros estão traduzidos em `i18n/locales/pt-BR.json`, `en-US.json` e `es-ES.json`.

### 1.2 Regras do nome de usuário (`layers/api/server/lib/username.ts`)
- **Normalização:** `trim().toLowerCase()` (*case-insensitive*).
- **Formato para escolha no cadastro (`CHOSEN_USERNAME_RE`):**
  - De **3 a 30 caracteres**.
  - Deve **começar com letra** (`a-z`).
  - Apenas letras minúsculas ASCII (`a-z`), números (`0-9`) e underline (`_`).
  - Não pode terminar com `_` nem conter `__` consecutivos.
  - Bloqueio de lista de termos reservados (`RESERVED_USERNAMES`: `admin`, `root`, `api`, `login`, `suporte`, `cinemaratona`, etc.).
- **Compatibilidade legada:** `isValidUsername` aceita `[a-z0-9_-]` para manter funcionando perfis antigos e contas criadas via Google OAuth.
- **Verificação em tempo real e proteção contra *race condition*:**
  - Frontend valida formato localmente antes de chamar a API (custo zero de Redis para entradas inválidas) e usa *debounce* de **500 ms** na query `checkUsernameAvailability(username: String!): Boolean!`.
  - Backend verifica disponibilidade antes do `INSERT` e também captura violação da constraint `UNIQUE` (`users_username_unique`) no MySQL, retornando o código `USERNAME_TAKEN` (HTTP `409`) com mensagem convidando o usuário a escolher outro nome.

### 1.3 Política de senha forte (`layers/api/server/lib/password.ts`)
Compartilhada entre backend (`assertPasswordPolicy`) e frontend (`evaluatePasswordRules`):
- Mínimo de **8 caracteres** (máximo de **72 bytes** em UTF-8, limite do bcrypt).
- Pelo menos **uma letra maiúscula** (`/\p{Lu}/u`).
- Pelo menos **um número** (`/[0-9]/`).
- Pelo menos **um caractere especial** (`/[^\p{L}\p{N}\s]/u`).
- Confirmação obrigatória (`password_confirmation`) validada no frontend e no resolver `createUser`.

---

## 2. Esqueci Minha Senha e Redefinição

### 2.1 Fluxo completo
1. **Solicitação (`requestPasswordReset`):**
   - Acessível pelo link **"Esqueci minha senha"** (`data-cy="forgot-password-link"`) na aba de login (tanto em `/login` quanto no modal).
   - Protegida por **Cloudflare Turnstile** + 3 camadas de rate limiting no Redis.
   - **Anti-enumeração:** API e interface retornam sempre a mesma resposta neutra (*"Se este e-mail estiver cadastrado..."*), exista ou não a conta.
2. **Token de uso único (`layers/api/server/services/password-reset.service.ts`):**
   - Token aleatório de **256 bits** (`base64url`), armazenado no Upstash Redis **somente como hash SHA-256** (`cr:auth:pwd-reset:<hash>`) com TTL de **30 minutos**.
   - Consumo atômico via **`GETDEL`** (impede reutilização mesmo em cliques simultâneos).
3. **Redefinição (`app/pages/redefinir-senha.vue` e mutation `resetPassword`):**
   - Lê `?token=` e limpa imediatamente a query string com `window.history.replaceState`.
   - Exige a mesma política de senha forte + confirmação + toggles de olho aberto/fechado.
   - Ao salvar a nova senha, chama `invalidateUserSessions(userId)` em `layers/api/server/services/auth.service.ts` (`cr:auth:pwd-changed:<userId>`), revogando todos os refresh tokens emitidos antes da troca.

### 2.2 E-mail transacional (`layers/api/server/lib/email.ts`)
- Desacoplado por meio da interface `EmailProvider` (`send(message)`).
- Provedor atual do MVP: **Resend** via API HTTP (`fetch`, compatível com Cloudflare Workers), região **São Paulo (`sa-east-1`)**, enviando pelo subdomínio dedicado **`mail.cinemaratona.com.br`** (sem interferir nos e-mails da Hostinger em `@cinemaratona.com.br`).
- *Click tracking* e *open tracking* mantidos **desativados** para não reescrever links de redefinição de senha.
- Para migração futura em alto volume, consulte [email-migration-resend-to-ses.md](./email-migration-resend-to-ses.md).

---

## 3. Segurança na Cloudflare (Plano Free) e Rate Limiting no Redis

### 3.1 Camadas ativas na Cloudflare
| Camada | Configuração aplicada | Objetivo |
| :--- | :--- | :--- |
| **Bot Fight Mode** | Ativado (`Segurança → Configurações`) | Detectar e desafiar assinaturas conhecidas de bots. |
| **WAF Rate Limiting** | `API GraphQL: 60 req / 10 s por IP` → `Bloquear` | Cortar rajadas na borda antes do Worker e do Upstash Redis. |
| **WAF Custom Rule 1** | `POST /api/graphql` sem `x-requested-with: cinemaratona` → `Bloquear` | Rejeitar scripts simples sem header anti-CSRF na borda. |
| **WAF Custom Rule 2** | `URI in {"/login" "/redefinir-senha" "/api/graphql"}` e `cf.threat_score > 14` → `Desafio gerenciado` | Desafiar IPs de baixa reputação nas rotas sensíveis. |
| **Cloudflare Turnstile** | Widget `Cinemaratona Cadastro` (modo Gerenciado, sem pre-clearance) | Bloquear bots distribuídos no cadastro e no "Esqueci minha senha". |
| **SSL/TLS & HSTS** | `Full (Strict)`, `Always Use HTTPS`, HSTS ativo (1 mês), DNS Proxied | Garantir HTTPS estrito para cookies `__Host-*` e `cf-connecting-ip` confiável. |
| **DNS de E-mail** | DKIM/SPF do Resend em `mail.cinemaratona.com.br` + `TXT _dmarc.mail` (`v=DMARC1; p=quarantine; adkim=r; aspf=r;`) | Entregabilidade em Gmail/Outlook e proteção contra spoofing sem alterar a Hostinger. |

### 3.2 CSP (`nuxt.config.ts`)
A política `Content-Security-Policy` em modo *enforcing* foi atualizada para liberar `https://challenges.cloudflare.com` em `script-src`, `connect-src` e `frame-src`.

### 3.3 Limites adicionados no Upstash Redis (`layers/api/server/lib/ratelimit.ts`)
Todos configurados com `slidingWindow` e `ephemeralCache: new Map()` em memória:
- `checkUsernameIp`: **15 req / 1 min** por IP.
- `passwordResetIp`: **10 req / 15 min** por IP.
- `passwordResetEmailIp`: **3 req / 15 min** por `(hash(email), IP)`.
- `passwordResetEmail`: **5 req / 1 h** por `hash(email)` (proteção contra *email bombing*).
- `passwordResetConfirmIp`: **10 req / 15 min** por IP.

---

## 4. Variáveis de Ambiente

Documentadas em `.env.example` (valores reais devem permanecer apenas no `.env` local e nos Secrets de produção, nunca no Git):

```env
# Cloudflare Turnstile (opcional em dev/testes; obrigatório em produção)
NUXT_PUBLIC_TURNSTILE_SITE_KEY=
TURNSTILE_SECRET_KEY=

# E-mail transacional (Resend no MVP)
EMAIL_PROVIDER=resend
RESEND_API_KEY=
EMAIL_FROM="Cinemaratona <noreply@mail.cinemaratona.com.br>"
```

---

## 5. Validação e Commits da Entrega

- **Pipeline CI/CD (GitHub Actions):** **514 testes** (unitários + integração) e **61 testes E2E (Cypress)** aprovados com **0 erros de typecheck**.
- **Histórico de commits na `main`:**
  - `03d0e19` — `feat(auth): escolha de username único, senha forte, confirmação e Cloudflare Turnstile`
  - `b1d4290` — `feat(auth): implementa esqueci minha senha com Resend, Turnstile e guia de migração SES`
  - `ee37494` — `test(profile): atualiza teste de integração de username para escolha explícita no cadastro`
  - `ef9e68d` — `test(integration): atualiza CSP do Turnstile e usernames explícitos nos testes de integração`
  - `efbe6f3` — `test(e2e): atualiza seletor de cadastro para #auth-first-name em friends.cy.ts`
