# Ecclesia migration plan

## Release gates

1. Take an encrypted backup and restore it to a non-production, access-controlled rehearsal database.
2. Record baseline counts for users, members, member-user links, memberships, appointments/leadership assignments, roles/grants, receipts, journal entries/lines, fund balances and reports.
3. Run `prisma migrate deploy`; do not edit a migration that has already reached production.
4. Execute data mappings in idempotent batches with a dry-run report.
5. Compare before/after counts, duplicates, orphans, FK failures, scope grants, receipt histories and financial totals per currency/scope.
6. Run acceptance and regression suites against the migrated clone.
7. Document rollback steps for every data migration; deploy only after finance and security sign-off.

## Planned data mappings

| Change | Mapping / safety rule |
|---|---|
| Legacy leadership → appointments | Establish a one-to-one mapping first; preserve terms/history; do not create members or accounts. Keep legacy records read-only until parity is proved. |
| Legacy role access → scoped grants | Map only documented permission sets and administrative scope; never widen access by default; record expires/revocations. |
| Finance/session hardening | Preserve receipt and journal identifiers; use reversal/adjustment entries rather than edits to approved history. |
| Accounting currency/period improvements | Recalculate from immutable lines; do not rewrite historical balances without an approved reconciliation rule. |

The production rehearsal is still required; scratch-MySQL checks are not a substitute.
