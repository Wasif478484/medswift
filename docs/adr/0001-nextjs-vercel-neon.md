---
status: accepted
---

# Next.js App Router on Vercel with Neon Postgres

MedSwift v1 is one Next.js App Router application deployed on Vercel, with
Neon Postgres as the single source of truth for stock, orders, staff roles and
verifications. The prototype's React components and CSS carry over; the
prototype's separate client-side state slices do not.

Considered alternatives: keep the Vite SPA and add serverless functions (two
deployment shapes, more glue); use Supabase for database plus auth plus storage
(fewer moving parts, stronger vendor lock-in); stay browser-only with
`localStorage` (cannot support four roles sharing state). We chose Next.js
because Vercel is the target host and one app can serve both public pages and
role-gated portals. We chose Neon because the workload is a small pilot and
the data needs one shared write model.
