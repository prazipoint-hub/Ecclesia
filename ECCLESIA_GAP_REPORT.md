# Ecclesia gap report

## Audit scope and method

This report maps the live-system correction plan to the current repository as of 30 November 2026. It uses the schema, routes, services, migrations, UI, tests, `docs/ecclesia-gap-assessment.md`, and `docs/ecclesia-implementation-progress.md`. It does not claim a production-data audit or a production deployment rehearsal.

## Critical gaps

| ID | Requirement | Current implementation | Gap / risk | Proposed correction | Tests |
|---|---|---|---|---|---|
| ACCESS-01 | Scope controls apply everywhere | Scoped grants are enforced in hierarchy and newer scoped-finance paths. | Legacy modules can still rely on a JWT's flat church permissions. This can permit a valid role outside its assigned administrative context. | Inventory every protected route; route all authorization through `access/service/scope.ts`; remove only after compatibility testing. | Negative API tests for cross-org, cross-section, cross-circuit, cross-district and cross-conference IDs. |
| LEAD-01 | One appointment model | `Appointment`/`PositionDefinition` coexist with legacy `LeadershipAssignment`/`LeadershipTerm`. | Parallel sources of truth can drift and produce incorrect dashboard access/history. | Produce a mapping, backfill only after record-count comparison, make reads deterministic, then retire legacy writes. | Migration rehearsal, history parity, appointment-derived-grant tests. |
| FIN-01 | Atomic and session-controlled POS | Main church receipt path is hardened; cash review and deposit workflows exist. | Some scoped/online receipt paths do not attach to cashier sessions; cash payout/refund model is incomplete. | Centralise receipt posting behind a transaction/session service; block cash receipt posting without an eligible session. | Concurrent posting, session close/review, refund/reversal, and immutability tests. |
| ACC-01 | Currency-safe accounting and close | Journals, accounts, funds, budgets, reconciliation and reports exist. | Fund balances can aggregate currencies; reconciliation does not lock a period. | Carry currency through balance calculations and enforce period state before posting/reconciliation completion. | Per-currency balance/reconciliation and closed-period negative tests. |
| MIG-01 | Production-safe evolution | Migrations are additive and scratch MySQL checks are recorded. | No masked production rehearsal or before/after identity, role and financial reconciliation evidence. | Make a reversible rehearsal runbook and execute it on a production clone before deployment. | Count, orphan, duplicate, FK, role, receipt and ledger-total comparisons. |

## High-priority gaps

| ID | Requirement | Current implementation | Gap / risk | Proposed correction | Tests |
|---|---|---|---|---|---|
| DASH-01 | Major-role dashboards | Role pages, View-As token, onboarding/import/access/finance pages exist. | Not all listed role dashboards have end-to-end acceptance evidence; Mini-Conference is absent. | Define dashboard capability manifests from position + scoped permission; test each listed major role. | UI/API matrix for visibility, create, approve, reconcile and preview-read-only. |
| ORG-01 | Organisation isolation | Member/organisation relationships and scoped finance modules exist. | End-to-end evidence for all configured organisations is incomplete. | Build a shared scoped-finance contract and test UMYF, RRW, MUMC, MGSS and JSS with isolated data. | Cross-organisation read/write/receipt/report denial tests. |
| EXP-01 | Exact sequential approvals | Configurable approval controls exist. | The plan's distinct Connectional, board, organisation and section chains need an explicit, versioned policy mapping. | Store workflow templates by scope/committee, enforce sequence and segregation in service layer. | Each specified chain, skip/reject, self-approval and threshold cases. |
| REP-01 | Reconciled scope reporting | Consolidated and drill-down reports exist. | No full ledger-to-report reconciliation evidence and some scope/attendance views remain incomplete. | Specify report sources and reconciliation invariants; retain existing report contracts. | Golden data-set totals and export/API authorization tests. |
| PRIV-01 | Complete member portal | Completion rules, kin, reviews, guardians and photos are implemented. | Spouse/dependant UX and production privacy review remain incomplete. | Confirm the approved data model and permission policy before extending personal fields. | Own-profile, delegated access, reviewer separation and photo-download authorization tests. |

## Medium-priority gaps

- Mini-Conference governance is `MISSING` pending approved definitions; do not infer it from Conference/District behaviour.
- Membership and leadership imports are `PARTIAL`: staged and safe, but production-volume/browser workflow evidence and any approved update-existing policy are missing.
- Bank reconciliation is `PARTIAL`: manual one-to-one matching only; no bank feed, split/merge or bank-fee journal workflow.
- Audit records are `PARTIAL`: ensure events are attached to the operational scope as well as the actor's Church where cross-scope actions are authorised.
- Section audit is `PARTIAL`: reporting evidence exists, but the bi-annual operational workflow needs acceptance tests.

## Next safe implementation slice

1. Complete the route-by-route authorization inventory and close `ACCESS-01` before adding UI or finance capabilities.
2. Define and test a single migration from legacy leadership assignments to appointments.
3. Make all receipt paths transactionally session-aware and add currency-safe financial invariants.
4. Rehearse the resulting migrations on a masked production clone before release.
