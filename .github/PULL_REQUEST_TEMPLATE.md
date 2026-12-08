## What changed

<!-- Brief summary. Link issue / plan / ADR. -->

## Why

<!-- User/problem + business/technical reason. -->

## Type

- [ ] Bug fix
- [ ] Feature
- [ ] Refactor
- [ ] Security hardening
- [ ] Data/schema migration
- [ ] Docs / test / infrastructure
- [ ] Breaking change

## Scope + ownership

- Files/modules:
- Shared contracts changed:
- Other agents/teams affected:
- Nothing pushed/deployed/migrated without authorization.

## Database migration + rollback

- [ ] No schema/data change
- [ ] Migration generated
- [ ] Migration tested on clean + populated staging DB
- [ ] Neon + PGlite compatibility checked
- [ ] Backup + restore checked
- [ ] Safe rollback / recovery documented
- [ ] No accidental data loss / no production reset

Migration name:
Rollback / recovery notes:

## Security + data safety

- [ ] Server-side validation + authorization + ownership checked
- [ ] Cross-tenant + IDOR + invalid/missing role + 401/403 checked
- [ ] Prescription privacy preserved (no public files / no PHI in logs)
- [ ] Secrets + environment names checked (no values printed/committed)
- [ ] No invented medicine stock, verification, ratings, pricing, delivery times, payment success, or metrics
- [ ] No prescription substitution / no unsafe prescription handling introduced
- [ ] Order + stock + payment invariants preserved
- [ ] Rate limiting / audit / retention considered

## Tests

Commands run:

```text
npm run validate:tokens
npx tsc -b
npm run lint
npm test
npm run test:smoke
npm run build
```

Results:

- Unit:
- Integration:
- Concurrency:
- E2E / manual:
- Regression:
- Pre-existing failures (proved separately):

## Verification evidence

<!-- Sanitized output / screenshots only. No real PHI, secrets, tokens, payment data, or private prescription content. -->

## Outstanding work + risks

- Not checked:
- Blocked:
- Residual risk:
- Follow-ups:
- Professional regulatory / clinical review needed:
