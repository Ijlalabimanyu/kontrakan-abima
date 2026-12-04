# Remaining Risks and Release Gates

## Must be resolved before release

1. **Schema drift:** The proposed migration assumes deployed tables, columns,
   composite unique constraints, invoice statuses, payment columns, timezone
   settings, and RPC signatures. Verify each prerequisite against the dedicated
   Supabase Test Project. Production and local migrations may differ.
2. **No database validation:** No migration has been applied to a test project;
   SQL syntax, privileges, locking behavior, constraints, and rollback behavior
   are unverified.
3. **No automated scenario coverage:** Focused Vitest, Supabase integration and
   concurrency tests, and Playwright flows have not yet been added or run.
4. **No compiler/build validation:** The typecheck command was denied. The
   Problems-panel result is not compiler verification.
5. **Maintenance operating procedure:** Allocation relies on owners setting room
   status to `MAINTENANCE` when an active maintenance item makes occupancy
   unsuitable. The code intentionally does not infer blocking status from all
   maintenance records or automatically restore room status.
6. **Scheduler deployment:** `vercel.json` is only a repository declaration.
   Confirm Vercel Cron is enabled and `CRON_SECRET` is configured in the
   deployment environment before relying on scheduled termination.
7. **Financial reconciliation review:** Verify invoice/payment/credit ledger
   totals for fully-paid, partially-paid, credit-settled, and overpaid future
   invoices using synthetic test-project data before production rollout.

## Safety boundaries

- Never apply this migration to production as part of this phase.
- Never use production credentials or data for test runs.
- Use only synthetic records in the dedicated test project.
- Do not print or request secrets; load them only from the user's local
  `.env.test.local`.
- If the test project cannot be positively distinguished from production, stop
  before any database connection or write.

## Owner decisions

The business-policy decisions listed in `business-rules.md` were approved.
Remaining blockers are verification and deployment decisions, not a basis for
inventing additional booking expiration, maintenance, proration, or refund rules.
