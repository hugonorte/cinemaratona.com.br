# Guia de Migração de E-mail Transacional: Resend → Amazon SES

Este documento orienta o **gestor do site** e o **desenvolvedor** sobre quando e como migrar o envio de e-mails transacionais (ex.: "Esqueci minha senha") do **Resend** (usado no MVP) para o **Amazon SES** em cenários de alto volume, sem impacto nos e-mails humanos da Hostinger (`@cinemaratona.com.br`) e com possibilidade de rollback imediato.

---

## 1. Quando migrar? (Critérios para o Gestor)

- **Resend Free:** cobre até **3.000 e-mails/mês** (limite de **100/dia**) sem custo.
- **Resend Pro:** \$20/mês para 50.000 e-mails/mês.
- **Amazon SES:** ~\$0,10 a \$0,16 por 1.000 e-mails (ex.: **100.000 e-mails/mês custam ~\$10–\$16**).

**Gatilho recomendado para planejar a migração:**
- Quando o site começar a bater recorrentemente o teto diário do Resend Free (100 e-mails/dia) ou ultrapassar ~50.000 e-mails/mês com previsão de crescimento contínuo.

---

## 2. Passo a passo do Gestor do Site (AWS + Cloudflare DNS)

> **Importante:** usar um subdomínio dedicado (ex.: `mail.cinemaratona.com.br` ou `ses.cinemaratona.com.br`) garante que os registros MX/SPF do domínio raiz (`cinemaratona.com.br` na Hostinger) **não sejam alterados**.

### 2.1 Criar e verificar a identidade no Amazon SES
1. Acesse o console da AWS → **Amazon Simple Email Service (SES)** na região **`sa-east-1` (São Paulo)**.
2. Vá em **Identities** → **Create identity**:
   - **Identity type:** `Domain`
   - **Domain:** `mail.cinemaratona.com.br` *(ou `ses.cinemaratona.com.br` se quiser manter Resend e SES ativos em paralelo durante a transição!)*.
   - **Custom MAIL FROM domain (opcional, recomendado):** `bounce.mail.cinemaratona.com.br`.
   - **Easy DKIM:** `RSA_2048_BIT` (habilitado).
3. Anote os registros DNS (`CNAME` de DKIM e `MX`/`TXT` do Custom MAIL FROM) exibidos pela AWS.

### 2.2 Adicionar os registros DNS na Cloudflare
1. Acesse **Cloudflare → `cinemaratona.com.br` → DNS → Registros**.
2. Cadastre os registros fornecidos pelo Amazon SES **sempre com Proxy DESATIVADO (nuvem cinza / Somente DNS)**.
   - Se usar `ses.cinemaratona.com.br`, os registros do Resend em `mail.cinemaratona.com.br` permanecem intactos, permitindo rollback instantâneo!
3. Aguarde o status **Verified** no console do Amazon SES (geralmente leva alguns minutos).
4. Confira se o registro **DMARC** (`_dmarc.cinemaratona.com.br`) existe (ex.: `v=DMARC1; p=quarantine; rua=mailto:dmarc@cinemaratona.com.br`).

### 2.3 Sair do Sandbox do Amazon SES (obrigatório antes de ir para produção)
Contas novas da AWS começam em modo **Sandbox** (só enviam para e-mails verificados):
1. No console do SES, vá em **Account dashboard** → **Request production access**.
2. Preencha:
   - **Mail type:** `Transactional`
   - **Website URL:** `https://cinemaratona.com.br`
   - **Use case description:** explicar que os envios são estritamente transacionais disparados por ação do usuário (redefinição de senha e notificações de segurança), com proteção Cloudflare Turnstile e rate limiting em 3 camadas.
   - Informe como bounces/reclamações serão tratados (ex.: monitoramento SNS/CloudWatch).
3. Aguarde a aprovação da AWS (normalmente 24–48 horas).

### 2.4 Criar credencial IAM com privilégio mínimo
1. No **AWS IAM → Users → Create user** (ex.: `cinemaratona-ses-sender`).
2. Anexe uma política inline **restrita apenas a `ses:SendEmail`** para a identidade verificada:
   ```json
   {
     "Version": "2012-10-17",
     "Statement": [
       {
         "Effect": "Allow",
         "Action": ["ses:SendEmail"],
         "Resource": "arn:aws:ses:sa-east-1:<ACCOUNT_ID>:identity/ses.cinemaratona.com.br"
       }
     ]
   }
   ```
