# Padrões PHP e Eloquent

Sempre que escreveres, editares ou analisares código PHP que interaja com o banco de dados via Eloquent, deves seguir estritamente as seguintes regras:

- _Performance (Read-Only):_ Para consultas que servem apenas para leitura e exibição de dados (onde as entidades não serão atualizadas no banco, ou quando não precisar disparar eventos de Model), considere utilizar métodos do Query Builder nativo (`DB::table`) ou adicionar `->toBase()` à query (ex: `User::toBase()->get()`) para otimizar o uso de memória.
- _Injeção de Dependência:_ Repositórios ou Services devem ser injetados via construtor ou resolvidos via Service Container. O uso de facades (e.g. `User::create()`) também é perfeitamente idiomático no Laravel e permitido, a não ser que a abstração complique os testes.
- _Prevenção de N+1:_ Quando precisar retornar dados de tabelas relacionadas manualmente (fora da resolução automática do Lighthouse), utilize `with()` (e `with('relacionamento.aninhado')`) para fazer o eager loading de forma explícita. Nunca faça consultas ao banco de dados dentro de loops `foreach`.
- _Nomenclatura Padrão:_ Use a norma PSR-12. `PascalCase` para Classes e Traits. `camelCase` para métodos, propriedades e variáveis locais. Evite prefixos `_` para atributos privados/protegidos em PHP moderno.
- _Tratamento de Erros:_ Evite vazamento de detalhes de infraestrutura (Exception Leakage). Exceções de banco de dados (como `QueryException`) não devem ser devolvidas com a query bruta para o front-end GraphQL.
- _Mutations GraphQL:_ Toda a lógica complexa de negócios que requer transações de banco de dados deve ser executada dentro de `DB::transaction(function() { ... })` para garantir que dados incompletos não sejam salvos no banco.
