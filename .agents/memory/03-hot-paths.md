---
name: Hot Paths & Critical Files
description: Frequently modified files, stable core areas, and change impact zones
type: reference
source: Extracted from memory system for .agents/memory/
---

# Hot Paths & Critical Files — Quick Reference

## High-Frequency Zones (Change Often)

These files/dirs change frequently and should be understood when context is needed:

### GraphQL Schema
- `graphql/schema.graphql` — and other `.graphql` files. The entry point for API definitions.

### Resolvers & Services
- `app/GraphQL/Mutations/` — Custom mutations that require more logic than simple CRUD.
- `app/GraphQL/Queries/` — Custom queries.
- `app/Services/` — Core business logic goes here.

### Models
- `app/Models/` — Eloquent Entities. Changed when database schema updates are needed.

### Tests
- `tests/Feature/` and `tests/Unit/` — Must be updated whenever new logic or schemas are added.

## Stable Core (Rarely Change)

These are unlikely to need modification during feature development:

- `composer.json` — Only changes when adding/removing packages.
- `config/` — Rarely modified after initial setup.
- `database/migrations/` — Past migrations should NOT be modified. Instead, create a new migration.

## Impact Zones (Changes Break Multiple Places)

Editing these requires careful consideration of side effects:

### Critical Config
- `.env` — affects database connections, external APIs, and logging.

### Shared Schema Definitions
- `graphql/schema.graphql` — Changes to core types or inputs break frontend queries.

## By Feature Area

### Core Entities
- `app/Models/User.php`
- `app/Models/Movie.php`
- `app/Models/Rating.php`
- `app/Models/Review.php`

### Main APIs
- `graphql/schema.graphql` -> The main schema defines the available queries and mutations for the Cinematic social network.

## Red Flags (Likely to Cause Issues)

When editing these, slow down and test thoroughly:

- Modifying past Eloquent Migrations → Never do this if they have run in production or staging.
- Changing relationships in Eloquent Models without updating the Lighthouse Schema (can lead to hidden N+1 or broken fields).

## File Size Reference

- Small (< 150 lines): Safe to refactor
- Medium (150-400 lines): Typical for complex services.
- Large (> 400 lines): Red flag! Consider splitting into smaller services or extracting responsibilities.
