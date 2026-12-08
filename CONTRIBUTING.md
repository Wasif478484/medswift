# Contributing to MedSwift

Thanks for helping improve MedSwift. Keep changes small, reviewable, and testable. This project handles medicines and prescription data: correctness, privacy, and safe transactions matter more than speed.

## Before you start

- Node.js **24 LTS** and npm.
- Create your own `.env.local`; copy `.env.example`. **Never commit `.env.local`, `.env.production`, secrets, customer data, prescription documents, or real staff credentials.**
- Use a disposable Postgres database for integration testing. Local development uses embedded PGlite when `DATABASE_URL` is unset.
- Check `docs/superpowers/plans/`, `docs/adr/`, `GLOSSARY.md`, and `SYSTEM_DESIGN.md` for project decisions.
- Next.js 16 differs from older versions. Read relevant guides in `node_modules/next/dist/docs/`, not memory or older Next tutorials.

## Branch + commits

```powershell
git checkout -b <short-area>/<short-change>
git status
git pull --ff-only origin main
```

- Branch from current `main`; don't rewrite shared history, force-push, or push to `main` without project authorization.
- One logical change per commit; imperative commit messages, e.g. `Make checkout idempotency durable`.
- Don't bundle unrelated cleanup, generated artifacts, `.next`, `.pgdata`, `node_modules`, `tsconfig.tsbuildinfo`, local uploads, or snapshot output.
- Shared schema/migrations, auth, payment, shared contracts, package manifests, lock files, root config, shared tokens/navigation need lead/maintainer ownership. Don't edit shared files in parallel.
- Preserve existing user data. Test migrations on a backup/staging DB before production; no destructive resets.

## Setup + checks

```powershell
npm install
npm run db:migrate   # only when your local/staging DATABASE_URL requires it
npm run dev
```

Full checks before opening a PR:

```powershell
npm run validate:tokens
npx tsc -b
npm run lint
npm test
npm run test:smoke   # with npm run dev running
npm run build
```

Database changes:

```powershell
npm run db:generate
npm test
```

Inspect generated SQL. Migrations must be additive/safe, ordered, reversible where practical, compatible with both Neon Postgres and PGlite, and preserve existing data. `npm run db:seed` requires explicit `ALLOW_PROD_SEED=1` for production; don't seed real production.

## Code style

- TypeScript `strict`, no new dependencies without justification, no secrets in source, no hardcoded colours (semantic design tokens only).
- Reuse existing components, APIs, auth, validation, transactions, icons, styles, and patterns. No CSS framework or external icon pack.
- Use `tabular-nums` for money, quantities, timestamps, stock, ETAs, and IDs; `formatPKR`; `var(--...)` tokens; `tabular-nums`.
- Server-side authorization + validation; ownership checks before mutation; transactional stock changes; no `as any` unless narrowly justified; no fake data or misleading UI.
- Keep prescriptions private; no public prescription URLs; no sensitive PHI in logs, tests, commits, audit metadata, or screenshots.

## Tests

- Add tests for bugs/features at the correct seam; tests must be able to fail.
- Protect state machines, RBAC/IDOR, order totals, stock concurrency, idempotency, prescription privacy, migration safety, mobile contract parity.
- Keep tests independent; use `createTestDb`, test-only data, and isolated services; don't modify existing tests to hide regressions.
- Mark external verification (Neon, Vercel, real email, Blob, payment, EAS, live device, professional review) as **not verified** unless it was actually run.

## Pull request

- Explain what changed, why, risks, migration + rollback, test output, env/config names (never values), and outstanding work.
- Confirm no secrets/data artifacts, no production action, no pushed screenshots containing PHI, no fake verification.
- Request review; address spec compliance + code quality + Critical/Important findings. Keep unrelated findings separate.
- Healthcare product: no claim of legal, pharmacy, clinical, privacy, security, or regulatory compliance without qualified review.
