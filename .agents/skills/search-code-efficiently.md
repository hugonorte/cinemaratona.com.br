# Skill: Search Code Efficiently

**How to find things without reading the entire codebase.**

## Search Patterns for Laravel & GraphQL

- **Find GraphQL Types/Inputs**: 
  `grep_search (Pattern: "type User", Path: "graphql/")`
- **Find GraphQL Resolvers**:
  `grep_search (Pattern: "function __invoke", Path: "app/GraphQL/")`
- **Find Eloquent Models**:
  `grep_search (Pattern: "class .* extends Model", Path: "app/Models/")`
- **Find Services**:
  `grep_search (Pattern: "class .*Service", Path: "app/Services/")`
- **Find Tests**:
  `grep_search (Pattern: "public function test", Path: "tests/")`

## Use `view_file` Carefully
When you find the file you need, DO NOT read the entire file. Use `StartLine` and `EndLine` to read only the section of the file where the code you need is located.
