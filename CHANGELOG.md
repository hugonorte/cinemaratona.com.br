# Changelog

Todas as alterações relevantes do **Cinemaratona** serão documentadas neste arquivo.

O formato segue [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e o versionamento segue [Semantic Versioning](https://semver.org/lang/pt-BR/).

## [1.1.0] - 2026-12-24

### Adicionado
- **Autenticação e Cadastro**:
  - Escolha de **username único** no cadastro com verificação de disponibilidade em tempo real (`checkUsernameAvailability`), campos separados de **Nome** e **Sobrenome**, confirmação de senha com toggle de visibilidade independente e painel dinâmico com as 4 regras de senha forte (`03d0e19`).
  - Proteção anti-bot com **Cloudflare Turnstile** no cadastro e na recuperação de senha, incluindo configuração de CSP (`03d0e19`, `b1d4290`).
  - Fluxo completo de **"Esqueci minha senha"** com envio de e-mail transacional via **Resend**, token de uso único e página `/redefinir-senha` (`b1d4290`).
  - Botão de olho (mostrar/ocultar senha) no formulário de login (`dca5184`).
- **Perfil e Ranking**:
  - Ícone toggle **"Adicionar ao ranking"** em cada filme na tela de **Filmes favoritos**, inserindo o filme automaticamente na última posição do ranking e permitindo removê-lo diretamente (`b8b6e1d`).
- **Detalhes do Filme e Social**:
  - Toggle reativo do botão **"Quero assistir"** ↔ **"Quero reassistir"** conforme o filme está marcado como **Assistido** (`04a1a68`).
  - Botão **"Recomendar esse filme"** (exibido quando o filme está marcado como assistido) com modal de busca restrita exclusivamente aos amigos que o usuário segue (anti-spam, envio para 1 amigo por vez) e exibição privada no feed do destinatário (`04a1a68`).
  - Botão toggle de **curtir (coração)** no card de recomendação recebida (visível apenas para o destinatário), notificando no feed do remetente que o amigo curtiu a recomendação (`04a1a68`).

### Alterado
- **Modal de Cadastro**: restringido o fechamento do modal no modo cadastro apenas ao clique no botão **"x"** (bloqueando `Esc` e clique no fundo escuro) (`8d5a54f`).
- **Página de Detalhes do Filme**:
  - Clicar em **"Favorito"** também marca automaticamente o filme como **Assistido** e atualiza o estado visual do botão (`b4c16e7`).
  - Padronizada a cor de fundo do botão **"Marcar como assistido"** no estado não clicado para ficar igual aos botões **"Favorito"** e **"Quero assistir"** (`b4c16e7`).

### Desempenho
- **Upstash Redis**: reduzido o consumo de comandos com `ephemeralCache`, janela `fixedWindow` e cache de descoberta (`d989099`).

### Banco de Dados (Migrations)
- `0008_activity_liked.sql`: adicionada a coluna `liked` (`boolean NOT NULL DEFAULT false`) em `user_activities` para persistir curtidas em recomendações de filmes (`04a1a68`).

### Documentação
- Documentados o fluxo de cadastro com username único, senha forte, Turnstile, Cloudflare e recuperação de senha (`docs/auth-registration-and-password-reset.md`) e o guia de migração de e-mail Resend → Amazon SES (`docs/email-migration-resend-to-ses.md`) (`b1d4290`, `2b77a6b`).
- Documentadas regras e histórico de otimização do Upstash Redis (`1e7eeba`).

### Testes
- Adicionados testes unitários e E2E (Vitest + Cypress) cobrindo toggle de senha, cadastro forte/Turnstile, restrição de fechamento do modal de cadastro, toggle de favoritos para o ranking, favoritar marcando assistido, "Quero reassistir", recomendação a amigos e curtida no feed (`ee37494`, `ef9e68d`, `efbe6f3`, `b8b6e1d`, `8d5a54f`, `b4c16e7`, `04a1a68`).

---

## [1.0.0] - 2026-12-19

### Adicionado
- Versão inicial de produção do **Cinemaratona** (Nuxt 4 + GraphQL Yoga + MariaDB + Upstash Redis), com páginas de filmes, streamings no Brasil, perfil público, feed de atividades, listas (assistidos, favoritos, quero assistir), avaliações/reviews com curtidas, ranking pessoal, busca de filmes/usuários, Dica rápida, i18n (`pt-BR`, `en-US`, `es-ES`) e otimizações de SEO/AEO (`sitemap.xml`, `robots.txt`, `llms.txt`, Open Graph e Twitter Card).
