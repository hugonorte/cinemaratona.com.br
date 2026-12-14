---
name: Architecture & Project Structure
description: Core architectural patterns, directory layout, and high-level design
type: reference
source: Extracted from memory system for .agents/memory/
---

# Architecture & Project Structure

## 1. Directory Layout

This project follows a standard Laravel directory structure with GraphQL integration via Lighthouse:

```text
/
├── app/
│   ├── GraphQL/         # GraphQL schema resolvers (Queries, Mutations, Types)
│   ├── Http/Controllers/ # REST API endpoints (if any)
│   ├── Models/          # Eloquent Models
│   └── Services/        # Business logic (interfaces and implementations)
├── database/
│   ├── migrations/      # Eloquent database migrations
│   ├── seeders/         # Database seeders
│   └── factories/       # Model factories
├── graphql/             # GraphQL schema files (*.graphql)
├── tests/               # PHPUnit test projects (Unit and Feature tests)
├── routes/              # Route definitions (api.php, web.php, etc.)
├── .env                 # Configuration variables
├── composer.json        # PHP dependencies
└── .agents/             # Agent rules, workflows, and memory cache
```

## 2. Core Architectural Patterns

### Layered Architecture
The application separates concerns into discrete layers:
- **Presentation Layer (GraphQL)**: Receives GraphQL requests, validates input via Lighthouse rules, and resolves fields or mutations.
- **Business Logic Layer (Services)**: Contains the core business rules. Operates on domain models and handles complex logic.
- **Data Access Layer (Eloquent Models)**: Handles database connectivity, queries, and persistence using Laravel Eloquent.

### Dependency Injection (DI)
- Laravel's built-in Service Container is used exclusively.
- Services and dependencies should be injected via constructor or resolved when needed.
- Never use `new` to instantiate complex services.

### GraphQL (Lighthouse)
- Schema-first approach using `.graphql` files in the `graphql/` directory.
- Lighthouse directives (e.g., `@all`, `@paginate`, `@create`) are used heavily for standard CRUD operations to minimize boilerplate.
- Custom logic is implemented via custom Resolvers (Queries/Mutations) in `app/GraphQL/`.

### Eloquent (ORM)
- Code-first approach with migrations.
- **Pre-loading Data**: Use `with()` to eager load relationships and avoid N+1 query problems.
- **Read-Only Queries**: Consider `.toBase()` or Query Builder for complex read-only queries with no model instantiation needs.

## 3. Data Flow Example

**Querying a list of movies with ratings:**

1. **Client** calls a GraphQL Query `{ movies { title, ratings { score } } }`.
2. **Lighthouse** parses the schema and routes the request.
3. If using `@all` or `@paginate`, Lighthouse automatically queries the `movies` table.
4. **Eloquent** fetches the data, and Lighthouse resolves relationships based on the schema definitions.
5. The JSON response is returned to the client.

## 4. Configuration and Environments

- `.env`: Contains global configuration (e.g., database connections, logging settings).
- **Secrets**: Never commit passwords or API keys to the repository. Use environment variables.

## 5. Error Handling and Logging

- **Logging**: Configured via Laravel's built-in logging channel system (Monolog).
- **Global Exception Handling**: Unhandled exceptions are formatted and returned as structured GraphQL errors.
