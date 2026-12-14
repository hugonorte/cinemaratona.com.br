---
name: Coding Conventions
description: Required coding standards, naming conventions, and best practices for PHP
type: reference
source: Extracted from memory system for .agents/memory/
---

# Coding Conventions (Laravel / PHP / GraphQL)

All code written by agents MUST follow these strict conventions.

## 1. Naming Conventions

- **Classes, Traits, Interfaces**: `PascalCase`
- **Interfaces**: Suffix `Interface` (e.g., `UserRepositoryInterface`) or standard naming. Do not use `I` prefix.
- **Methods and Properties**: `camelCase` (e.g., `getActiveUsers()`)
- **Local Variables and Parameters**: `camelCase` (e.g., `userId`, `activeUsers`)
- **Private/Protected Fields**: `camelCase` (e.g., `dbContext`, `logger`). Do not use `_` prefix.
- **Constants**: `UPPER_SNAKE_CASE` (e.g., `MAX_RETRY_COUNT`)
- **Traits**: Suffix `Trait` (e.g., `HasRolesTrait`)
- **GraphQL Schema**: `camelCase` for fields and queries/mutations, `PascalCase` for Types and Inputs.

## 2. Tipagem e Retornos

- **Strict Types**: Usar `declare(strict_types=1);` no topo dos arquivos PHP.
- **Tipagem de parâmetros e retornos**: Sempre tipar parâmetros e definir tipos de retorno explícitos nos métodos (e.g. `public function getUser(int $id): ?User`).
- **Nulo**: Usar `?` para tipos anuláveis em vez de depender apenas de documentação PHPDoc.

## 3. Dependency Injection (DI)

- Use injeção de dependência via construtor, que é resolvida automaticamente pelo Service Container do Laravel.
- Exemplo:
  ```php
  class MovieService
  {
      public function __construct(
          private readonly LoggerInterface $logger
      ) {}
  }
  ```

## 4. Eloquent e Performance

- **N+1 Problem**: Sempre use `with()` para fazer o eager loading de relacionamentos ao construir queries personalizadas. Para o Lighthouse GraphQL, garanta que os relacionamentos estão mapeados no schema (ex: `@hasMany`, `@belongsTo`).
- **Performance de Memória**: Se for iterar sobre milhares de registros, prefira o método `chunk()` ou `cursor()`.
- **Read-Only**: Para queries densas e relatórios, considere o uso de `toBase()` para evitar overhead de instâncias de Models.

## 5. GraphQL Resolvers (Lighthouse)

- Os resolvers customizados (Queries ou Mutations) devem estar na pasta `app/GraphQL/Queries` ou `app/GraphQL/Mutations`.
- Assinatura padrão de um resolver Lighthouse:
  ```php
  public function __invoke($_, array $args)
  {
      // ... logic
  }
  ```
- Delegue as regras complexas para as classes de `Service`.

## 6. Testing (TDD is STRICTLY MANDATORY)

- **TDD Requirement (NO EXCEPTIONS)**: You MUST use Test-Driven Development. Em nenhuma hipótese nenhum agente criador de código (principalmente o @engineer) deve criar classes, funções ou rotas sem passar por testes unitários primeiro (fase RED). É estritamente proibido criar o código final antes de o teste falhar.
- **Frameworks**: Use `PHPUnit` for tests, `Mockery` for mocking interfaces.
- **Naming**: `*Test.php` (e.g., `MovieServiceTest.php`).
- **Structure**: Use Arrange / Act / Assert pattern.
- Para GraphQL, utilize os métodos de teste HTTP do Lighthouse (ex: `$this->graphQL('query { movies { id } }')`).

## 7. SOLID & Clean Code

- **Single Responsibility Principle**: Uma classe deve ter apenas um motivo para mudar.
- **Open/Closed Principle**: Aberto para extensão, fechado para modificação.
- **Dependency Inversion**: Dependa de abstrações, não de implementações concretas (use interfaces quando necessário).

## 8. Exceptions

- Não utilize Exceptions para fluxo de controle básico.
- Lance Exceptions específicas (e.g., `InvalidArgumentException`, `ModelNotFoundException`).
- O Lighthouse cuida de transformar as exceções em mensagens de erro padrão do GraphQL. Garanta que a mensagem é limpa para o front-end, evitando vazamento de queries SQL (Exception Leakage).

## 9. PHP Features to Use

- Use Promoted Properties no construtor para evitar boilerplate.
- Use `match` expressions em vez de `switch` longos.
- Utilize Nullsafe Operator (`?->`) em vez de checagens repetitivas de `is_null`.
- Faça uso intenso de Collection Methods do Laravel (`map`, `filter`, `reduce`).
