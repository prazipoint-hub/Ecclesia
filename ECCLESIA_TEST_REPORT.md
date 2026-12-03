# Ecclesia test report — audit baseline

Existing targeted suites cover circuit registration/onboarding, membership import, profile completion, leadership register, scoped access, preview, cash review, deposits, bank reconciliation, receipt numbering, reporting, expenditure controls and organisation/section flows. Evidence is in `tests/` and the implementation progress record.

## 30 November 2026 validation result

- Prisma validation and real client generation: **PASS** — models, enums, Decimal and Prisma error classes are available.
- `npm run build`: **PASS**.
- `npx vitest run --reporter=dot`: **PASS** — 45 files / 1,125 tests.

## LEAD-01 closed

- Focused admin, leadership term and migration tests: **PASS** — 3 files / 119 tests.
- Admin role assignment and legacy-term endpoints create/update canonical appointments and appointment-derived scoped grants only; production source has no legacy assignment/term create or update calls.
- Full suite: **PASS** — 45 files / 1,123 tests.

## Circuit registration/onboarding slice

- Secretary invitations are now persistently tied to the Circuit scope, making resend and onboarding identity lookup reliable while access remains appointment-derived.
- Focused registration/onboarding tests: **PASS** — 2 files / 25 tests.
- TypeScript build and full suite: **PASS** — 45 files / 1,123 tests.

## Membership import slice

- Import summaries explicitly report uploaded, successfully imported, rejected, duplicate-review and requiring-correction totals while retaining compatible counters.
- Focused membership import tests: **PASS** — 1 file / 21 tests. TypeScript build: **PASS**.

## My Account/profile-completion slice

- The self-service profile now returns only the signed-in member's kin/emergency contact, membership organisations, canonical ministry appointments, sacramental history and photo presence; a cross-church account link fails closed.
- Claim/activation, profile completion, reviewed sensitive changes, dependant guardianship, private photo controls and completion reporting are covered by focused tests: **PASS** — 3 files / 52 tests.
- TypeScript build and complete suite: **PASS** — 45 files / 1,125 tests.

## Scoped dashboard and Mini-Conference foundation

- Church, Section and hierarchy dashboard blocks now resolve permissions at the target scope. Legacy own-hierarchy dashboard access remains bounded to the caller's verified hierarchy; external access requires a live scoped grant.
- Mini-Conferences now have additive district ownership and explicit Circuit participation, with scoped-context support. Focused dashboard/report tests: **PASS** — 2 files / 48 tests. TypeScript build and complete suite: **PASS** — 45 files / 1,127 tests.
- Operational Mini-Conference dashboard/programme APIs and read-only currency-separated finance summaries compile and preserve the complete-suite result: **PASS** — 45 files / 1,127 tests.

## Mini-Conference completion and organisation-scope hardening

- Participating-Circuit boundaries, scoped dashboard/programme access, canonical Mini-Conference appointments, committee/organisation reuse and read-only currency-separated summaries are covered by focused tests: **PASS** — 1 file / 4 tests.
- Organisation access now requires an exact Organisation scoped grant; canonical appointments replace normal `OrganizationRoleAssignment` writes. Altered organisation IDs and direct write attempts are denied.
- Focused Mini-Conference/organisation tests: **PASS** — 2 files / 34 tests. TypeScript build: **PASS**. Complete suite: **PASS** — 46 files / 1,132 tests.

## Cashier-session and currency-safe Circuit summary progress

- Cashier submission/reconciliation coverage confirms per-currency expected-versus-actual counts, denomination validation, immutable receipt snapshots, compare-and-set approval, discrepancy explanations, self-review prevention and rollback when receipt totals change.
- Circuit financial summaries now expose `byCurrency` totals without mixing currencies; expenditure currency is persisted additively.
- Focused session/Circuit finance tests: **PASS** — 3 files / 80 tests. TypeScript build: **PASS**. Complete suite: **PASS** — 46 files / 1,133 tests.

## Staged expenditure-request integration

- New Section and Organisation expenditure requests now create immutable ordered workflow runs; legacy threshold-era requests remain readable without fabricated workflow history.
- The Section API exposes additive workflow state/history. Organisation requests retain currency and quotations/attachments and use exact Organisation-scoped staged approvals.
- Connectional Ministry and Board/Admin Committee expenditure requests now use the same persisted staged engine: five and three exact stages respectively, canonical appointment checks at the exact Committee scope, intermediate progression, final rejection, and preserved workflow history are covered by focused tests.
- Latest verification: Prisma validation and TypeScript build pass; full suite passes: 49 files / 1,148 tests.

## Accounting dimensions and Section currency

