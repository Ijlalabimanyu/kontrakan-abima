# Business Rules and Decisions

These are the approved rules recorded for Phase 1. They are not inferred from
local migration history.

## Booking and contract allocation

- A room must not have a conflicting active booking and active contract.
- Contract creation and update must serialize with booking operations using the
  same room-row lock protocol as the deployed booking RPCs.
- UI validation is advisory; the database operation is authoritative.
- Booking conversion remains atomic and must not leave partial records.
- Expired pending bookings are not treated as active when their expiry timestamp
  has passed. Existing booking expiration behavior is not otherwise changed.
- A room in `MAINTENANCE` is not eligible for new allocation.

## Maintenance and room availability

- Maintenance records do not automatically change room status.
- The owner marks a room `MAINTENANCE` when work makes it unsuitable for
  occupancy. Maintenance that does not make the room unsuitable does not block
  allocation.
- Completing or cancelling a maintenance record must not automatically restore
  room availability.
- Existing tenants are not automatically displaced by maintenance status changes.
- Maintenance completion and its expense remain one atomic operation; duplicate
  completion is rejected.

## Termination and invoicing

- Actual termination uses the owner's local calendar date and preserves the
  contract's planned end date for history.
- A scheduled termination is separate from actual termination. The contract
  remains active until the scheduled operation executes.
- The final partial month uses monthly rent divided by the calendar days in that
  month, multiplied by inclusive billable days, rounded to whole IDR.
- Future unpaid invoices beyond termination are cancelled with an audit record.
- Paid invoice/payment history is preserved.
- Partial payments are reconciled explicitly: amounts retained beyond the revised
  obligation become tenant credit rather than being silently discarded.
- Invoice generation and reconciliation must be idempotent.
- Contract cancellation is separate from termination and is only allowed before
  the contract starts.

## Tenant credit

- Cash received in excess of the revised obligation is retained first as
  non-cash tenant credit.
- Credit is tenant-scoped and may be applied manually to that tenant's invoices,
  including invoices under another contract.
- Credit does not expire and is excluded from cash income.
- Refunds require an explicit ledger entry; no cash refund or external payout is
  initiated implicitly.

## Decisions not yet verified operationally

- No prorating/refund policy beyond the rules above is assumed.
- The test project's actual schema baseline, required privileges, function
  signatures, and migration state must be verified before applying the proposal.
- The owner must configure deployment secrets and the Vercel Cron integration
  separately.
