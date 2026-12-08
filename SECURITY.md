# Security Policy

MedSwift is healthcare-commerce software. Security issues can affect customer, pharmacy, prescription, payment, and operational data. **Do not open a public issue for a vulnerability.**

## Report a vulnerability

Use GitHub **Security → Report a vulnerability** on `Wasif478484/medswift`, if enabled. Otherwise contact the repository owner privately through GitHub. Include:

- Affected commit + environment.
- Impact + realistic reproduction.
- Affected roles / tenant boundaries.
- Whether customer data, prescription documents, stock, order totals, payment state, secrets, or staff permissions are at risk.
- Suggested remediation, if known.
- Proof-of-concept only on systems you own; **never test production data, other users' prescriptions/orders, or live pharmacy accounts**.

Do not include real personal/medical information, card data, passwords, OTPs, `AUTH_SECRET`, database URLs, Blob tokens, email tokens, payment secrets, or private keys in a report.

## Scope

Highest concerns: authentication + session revocation; customer/pharmacy/rider/admin authorization; IDOR + cross-tenant access; prescription document privacy + spoofed uploads; payment webhooks + replay + double charging; order/stock integrity + idempotency + overselling; injection + XSS + CSRF; secrets + logs + backups + retention; dependency vulnerabilities; accidental public exposure.

## Project hygiene

- Report suspected secrets in git history immediately; **rotate** affected credentials, don't just delete the line. Rotation must be authorized + coordinated.
- `DEMO_MODE` must not be enabled on a real-data production environment; it uses public one-click staff identities.
- Real production requires verified customer + staff identities, private Blob, verified email, `AUTH_SECRET`, secure `AUTH_URL`, secure session cookies, `DEMO_MODE=0`, private backups + retention + monitoring.
- No real payment credentials or provider assumptions are included.

## Not a compliance certification

Technical controls in this repository are not legal, clinical, pharmacy, privacy, or regulatory compliance. Healthcare deployments require qualified local review of prescription dispensing rules, retention, consent, accessibility, liability, payment, incident response, and data-protection requirements.

## Dependency scanning

Run `npm audit`, `npm run lint`, TypeScript, tests, and production build; scan secrets + images + logs + lockfile; review `@vercel/blob`, `next-auth`, `drizzle-orm`, `next`, `react`, `react-native`, `expo`, payment provider versions. No vulnerability is dismissed merely because tests pass.
