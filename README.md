# MedSwift

Medicine marketplace for Karachi: public storefront, pharmacy, rider and admin portals, built with Next.js App Router, Neon Postgres and Auth.js.

## Local setup

```bash
npm install
npm run dev
```

Open http://localhost:3000. The local database is embedded Postgres (PGlite) and migrates and seeds itself on first request.

## Commands

```bash
npm run dev            # Next.js dev server
npm run build          # validate tokens + production build
npm test               # unit tests
npm run test:smoke     # route smoke tests (dev server must be running)
npm run db:seed        # seed the local or production database
npm run db:generate    # generate a Drizzle migration
npm run validate:tokens # fail on hardcoded colours
```

## Staff access

Seeded allowlist emails:

- pharmacy@medswift.local
- rider@medswift.local
- admin@medswift.local

In development the magic link is printed to the terminal. In production, set `RESEND_API_KEY` and `EMAIL_FROM`.

## Deploy

Run `scripts/deploy-wizard.ps1` in PowerShell, or set `DATABASE_URL`, `AUTH_SECRET`, `AUTH_TRUST_HOST` (and optionally `RESEND_API_KEY`, `BLOB_READ_WRITE_TOKEN`) on Vercel and run `vercel --prod --yes`.

Live: https://medswift-pharmacy-network.vercel.app
