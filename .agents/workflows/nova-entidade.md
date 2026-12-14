# Workflow: Nova Entidade

**Uso:** Invocado pelo Agente quando o objetivo é criar uma nova entidade no banco de dados.

## Instruções

1. Lê a documentação do projeto, as regras de negócio em `.agents/rules` e analisa as instruções passadas pelo usuário.
2. Cria um novo arquivo na pasta `app/Models/` (usando `php artisan make:model [NomeDaEntidade] -m` para gerar também a migration).
3. Garante que:
   - A classe estenda `Illuminate\Database\Eloquent\Model`.
   - As propriedades (fillables, casts) e os relacionamentos (`hasMany`, `belongsTo`, etc.) sejam configurados corretamente.
4. Na migration gerada na pasta `database/migrations/`, adiciona as colunas necessárias seguindo os tipos e restrições corretos.
5. Se aplicável, cria também a respectiva estrutura no GraphQL editando `graphql/schema.graphql` ou criando um novo arquivo `.graphql`.
6. Informa ao usuário com um bloco de código de terminal contendo o comando exato que ele deve rodar para aplicar a migration: `php artisan migrate`.
