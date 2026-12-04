# Workstreams 3.2–3.6: Financial Integrity and Runtime Retirement

## Status and safety

Migration 015 and its application changes are repository-only proposals. They
have not been applied to any database. No Production database or credentials
were used during this work.

Migration 013 is the known database baseline. Migration 014 remains a separate
proposal and must be reviewed and approved before deployment; this document
does not assert that it is present in Production. Do not infer the deployed
schema from the local migration files.

## Migration 015 behavior

[`015_financial_integrity_and_schedule_retirement.sql`](../../../supabase/migrations/015_financial_integrity_and_schedule_retirement.sql)
is additive and:

- Adds an owner-scoped payment idempotency key and unique index.
- Adds typed refund metadata to the append-only tenant credit ledger, while
  retaining legacy refund rows with null metadata.
- Records cash refunds as linked expense rows in the same transaction. The
  database trigger rejects mismatched, direct, updated, or deleted linked
  refund expenses. Non-cash credit adjustments do not create cash expenses.
- Serializes refund and reversal attempts by tenant and returns the original
  entry for an identical idempotent retry; conflicting reuse of a key fails.
- Replaces invoice generation with inclusive calendar-day proration over the
  actual billing-month length. It uses recorded termination dates and will
  skip inconsistent completed contracts whose end date is missing or future,
  rather than inventing an actual termination date.
- Replaces invoice payment recording with tenant-then-invoice locking,
  idempotent retries, and status calculation based on the obligation, cash
  payments, and applied credit.
- Revokes execution of the retired scheduled-termination RPC entry points.
  It does not install extensions, create cron jobs, or delete historical
  scheduling data.

The migration expects the relevant tables, composite keys, helper functions,
and RPC behavior from the approved deployed baseline. Verify exact signatures,
constraints, owners, grants, and definitions against the database before any
deployment. The migration has not been run against an isolated database, so
SQL syntax and execution behavior remain unverified.

## Application behavior

- Cash refund and non-cash credit adjustment are distinct user choices.
  Cash refunds require a date and payment method, and create an expense
  transaction; the reference number is optional.
- Financial and report views aggregate invoice/booking income and operational,
  booking-refund, and credit-refund outflows without counting converted
  booking payments twice.
- Owner-local dates are used for payment defaults and invoice, contract,
  booking, and maintenance date-only defaults.
- Scheduled-termination UI, route, cron configuration, and its sole-use
  service-role helper are retired. Database history is retained.

Payment idempotency keys are retained in the active form state for retries,
not across a browser reload. The database still serializes and bounds
settlement, but after a reload the client may not recover the original
idempotency response automatically.

## Deployment sequence

1. **Do not deploy from local files directly to Production.** Confirm the
   Production 013 schema and RPC definitions using the database owner's
   authorized read-only process. Verify whether 014 has been approved and
   applied; do not replay 013 or assume 014 is present.
2. Deploy and validate the approved migration sequence in an isolated,
   non-Production environment matching the verified baseline. Run the
   database test plan below, including concurrent sessions.
3. Prepare a coordinated application/database release. Migration 015 revokes
   the old payment/refund RPC signatures while the new application calls new
   signatures and columns. Deploying only the database first breaks old
   application transactions; deploying only the app first calls unavailable
   database interfaces. Use an approved maintenance window with financial
   mutations paused, or design and separately review a compatibility release
   before attempting a rolling deployment.
4. Apply only the reviewed, ordered migrations through the normal deployment
   process, then deploy the matching application build in the same release
   window. Do not run Migration 013 again. Do not run Migration 014 or 015
   until separately approved.
5. Verify the new RPC signatures and grants, one test-owner payment/refund
   flow, ledger/expense linkage, invoice status, and financial reports. Confirm
   that no scheduled-termination job remains in the deployed environment.
   Do not add `pg_cron`, `pg_net`, or an external scheduler for the retired
   workflow.
6. Document a rollback/forward-recovery plan before deployment. This migration
   replaces functions, adds constraints/indexes, and revokes old RPC grants;
   reverting application code alone is not a safe database rollback.

## Isolated database test plan

Use synthetic owners, tenants, contracts, invoices, and ledger entries only.
Never use Production credentials or data.

| Scenario | Expected result / invariant |
|---|---|
| Contract starts mid-month | Invoice equals monthly price × inclusive billable days ÷ actual calendar days, rounded to whole IDR. |
| Contract ends or terminates mid-month | End date is inclusive; no invoice covers dates after the actual termination date. |
| February in leap and non-leap years | Denominator is the actual number of calendar days in that month. |
| Repeated invoice generation | One invoice per contract and billing period; prior paid history is unchanged. |
| Completed contract missing an end date or with a future end date | Generation skips it; no assumed termination date or future invoice is created. |
| Same payment idempotency key and identical payload | Original payment is returned; no duplicate cash payment is inserted. |
| Same payment key with a different payload | Request fails; existing payment remains unchanged. |
| Concurrent payment attempts against one invoice | Invoice lock serializes attempts; total cash plus effective credit never exceeds the obligation. |
| Cash refund with complete metadata | One REFUND ledger entry and one matching immutable expense row commit atomically; available credit decreases once. |
| Non-cash credit adjustment | One ledger entry is recorded; no cash expense is created. |
| Refund retry and conflicting retry | Identical key/payload returns the original entry; conflicting payload fails without a second expense. |
| Concurrent refunds against the same tenant balance | Tenant lock prevents aggregate refunds from exceeding available credit. |
| Partial credit reversal and retry | Reversals remain append-only, total reversal does not exceed the APPLY entry, and identical retries return the original reversal. |
| Cash-first termination reconciliation | Cash payments and allocations remain historical; excess credit is reversed through ledger entries and excess cash becomes tenant credit, without deleting paid invoices. |
| Repeated scheduled-termination invocation | Authenticated/service roles cannot execute retired RPC entry points; no extension or new job is installed. |
| Owner timezone boundaries | Date-only defaults and generated dates match the configured owner-local calendar date. |

Database transaction, concurrency, migration, and RLS tests remain
**unverified** until this plan is run against an isolated database. Do not
interpret TypeScript or browser checks as proof of database behavior.

## Remaining risks and decisions

- No isolated database was available, so migration execution, SQL parsing by
  PostgreSQL, grants/RLS behavior, lock ordering under concurrency, and
  transaction rollback remain unverified.
- The repository has no Vitest or unit-test setup; its existing Playwright
  coverage is limited to login. No financial database test was run.
- A Production deployment must decide how to coordinate the RPC signature
  transition without exposing old and new application versions to incompatible
  database interfaces.
- Payment retry keys are not persisted across browser reloads; consider a
  durable client-side retry token only if the product requires recovery of the
  original response after reload.
- Booking expiry is a timestamp and remains represented in the browser's
  local timezone. The date-only defaults were corrected, but a full timezone
  aware date-time picker is a separate change.
