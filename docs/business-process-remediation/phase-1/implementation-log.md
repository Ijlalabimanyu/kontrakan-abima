# Implementation Log

## Repository changes prepared

- Added `supabase/migrations/013_transaction_integrity.sql` for contract allocation
  RPCs, termination/schedule audit, invoice adjustment and generation logic,
  payment reconciliation, and tenant credit.
- Routed contract creation/update, termination, scheduling, invoice generation,
  payment, and credit operations through database RPCs.
- Added a server-only service-role client and protected scheduled-termination API
  route.
- Added an hourly UTC Vercel Cron declaration in `vercel.json`.
- Added credit ledger display, invoice credit application, and separate
  non-cash reporting for finance, reports, and dashboard surfaces.
- Left maintenance RPC and lifecycle behavior unchanged; room availability is
  controlled explicitly through room status.

## Database and production

- No migration was applied.
- No production database was modified or queried during this implementation.
- No migration history was rewritten.
- Local migration files have not been assumed to match production.
- The proposed migration has not yet been validated against the dedicated test
  project's live schema.

## Follow-up correction during review

- The scheduled runner now rejects calls when `auth.role()` is null as well as
  when it is not `service_role`.
- Termination retries recheck the idempotency event after locking the contract.
- Allocation checks ignore pending bookings whose expiry has passed while still
  treating confirmed bookings as active.
- Termination reconciliation preserves already-paid invoice status; unpaid and
  partially-paid invoices whose revised obligation is zero are cancelled, while
  retained cash is represented in the credit ledger.

## Existing user work

The pre-existing worktree was inspected before further edits. Existing modified
files were preserved and integrated; no reset, checkout, or commit was performed.
