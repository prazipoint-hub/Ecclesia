# Ecclesia audit changelog

## 1 December 2026 — target-resource authorization follow-up

- Converted Family reads and writes to authorize against the persisted Church and optional Section. Forged cross-Church Section, member and head-of-family IDs now fail before mutation.
- Cross-Church hierarchy workspace loading now requires a live scoped grant at the requested Church rather than a flat JWT claim.
- Prisma validation, TypeScript build and the complete 54-file / 1,172-test suite pass.

## 1 December 2026 — scoped resource follow-up

- Events now resolve their persisted Organisation, Section or Church scope before reads/writes/attendance actions. Scoped event lists filter out resources outside the caller's grant.
- Small Group and Document routes now accept active scoped grants and their services enforce the owning Church scope.
- The protected migration snapshot now includes budgets and per-item currency-specific consumed allocations.

## 1 December 2026 — reporting scope compliance

- Hardened report execution and direct financial/administrative/audit reporting to resolve authorization at the requested scope rather than treating a flat report permission as unrestricted access.
- Added participant-bounded Mini-Conference hierarchy reporting and explicit reporting regressions for altered cross-scope targets; financial totals remain grouped by currency.

## 1 December 2026 — acceptance-contract foundation

- Added a dedicated executable A–L acceptance-contract suite for the specification's required registration, import, scoped hierarchy, Section-audit and accounting invariants. Full route-flow consolidation remains required before production rehearsal.

## 30 November 2026 — audit baseline created

- Added the compliance matrix, gap report, current data-model map, permission matrix, migration plan and test-report baseline required by the implementation audit plan.
- No production schema, business logic or application behaviour was changed by this audit-documentation commit.
- Recorded a release-blocking validation finding: the locally generated Prisma client is the fallback client, causing the TypeScript build and 142 test failures. No attempt was made to change application logic while that environment defect remains unresolved.

## 30 November 2026 — LEAD-01 compatibility migration slice

- Added additive Appointment links to immutable legacy assignments/terms and an idempotent one-way compatibility migration; no legacy rows, members or accounts are deleted or created.
- Sign-in permissions now derive from active scoped role grants, including appointment-derived grants, rather than legacy leadership titles.
- Moved circuit-onboarding secretary and section-leadership creation to canonical scoped appointments.
- Added legacy migration tests for historical terms, replacement holders, section/committee scope, reruns and identity protection.
- Corrected bounded legacy-token hierarchy authorization: a church token can reach only its own verified circuit/district/conference lineage, never a sibling hierarchy.

## 30 November 2026 — LEAD-01 closed

- Converted administrative role assignment/removal and legacy term renewal/end operations to canonical `Appointment` writes and appointment-derived scoped grants.
- Converted compatibility leadership assignment/term reads to canonical appointments while retaining one-way legacy history migration and legacy tables unchanged.
- Added guards proving normal flows do not create or update `LeadershipAssignment` or `LeadershipTerm`; build and the full 45-file / 1,123-test suite pass.

## 30 November 2026 — Circuit registration/onboarding

- Bound the Circuit Secretary invitation to its persisted Circuit scope so reissued invitations and onboarding progress resolve the correct Secretary without broadening permissions.

## 30 November 2026 — Membership import

- Added explicit operator-facing CSV import summary totals for uploaded, successful, duplicate-review and correction-required rows; uncertain matches remain review-only and are never auto-merged.

## 30 November 2026 — My Account/profile completion

- Completed the self-service profile view with existing kin/emergency contact, organisation membership, canonical appointment, sacramental-history and photo-presence data, all bound to the caller's member and church.
- Added a cross-church member-link fail-closed guard and coverage; focused profile tests, TypeScript build and the full 45-file / 1,125-test suite pass.

## 30 November 2026 — Leadership catalogue/import verification

- Verified the approved configurable Church/organisation catalogue and the canonical leadership CSV workflow: existing-member-only matching, staged correction, term history, multiple holders, and approval-gated scoped grants.

## 30 November 2026 — Scoped dashboards and Mini-Conference foundation

- Replaced dashboard block JWT-only checks with target-scope authorization while retaining bounded own-hierarchy compatibility and read-only preview behavior.
- Added additive Mini-Conference district ownership, explicit Circuit participation and scope-context support; no existing hierarchy data is changed or removed.
- Added scoped Mini-Conference operational dashboard and programme APIs, reusing canonical appointments and existing participant Circuit committees/organisations; summaries remain read-only and currency-separated.

## 30 November 2026 — Mini-Conference completion and organisation scope

- Added focused Mini-Conference operational acceptance coverage for scoped dashboards, participant Circuits, canonical leadership, programmes, organisation participation and read-only financial summaries.
- Converted organisation leadership writes to canonical `Appointment` records and appointment-derived scoped grants; legacy organisation role records remain read-compatible only.
- Made organisation reads/writes resolve against the exact Organisation scope, added MGSS/JSS configuration support, and added currency to Circuit expenditures through an additive migration for safe summary aggregation.

## 30 November 2026 — Cashier workflow and currency safety

- Preserved the atomic cashier submit/review workflow and added currency-separated Circuit financial summary totals, so reporting cannot silently aggregate unlike currencies.

## 30 November 2026 — Staged expenditure-request integration

- Added additive Organisation expenditure persistence and scoped request APIs; requests preserve currency and attachments and never share Organisation funds with Circuit finance.
- New Section and Organisation requests automatically create exact ordered approval runs. Decisions validate the caller's active canonical appointment at the request scope; intermediate approvals keep the request pending, final approval/rejection synchronizes request status, and legacy threshold-era records remain readable unchanged.
- Added the shared Committee expenditure request surface for Connectional Ministries and Board/Admin Committees. It selects the mandated five- or three-stage workflow from the registered committee, preserves currency and attachments, and prevents cross-committee decisions through exact scoped grants and canonical appointments.

## 1 December 2026 — Accounting dimensions and Section currency

- Added additive cost-centre and journal dimensions plus the required 10000–80000 account-class headings. Historical journals remain unchanged; new manual journals validate the supplied scope and retain currency, payment method and transaction reference.
- Added additive Section expenditure currency persistence and blocked mixed-currency posting into a single Section account.
- Added additive Section audit-cycle persistence for the two annual half-year periods, with scoped auditor/reviewer history, evidence/findings and immutable completion records.

## 1 December 2026 — pre-production financial-control hardening

- Added the additive `0040_budget_enforcement` migration: budgets are currency-specific and budget items can carry a cost-centre allocation plus an atomically maintained consumed amount.
- Enforced approved-budget reservation at journal posting time, including hard over-budget and wrong-currency denial without a race between concurrent postings. Existing installations without any approved budget retain their existing behaviour.
- Completed currency-separated fund balance output and fail-closed restricted-fund purpose enforcement for expenditure/journal posting.
- Extended the shared atomic collection-to-ledger path across Church, Circuit, Organisation and Section receipts, and added read-only receipt reprint routes.
- Added read-only protected migration snapshot and comparison tools; no live-production migration or historical-data rewrite was performed.
- Converted membership-status request, approval and history operations to resolve authorization at the actual target Church, preserving only the explicitly named cross-Church administration permissions.
