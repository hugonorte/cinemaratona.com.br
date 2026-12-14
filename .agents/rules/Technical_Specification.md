# Technical Specification

## Stack
- **Backend Framework**: Laravel
- **API Protocol**: GraphQL (via nuwave/lighthouse)
- **Database**: MySQL
- **Authentication**: Laravel Sanctum (or Passport) for API token authentication.

## Architecture Guidelines
- **GraphQL First**: All interactions with the client must be done through the GraphQL API defined in `graphql/schema.graphql`.
- **Lighthouse Directives**: Use directives like `@create`, `@update`, `@delete`, `@paginate` for standard operations.
- **Custom Resolvers**: Placed in `app/GraphQL/Mutations/` or `app/GraphQL/Queries/` for complex operations (e.g., accepting a friend request, rating a movie).
- **Services Layer**: Heavy business logic should reside in `app/Services/` and be injected into the GraphQL resolvers.

## Data Modeling
- **Users**: Standard Laravel authentication model.
- **Movies (TMDB Hybrid Cache Strategy)**: 
  - **Do NOT** create a heavy `movies` table to store metadata (titles, posters, overviews).
  - Use a Hybrid Caching approach: Store TMDB API JSON payloads using Laravel's native Cache (`CACHE_DRIVER=database`).
  - Store only the `tmdb_movie_id` in relational/pivot tables when relating a movie to a user (e.g., `user_movie_watchlist`). When displaying the data, fetch the IDs from the pivot table and resolve the full JSON payload via `Cache::remember()`.
- **Ratings/Reviews (Watches)**: A pivot/activity table linking Users to Movies, storing the mandatory 1-5 score, optional review text, and visibility setting (Private, Friends, Public).
- **Friendships**: Self-referencing many-to-many relationship on Users.

## Development Methodology
- **TDD (Test-Driven Development) is ABSOLUTELY MANDATORY**.
- There are **ZERO EXCEPTIONS**. No functional code, class, function, or API route may be written or proposed by any agent (especially @engineer) without first writing the failing test (RED phase). Loopholes are strictly forbidden.
