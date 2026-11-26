---
status: accepted
---

# PGlite for local development and tests

Local development and tests use PGlite, an embedded WebAssembly Postgres, with
the same Drizzle schema and SQL that Neon runs in production. Docker Compose
was the original plan, but Docker is not available on the development machine.

Considered alternatives: Docker Compose (blocked by the missing Docker daemon);
a Neon connection string for every developer (blocks all local work on
credentials); SQLite (a second schema that would drift from Postgres). PGlite
keeps one SQL dialect and one schema across environments, and lets the seed and
migration run in a single command. Next.js must load PGlite as an external
server package: bundling it rewrites `import.meta.url` to a virtual URL that
PGlite cannot read its WASM from. Production still uses Neon, so no production
code depends on the embedded database.
