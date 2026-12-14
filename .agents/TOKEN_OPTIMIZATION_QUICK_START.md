# Token Optimization Quick Start

**Token efficiency is critical.** Following this workflow reduces token usage by 60-80% while working on the codebase.

## Quick Links
- `CLAUDE.md`                             ← Quick reference (read this first!)
- `.agents/memory/01-architecture.md`     ← Project architecture
- `.agents/memory/02-conventions.md`      ← Coding rules
- `.agents/memory/03-hot-paths.md`        ← Where to find things
- `.agents/memory/04-tech-decisions.md`   ← Why decisions were made

## The Golden Rules

### 1. Cache First, Search Second, Read Last
Do **not** use `ls` or read entire files unless strictly necessary.
- **Cache**: Check `.agents/memory/` for file locations and patterns.
- **Search**: Use `grep_search` to find exact lines.
  ```bash
  Tool: grep_search (Pattern: "[NAME]", Path: "tests/", Includes: ["*.php"])
  ```
- **Read**: Use `view_file` with `StartLine` and `EndLine` to read ONLY the relevant 50 lines.

### 2. Do Not Explore the Codebase
You already know the structure from `CLAUDE.md` and `.agents/memory/01-architecture.md`. 
If you need to know how a Service or a GraphQL resolver is written, search for one and read just the first 30 lines. Don't read the whole file.

### 3. Replace, Don't Rewrite
When editing code, ALWAYS use `replace_file_content` or `multi_replace_file_content`. NEVER generate the entire file in your output unless you are creating a new one.

### 4. Tests as Documentation
Want to know how a class works?
1. Find the test for it (`tests/Unit/` or `tests/Feature/`).
2. Read the test file. It's shorter and explains the expected behavior better than the implementation code.

## The Standard Workflow

1. **Plan**: Understand requirements without looking at code.
2. **Grep**: Search for the file you need to modify.
3. **Read**: View ONLY the relevant lines of that file.
4. **Edit**: Use targeted replacements.
5. **Test**: Run `php artisan test --filter NameOfTest`.
6. **Commit**: Keep changes isolated and well-described.
