---
name: Technical Decisions & Rationale
description: Why tools were chosen, non-negotiable constraints, and architectural guidelines
type: reference
source: Extracted from memory system for .agents/memory/
---

# Technical Decisions & Rationale

This document explains *why* the tech stack is what it is, and defines the hard constraints that agents must respect.

## 1. Core Framework: Laravel
- **Why**: High performance, enterprise-ready, excellent built-in Dependency Injection and configuration management, vast ecosystem.
- **Constraint**: Stick to standard Laravel features and packages. Avoid reinventing the wheel when Laravel has a built-in solution (e.g., Validation, Auth, Events).

## 2. API Format: GraphQL (Lighthouse)
- **Why**: Allows clients to query exactly what they need, minimizing over-fetching. Strong typing for the API schema. Lighthouse provides a seamless integration with Eloquent.
- **Constraint**: Use `.graphql` schema files to define the API. Do NOT build traditional REST Controllers unless specifically asked to for third-party webhooks.

## 3. Database: MySQL & Eloquent
- **Why**: Reliable relational database. Eloquent provides an intuitive Active Record pattern.
- **Constraint**: 
  - ALWAYS use Eloquent relationships and Lighthouse's built-in relationship directives (`@hasMany`, `@belongsTo`) to resolve sub-fields efficiently.
  - Mitigate N+1 query problems.

## 4. Testing: PHPUnit
- **Why**: Standard in the Laravel ecosystem. Provides a mature testing model that is robust and widely supported.
- **Constraint**: Write Feature tests for GraphQL endpoints using `$this->graphQL(...)`. Unit test complex business logic in `Services`.

## 5. Coding Standards
- **Why**: Consistency makes code readable and maintainable.
- **Constraint**: Must follow PSR-12 and standard PHP conventions (PascalCase for classes, camelCase for methods).

## 6. Architecture & Services
- **Why**: Prevents bloated Controllers or massive Resolvers.
- **Constraint**: Keep Resolvers and Lighthouse directives clean. If a Mutation requires complex validation, database calls across multiple tables, or third-party integration, delegate to a dedicated Service class.

## 7. Security & Secrets
- **Why**: Hardcoded secrets leak into source control.
- **Constraint**: Use `.env` or `.env.example` for environment variable templates. Do not commit passwords, tokens, or connection strings.

## 8. External API & Caching Strategy (TMDB)
- **Why**: TMDB API provides movie data. A "Hybrid Cache" approach using the database is chosen to optimize for MVP costs (shared hosting, no Redis) while maintaining clean separation of concerns.
- **Constraint (MANDATORY FOR @engineer)**: 
  - **Cache Layer**: Use Laravel's native `Cache::remember()` with `CACHE_DRIVER=database` to store heavy JSON payloads from TMDB. Let Laravel manage TTLs (Time to Live) and expiration.
  - **Domain/Business Layer**: Do NOT create a heavy `movies` table to duplicate TMDB JSON data. Instead, use pivot tables (e.g., `movie_user_watchlist`) storing only integers: `user_id` and `tmdb_movie_id`. 
  - **Data Fetching Flow**: To get a user's movies, query the pivot table to get an array of `tmdb_movie_id`s, then iterate/map using `Cache::remember()` to fetch the hydrated JSON payload from the DB cache (or from TMDB if expired/missing).
