# Findings

This report distinguishes previously confirmed behavior from proposed
remediation. Production was inspected read-only in the earlier audit; it has not
been queried or changed during the unverified implementation work summarized here.
Local migration files are not treated as a production schema baseline.

## F-01 — Booking and contract allocation need shared transaction coordination

- **Process:** Booking creation, contract creation/update, and booking conversion.
- **Affected modules:** Booking and contract server actions/services; booking and
  contract RPCs; room allocation state.
- **Evidence:** Prior read-only inspection verified that production has the booking
  RPC infrastructure and that its allocation operations use room-level locking.
  The previous application-side contract creation path did not provide equivalent
  transaction coordination. UI prechecks alone cannot prevent concurrent writes.
- **Expected:** A room must not receive conflicting active bookings and active
  contracts, including during concurrent requests. Conversion must remain atomic.
- **Actual / root cause:** The contract path lacked a database operation that
  participates in the booking RPC's room-lock protocol. This is a confirmed
  concurrency gap in the previous path, not missing booking infrastructure.
- **Impact / concurrency risk:** Concurrent allocation attempts could both pass
  application validation if they did not serialize on the same room row.
- **Remediation prepared:** The additive proposal introduces contract creation and
  update RPCs that lock room rows, check active contracts/bookings, and gate
  maintenance rooms. Existing booking RPCs and conversion are not classified as
  missing and are not replaced by this change.
- **Status:** Implemented in repository only; requires schema verification and
  concurrency tests against the dedicated test project.

## F-02 — Maintenance blocking is a room lifecycle decision

- **Process:** Maintenance creation, cancellation, completion, and new allocation.
- **Affected modules:** Maintenance actions/service, room status, booking and
  contract allocation.
- **Evidence:** The verified maintenance completion RPC locks the maintenance row
  and completes the request and its expense in one transaction. Repeating
  completion is rejected, preventing duplicate completion expenses. Maintenance
  records do not themselves define whether a room is unsuitable for occupancy.
- **Expected:** Occupancy-blocking work must prevent new allocation, while
  non-blocking work must not do so. Completion or cancellation must not silently
  displace a tenant or restore a room incorrectly.
- **Actual / root cause:** Availability is represented by the room's lifecycle
  status, not inferred from every maintenance record. The approved policy is to
  use `MAINTENANCE` as the explicit allocation block and not automatically change
  room status when a maintenance record is completed or cancelled.
- **Impact / concurrency risk:** A room remains allocatable if an owner fails to
  mark an occupancy-blocking room as `MAINTENANCE`; automatically treating every
  maintenance item as blocking would incorrectly block benign work.
- **Remediation prepared:** Contract allocation rejects rooms whose status is not
  `AVAILABLE`; booking validation already checks room availability. Maintenance
  lifecycle behavior is intentionally unchanged.
- **Status:** Policy documented and allocation gate prepared. The operational
  workflow relies on the owner setting room status; tests are still required.

## F-03 — Termination and invoice reconciliation need one atomic operation

- **Process:** Contract termination/cancellation and monthly invoice generation.
- **Affected modules:** Contract and invoice actions/services, invoice payments,
  invoice status, termination audit, and tenant credit ledger.
- **Evidence:** The prior flow used application-side contract and invoice
  operations rather than a single transaction that reconciles termination,
  invoice adjustments, payments, and credit. Production's existing payment RPC
  is present and must not be treated as missing infrastructure.
- **Expected:** Use the actual termination date; prevent future invoices beyond
  that date; preserve paid history; explicitly reconcile partial payments; keep
  invoice generation idempotent; and retain an auditable history.
- **Actual / root cause:** Contract status and invoice generation/reconciliation
  were not coordinated as a single database transaction.
- **Impact / concurrency risk:** Retries or concurrent payment/generation could
  leave billing inconsistent with the contract lifecycle or duplicate
  adjustments.
- **Remediation prepared:** The proposal adds auditable termination events,
  invoice adjustment records, idempotent generation, final-period proration,
  reconciliation, and tenant credit ledger operations. It also routes contract
  writes and payment updates through RPCs.
- **Status:** Implemented in repository only; SQL and deployed-schema assumptions
  remain unverified. Do not apply to production.

## F-04 — Scheduled termination needs a protected retryable runner

- **Process:** Owner-scheduled future contract termination.
- **Affected modules:** Contract actions, database schedule/event tables, cron
  endpoint, and Vercel schedule configuration.
- **Evidence:** No scheduled termination runner was part of the previously
  inspected implementation. A Vercel Cron schedule and protected endpoint are
  proposed.
- **Expected:** A schedule is auditable, retryable, and leaves a contract active
  until the effective date is executed.
- **Remediation prepared:** An hourly UTC schedule invokes
  `/api/cron/scheduled-terminations`; the endpoint requires
  `Authorization: Bearer <CRON_SECRET>` in production.
- **Status:** Repository configuration only. Deployment, secret configuration,
  and test execution are not verified.
