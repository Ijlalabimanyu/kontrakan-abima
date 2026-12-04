# Rumaio Phase 1: Transaction Integrity

## Status

**Implementation is prepared but not verified or complete.** The additive migration
and application changes are repository-only. They have not been applied to any
Supabase project. Production remains read-only and unchanged.

The local migration history is not treated as proof of the production schema.
Before applying the proposal anywhere, verify its prerequisites and RPC signatures
against the dedicated Supabase Test Project. Database integration and concurrency
tests are intentionally blocked until the user configures local test credentials.

## Scope

This phase addresses room allocation conflicts between bookings and contracts,
manual room blocking for occupancy-related maintenance, contract termination and
invoice reconciliation, non-cash tenant credit, and scheduled terminations.

## Documents

- [findings.md](./findings.md) — confirmed findings and remaining risks.
- [business-rules.md](./business-rules.md) — approved rules and assumptions.
- [implementation-log.md](./implementation-log.md) — repository changes and limits.
- [test-report.md](./test-report.md) — validation performed and tests still blocked.
- [remaining-risks.md](./remaining-risks.md) — release gates and owner follow-up.

## Release gates

1. Review the migration against the dedicated test project's actual schema.
2. Apply it only to that test project after confirming project identity.
3. Run the required integration, concurrency, and user-facing tests with synthetic
   data.
4. Resolve migration or test findings before considering production deployment.
5. Configure `CRON_SECRET` and the Vercel Cron deployment separately; deployment is
   not implied by the presence of `vercel.json`.
