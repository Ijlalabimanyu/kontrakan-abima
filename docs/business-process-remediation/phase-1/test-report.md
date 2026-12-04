# Test Report

## Validation performed

- VS Code Problems diagnostics were queried after the TypeScript service edit:
  no errors were reported. This is not a substitute for a TypeScript compiler
  run.
- A `pnpm exec tsc --noEmit` command was denied by the user and was not run or
  retried.
- No unit tests, integration tests, concurrency tests, Playwright tests, lint,
  build, SQL parser, or database checks were run.
- No Supabase credentials were supplied or read. No database tests or migration
  operations were attempted.

## Required tests — not yet run

| Scenario | Test level | Status |
| --- | --- | --- |
| Booking creation while contract is active | Supabase integration | Blocked: test project credentials/schema not available |
| Contract creation while active booking exists | Supabase integration | Blocked: test project credentials/schema not available |
| Concurrent booking and contract creation | Supabase concurrency | Blocked: test project credentials/schema not available |
| Booking conversion and rollback | Supabase integration | Blocked: test project credentials/schema not available |
| Maintenance-blocked and non-blocking allocation | Integration / Playwright | Not implemented or run |
| Maintenance completion and duplicate completion | Supabase integration | Not run |
| Early termination and final-period proration | Supabase integration / Vitest | Not implemented or run |
| Invoice generation after termination | Supabase integration | Not implemented or run |
| Partial payment and credit reconciliation | Supabase integration | Not implemented or run |
| Repeated invoice generation / termination retry | Supabase integration | Not implemented or run |

## Gate

Phase 1 is not complete. Add and execute the focused test suite against isolated
synthetic data in the dedicated test project before considering the migration safe.
Do not run database tests until the test project's local configuration is present
and its identity is confirmed to differ from production.