- Default chart seeding now includes the required 10000–80000 hierarchy headings. Manual journals accept and validate cost centre, Committee, Organisation, Circuit, Section, payment method, transaction reference and currency dimensions without rewriting existing entries.
- Section expenditures now persist their currency and reject a different currency from the Section financial account, preserving currency-safe Section balances. Prisma validation, build and focused suites passed; full suite passes: 49 files / 1,150 tests.
- Section bi-annual audit cycles now retain scoped period, auditor, findings and evidence, and completed audits are immutable. Focused audit-cycle tests pass; full suite passes: 50 files / 1,152 tests.
- Prisma validation and TypeScript build: **PASS**. Focused staged/organisation/Section tests: **PASS** — 3 files / 74 tests. Complete-suite verification: **PASS**.

## Reporting scope compliance

- Ad-hoc reports now resolve an exact target scope server-side, reject ambiguous scope filters, and deny altered cross-scope IDs before report data is read. The direct financial, administrative and audit paths apply the same bounded scope checks.
- Conference, District, Circuit and Mini-Conference hierarchy reports remain currency-separated; Mini-Conference reports are limited to explicitly participating Circuits.
- Focused reporting verification: **PASS** — 4 files / 94 tests. Prisma validation and TypeScript build: **PASS**. Complete suite: **PASS** — 50 files / 1,153 tests.

## Acceptance contract foundation

- Added dedicated A–L acceptance-contract coverage for the approved registration, import, canonical scope, hierarchy, Section-audit and accounting entry points. This is additive to the workflow integration suites; the complete consolidated A–L route-flow gate remains in progress.
- Acceptance-contract test: **PASS** — 1 file / 7 tests. TypeScript build: **PASS**. Complete suite: **PASS** — 51 files / 1,160 tests.

## Target-scope authorization follow-up

- Family reads and writes now resolve the persisted family's Church and optional Section before authorizing. Creation rejects forged Section/head-of-family IDs from another Church; member additions reject cross-Church members.
- Cross-Church hierarchy workspace access now requires an active grant at the requested Church rather than accepting a flat cross-Church JWT claim.
- Prisma validation and TypeScript build: **PASS**. Focused family/hierarchy scope tests: **PASS** — 2 files / 5 tests. Complete suite: **PASS** — 54 files / 1,172 tests.

## Additional target-scope conversions

- Events now authorize at their persisted Organisation, Section or Church scope and filter scoped list results. Small Groups and Documents now resolve active scoped grants at the owning Church rather than relying solely on flat JWT permission strings.
- Focused Event, Small Group and Document scope tests: **PASS** — 3 files / 6 tests. Complete suite: **PASS** — 57 files / 1,178 tests.
- Migration snapshot tooling now captures `Budget`/`BudgetItem` records and currency-specific consumed budget allocations for rehearsal comparisons.

## Leadership catalogue/import slice

- The configurable catalogue covers approved Church and organisation positions without inventing JSS-specific definitions. The exact CSV template supports preview, correction, existing-member-only matching, invalid-position rejection, terms, history and appointment-derived scoped access.
- Focused catalogue/import/register tests: **PASS** — 1 file / 23 tests; the complete regression suite remains **PASS** — 45 files / 1,125 tests.

Not yet accepted for production:

- Masked-production migration rehearsal and before/after data reconciliation.
- Full browser workflows with multiple users and sequential approvals.
- Complete route-level scope authorization inventory.
- Production-volume import and receipt/session concurrency evidence.
- Ledger/report reconciliation per currency and closed-period protections.

## 1 December 2026 — pre-production accounting-control gate

- The shared collection-to-ledger posting path now writes balanced, scoped journal entries for Church, Circuit, Organisation and Section collection sources in the same transaction as the receipt/session write. Receipt print/reprint reads the immutable original record and cannot create a second posting.
- Funds now expose balances only by currency. Restricted funds require an explicit permitted purpose and are fail-closed for incompatible expenditure or journal posting.
- Budgets now carry currency, optional cost-centre allocation and atomically consumed amount. A posted expense reserves its approved allocation with a compare-and-set update inside the journal transaction; over-budget, unapproved-budget and wrong-currency attempts are denied.
- The legacy threshold gate now rejects requests that already have an ordered staged workflow run.
- Protected rehearsal tooling is available as `npm run db:rehearsal:snapshot` and `npm run db:rehearsal:compare -- before.json after.json`; it is read-only and captures counts, identity integrity findings and scope/currency/fund totals.
- Current verification: Prisma schema validation **PASS**; TypeScript build **PASS**; focused accounting/staged/POS and membership-status suites **PASS**; full suite **PASS** — 52 files / 1,167 tests.
- Remaining release evidence: executable end-to-end A–L consolidation and actual before/after rehearsal against a protected masked production-like database. No production-clone execution was available in this workspace.

Legacy leadership migration tests prove term history, section/committee retention, replacement holders, rerun safety, and no member/account creation.