3. Gere o par `AWS_ACCESS_KEY_ID` e `AWS_SECRET_ACCESS_KEY` e cadastre-os como **Secrets criptografados** no ambiente de produção (Cloudflare Workers / `.env` de produção) — **nunca** no Git.

---

## 3. Passo a passo do Desenvolvedor (Código, Testes e Rollout)

O envio de e-mail já está isolado pela interface `EmailProvider` em [`layers/api/server/lib/email.ts`](../layers/api/server/lib/email.ts). Nenhuma regra de negócio (como `password-reset.service.ts`) precisa ser alterada.

### 3.1 Variáveis de ambiente (`layers/api/server/lib/env.ts` e `.env.example`)
1. Amplie `EMAIL_PROVIDER` em `layers/api/server/lib/env.ts`:
   ```ts
   EMAIL_PROVIDER: z.enum(['resend', 'ses']).default('resend'),
   AWS_REGION: z.string().min(1).default('sa-east-1'),
   AWS_ACCESS_KEY_ID: z.string().min(1).optional(),
   AWS_SECRET_ACCESS_KEY: z.string().min(1).optional(),
   ```
2. Documente as novas variáveis no `.env.example`.

### 3.2 Implementar o adaptador Amazon SES v2 (compatível com Cloudflare Workers)
> **Atenção ao runtime Workers:** evite importar o `@aws-sdk/client-sesv2` inteiro se quiser manter o bundle enxuto. Prefira assinar a chamada HTTP da **SES v2 API** (`POST https://email.{region}.amazonaws.com/v2/email/outbound-emails`) usando **AWS Signature V4 com Web Crypto (`crypto.subtle`)** (ou `aws4fetch`) + `fetch()`.

1. Escreva primeiro os testes unitários em `layers/api/tests/unit/email.test.ts` (TDD Red → Green) cobrindo:
   - Assinatura/headers enviados para `https://email.{region}.amazonaws.com/v2/email/outbound-emails`.
   - Payload JSON (`FromEmailAddress`, `Destination.ToAddresses`, `Content.Simple.Subject/Body`).
   - Tratamento de erro HTTP (4xx/5xx) e timeout.
2. Implemente `createSesEmailProvider(config, fetchFn)` em `layers/api/server/lib/email.ts` implementando `EmailProvider`.
3. Atualize `getEmailProvider()` em `layers/api/server/lib/email.ts`:
   ```ts
   if (env.EMAIL_PROVIDER === 'ses') {
     if (!env.AWS_ACCESS_KEY_ID || !env.AWS_SECRET_ACCESS_KEY) return null
     return createSesEmailProvider({
       region: env.AWS_REGION,
       accessKeyId: env.AWS_ACCESS_KEY_ID,
       secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
       from: env.EMAIL_FROM,
     })
   }
   ```
4. Execute `pnpm test:unit`, `pnpm typecheck` e valide em staging enviando um e-mail real de redefinição de senha para Gmail, Outlook e um e-mail próprio, checando os headers `SPF=PASS`, `DKIM=PASS` e `DMARC=PASS`.

### 3.3 Cutover e Rollback sem downtime
1. Faça deploy do código com suporte a `'ses'` mantendo `EMAIL_PROVIDER=resend`.
2. Cadastre os secrets `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` e `AWS_REGION=sa-east-1` em produção.
3. Atualize em produção:
   ```env
   EMAIL_PROVIDER=ses
   EMAIL_FROM="Cinemaratona <noreply@ses.cinemaratona.com.br>"
   ```
4. Teste imediatamente o fluxo de "Esqueci minha senha" em produção e acompanhe os logs (`password_reset_email_failed`) e métricas de bounce/complaint no console do SES.
5. **Rollback instantâneo:** se qualquer problema ocorrer, basta voltar `EMAIL_PROVIDER=resend` e `EMAIL_FROM="Cinemaratona <noreply@mail.cinemaratona.com.br>"` sem precisar reverter código.
6. Após 14 dias estáveis no SES, o gestor pode revogar a API Key do Resend e remover os registros DNS antigos do subdomínio do Resend.
