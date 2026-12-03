# Ecclesia Existing System Enhancement Guide

Version: 1.0  
Prepared: 9 November 2026  
Audience: Coding agent working inside the existing Ecclesia repositories  
Source: ECCLESIA UMC MANAGEMENT SYSTEM.docx supplied by the project owner

## 1. Mission and how to use this guide

Ecclesia already exists and is described by the source specification as a live production system. Your task is to inspect its existing code, identify which requirements are missing or incomplete, and implement the necessary improvements in the existing application. Deliver working workflows across the frontend, backend, database and integrations.

Read this entire guide before changing code. Then inspect the repositories, map the requirements to the implementation, and continue into implementation. An audit report alone does not complete this assignment. Do not stop after producing a plan, adding interfaces, creating empty dashboards, or writing TODO comments.

This guide is self-contained. It carries forward the supplied document's requirements and adds implementation rules, recommended defaults and acceptance criteria. It is not evidence that the repository has been inspected. Establish the actual state from code, migrations, configuration and runnable behaviour.

### 1.1 Requirement interpretation

| Label | Meaning | Agent action |
| --- | --- | --- |
| Source requirement | Behaviour explicitly requested in the supplied document | Implement missing behaviour and preserve equivalent working behaviour |
| Implementation rule | Technical detail needed to deliver the requested behaviour safely | Follow it while adapting to the existing architecture |
| Recommended default | Proposed resolution where the document leaves a choice open | Reuse an established equivalent; otherwise adopt a reversible default and record it |
| Business decision | A church governance or accounting policy that cannot be safely inferred | Inspect existing configuration and documentation first; ask only if the unresolved choice blocks dependent work |

Use normal engineering judgment for naming, component structure and compatible implementation details. Continue independent work while a specific business decision remains unresolved. Do not invent church policy or label a placeholder as a completed feature.

### 1.2 Non-negotiable boundaries

1. Improve the existing system. Reuse its working modules, entities, authentication, API conventions and design system.
2. Preserve production records, historical reports, working integrations and existing user access that remains valid under the intended rules.
3. Preserve the current stack, primary-key strategy and framework versions unless a demonstrated blocker requires a focused change.
4. Use the project's migration mechanism. Do not reset databases, regenerate the schema destructively, or rely on automatic schema recreation.
5. Develop and test in local or staging environments. Test fixtures and role accounts must never be inserted into production.
6. Implement backend authorisation as well as frontend navigation. Hiding a button is insufficient.
7. Keep money, permissions, membership identity and historical appointments consistent across modules.
8. Do not silently remove existing features, replace real data with mock data, or use hardcoded dashboard totals.
9. Do not automatically deploy to production or execute production data migrations under this coding task. Prepare and verify the release so the owner can review it.
10. Do not log secrets or expose private member data in development reports, screenshots or test outputs.

## 2. Initial repository inspection and gap assessment

### 2.1 Inspect before editing

Read applicable repository instructions and inspect:

- Application entry points, package/build manifests, frontend routes and backend endpoints.
- Authentication, session/token validation, account activation, user creation and password recovery.
- Current roles, permissions, administrative scopes and dashboard routing.
- Conference, District, Circuit, congregation/preaching-point, section and organisation models.
- Membership, family relationships, leadership positions and appointment history.
- CSV import/export infrastructure and existing duplicate handling.
- POS, receipts, cashier sessions, reconciliation, expenditure, accounts, journals, funds and budgets.
- Reports, scheduled jobs, notifications, uploads, printing and external integrations.
- Database migrations, constraints, indexes, existing data compatibility and deployment configuration.
- Relevant automated tests, existing failures and how the application is run locally.

Do not assume an entity is absent because its name differs from this guide. Trace an existing workflow from UI through API and persistence before deciding to replace or extend it.

### 2.2 Required working documents in the repository

Follow existing documentation conventions. Suggested paths:

| File | Required content |
| --- | --- |
| `docs/ecclesia-gap-assessment.md` | Requirement ID, current behaviour, evidence paths, status, gap, proposed change, priority and dependencies |
| `docs/ecclesia-implementation-progress.md` | Phase checklist, completed changes, test evidence and remaining work |
| `docs/ecclesia-decisions.md` | Existing policy evidence, adopted defaults and unresolved business decisions |
| `docs/ecclesia-release-notes.md` | Configuration changes, migration order, release checks, rollback/recovery and operational instructions |

Use the statuses `working`, `partial`, `missing`, `broken`, `blocked` and `verified complete`. Mark a requirement verified complete only after checking its real behaviour. For every proposed change, reference the actual affected files or modules.

Run the existing relevant checks before changes and record pre-existing failures. Do not erase unrelated changes in the working tree.

## 3. System invariants

These rules apply throughout the application:

- One person is represented by one canonical member record, reused for their organisations and leadership appointments. Investigate existing duplicates rather than automatically merging them.
- A member record and a login account are distinct. A child or member without digital access can exist without an activated login.
- An account can have multiple scoped role assignments and appointments without requiring multiple accounts.
- A leadership position is not a permission set. A configured mapping connects an active appointment to the permissions appropriate to its scope.
- A District belongs to its recorded Conference; a Circuit belongs to its recorded District. The server validates the full relationship.
- A requested scope is never trusted merely because the client sends its identifier.
- Ordinary organisational or committee membership does not automatically grant access to everyone else's private information or finances.
- Historical appointments, approved financial records and issued receipt identities remain traceable.
- A successful financial operation persists its business record and required ledger effects atomically, or uses an existing equally reliable transactional integration with reconciliation and retry guarantees.
- Retrying an import, payment submission or financial approval must not create duplicate members, receipts, postings or handovers.
- Financial summaries reconcile to their underlying records with the same scope, currency, period and posting rules.

## 4. Administrative hierarchy and Circuit onboarding

Requirement group: `ORG`

### 4.1 Hierarchy and modelling

Support Conference → District → Circuit and their authorised reporting relationships. Preserve any existing congregation, society, local church or preaching-point level. Do not collapse these entities into a Circuit or geographical section without evidence that they mean the same thing.

Mini-Conference must have its own configured leadership, participating units, committees, programmes, organisational participation, financial summaries and reporting relationships. The source does not establish it as a mandatory level between Conference and District. Do not insert it there by assumption.

Geographical sections, committees and organisations must remain distinguishable. They may share infrastructure, but their responsibilities and access rules must remain explicit.

### 4.2 Circuit registration

Collect and validate:

| Field | Behaviour |
| --- | --- |
| Circuit name | Official name; validate reasonable length and required content |
| Parent Conference | Select an existing authorised Conference |
| Parent District | Select an existing District belonging to that Conference |
| Location | Capture the physical location using existing supported fields |
| Church Secretary | Select an existing person/account or use the supported secure invitation process |
| Circuit identification number | Stable, unique identifier protected by a database constraint |
| Registration date and status | Persist explicit values and permitted status transitions |
| Audit metadata | Record creator, creation time and last update |

Filter District choices by Conference, and validate the relationship again on the server. Prevent inactive or unauthorised parent selection according to existing policy. Avoid duplicate registration on submission retries.

### 4.3 Secretary assignment and bootstrap

Assign the Secretary a role scoped to the new Circuit, an onboarding dashboard, membership import access and leadership setup access. Circuit administration does not imply financial approval privileges.

Resolve the bootstrap dependency: the Secretary must be able to administer initial setup before the full membership register exists. Reuse an existing member when available; otherwise establish the Secretary through the existing registration/invitation flow and link the eventual membership record without duplication.

Use an expiring, single-use activation or invitation mechanism already supported by the application. Never distribute a shared password or auto-link a member to an account solely because a name matches.

### 4.4 Onboarding dashboard

Recommended checklist:

1. Confirm Circuit details and hierarchy.
2. Establish authorised sections, organisations and relevant lookup values.
3. Import and verify membership.
4. Import and verify leadership appointments.
5. Review scoped access and required finance configuration.
6. Complete onboarding when the configured mandatory steps pass.

Persist progress and let the Secretary resume after logout. Show validation failures and remaining tasks. Do not invent counts or automatically mark steps complete after merely visiting a page.

## 5. Membership register and CSV import

Requirement group: `MEM`

### 5.1 Required template

Provide a downloadable, versioned CSV template with these base columns:

```csv
name,surname,phone,sex,marital_status,baptism_status,confirmation_status,section,organization
```

Retain compatibility with this source template. Optional extensions such as `member_number` must not silently invalidate it.

Clearly document allowed values, mandatory versus optional cells, date formats where relevant, and the encoding for multiple organisations. Required headings do not imply that every personal field must contain a value for every member. Apply age-appropriate and existing church rules; do not fabricate marital or sacramental information.

### 5.2 Workflow

Implement download → upload → validate → preview → resolve errors/matches → confirm → process → summary.

- Preview must not create live members, accounts, appointments or financial records. It may create private staging/import-job records.
- Show row numbers, original values and actionable errors.
- Validate required headings, recognised enum values, phone format and referenced sections/organisations.
- Use authorised existing lookup records. Do not create arbitrary sections or organisations from misspellings in a CSV.
- Handle quoted fields, Unicode names, UTF-8 BOMs, blank lines and spreadsheet-style phone formatting.
- Preserve phone numbers as strings. Reuse configured country normalisation; retain sufficient information to review uncertain values.
- Distinguish duplicates within the file from possible matches against existing members.
- Permit correction or a downloadable error report without exposing other Circuits' records.

### 5.3 Identity and duplicate handling

Use the existing stable member identifier where present. Recommend exposing a readable member number in registers and exports to support future imports.

Phone and name matching provide candidates, not proof of identity. Shared numbers, missing numbers and changed numbers must be supported. Do not enforce global phone uniqueness unless the existing data model and verified policy actually require it.

Default to create-only import with explicit review of possible duplicates. If updates are supported, expose a separate, clearly labelled mode, identify target records reliably and preview changed fields. Never overwrite existing profiles just because names resemble each other.

Membership import creates member records. Account invitations or activation are a separate explicit step, using existing capabilities and consent/contact rules.

### 5.4 Processing and retry behaviour

Choose the simplest reliable mechanism compatible with the existing stack. For large registers, process bounded batches or background jobs with progress and restart-safe checkpoints. Add a new queue only if existing infrastructure cannot meet the need.

Persist an import job, ownership/scope, template version, processing status and row outcomes. Confirmation must reference the validated content; if the file or relevant data changes, revalidate. Prevent duplicate commits from repeated confirmation, concurrent jobs or retries.

Document whether a confirmed import is atomic or permits explicit partial success. If partial success is used, failed rows must remain recoverable, and retries must skip already committed rows. Never report an incomplete job as successful.

Summary counts must reconcile: processed source rows equal imported + updated where supported + skipped duplicates + rejected/unresolved rows. Distinguish warnings from rejected rows.

Apply upload size and row limits appropriate to the deployment, restrict access to import files and protect exported CSV cells from spreadsheet formula execution.

### 5.5 Ongoing membership management

Support authorised search, filters, pagination, profile inspection and correction. Link members to their Circuit, geographical section, organisations and membership status.

Recommended additions where absent: membership status history, transfers between sections/Circuits, deceased/inactive status, and an authorised duplicate-resolution workflow. Preserve historical attendance, leadership and financial attribution during changes. A Circuit transfer must not transfer private-data or finance permissions automatically.

## 6. My Account and profile completion

Requirement group: `PROFILE`

Provide secure member activation/claiming and a dedicated personal portal. Reuse the existing authentication system; strengthen gaps rather than introducing parallel credentials.

### 6.1 Profile information

| Area | Information |
| --- | --- |
| Personal | Full names, date of birth, sex/gender fields consistent with existing policy, marital details, photograph |
| Contact | Phone, other supported contact channels and residential address |
| Family | Spouse, dependants, family relationships where applicable |
| Emergency | Next of kin, relationship, phone and emergency contact information |
| Church | Section, membership details, baptism, confirmation, organisations and ministry participation |
| Configurable | Additional church-approved fields with clear validation and visibility |

Do not require every optional field for profile completion. Define a configurable completion rule and show the actual missing required fields. A progress percentage must derive from that rule.

### 6.2 Change authority

Members may update permitted personal details. Sensitive church-status changes, organisation transfers or sacramental record corrections should use a review workflow where policy requires it. Show submitted, approved and rejected changes with reasons.

Members must not grant themselves roles, approve their own church-status changes, or alter finance records through profile APIs. Verify ownership on the server rather than trusting a supplied member ID.

Activation must establish ownership through an appropriate verified channel or an authorised assisted process. Plan for members without phones and for changed/recycled numbers. Protect account linking against takeover.

Restrict access to dates of birth, household relationships, emergency contacts and photographs. Apply guardian/assisted access for minors only under a configured policy; household association alone must not expose every member's private records.

Provide authorised profile-completion reporting without unnecessary exposure of sensitive fields.

## 7. Leadership positions, appointments and import

Requirement group: `LEAD`

### 7.1 Position and appointment model

Maintain configurable position definitions separately from appointment records. Each appointment references an existing member, position, relevant administrative/committee/organisation scope, term start, optional term end and status.

Support multiple people in a position where allowed and multiple appointments for one person. Preserve appointment history, renewal, replacement, early termination and historical registers. Validate date ordering and position-specific occupancy rules; do not prohibit all overlapping appointments.

Recommended term boundary: persist an unambiguous interval and use it consistently. If the UI records an inclusive end date, expire at the next local day's boundary. Future appointments do not grant early access; expired, suspended or revoked appointments do not continue granting access.

### 7.2 Leadership CSV

Support the source columns:

```csv
name,surname,phone,leadership_role,committee_or_board,department,organization,section,term_start,term_end,appointment_status
```

Recommend an optional `member_number` column and stable position codes in exported templates. Retain compatibility with the base template and document accepted aliases.

Match only against existing authorised membership records. Never create a new person from the leadership import. Flag ambiguous and unmatched people for correction. Validate the position, scope, committee/department relationship, dates, statuses and occupancy rules.

Preview proposed appointments and effective access before confirmation. Appointment creation and associated role mappings must be consistent and retry-safe. Importing the same appointment twice must not create duplicate effective grants.

Leadership import is privileged: a Secretary must only assign positions within their authorised catalogue and scope. The server must prevent a crafted CSV from granting Super Administrator, Conference leadership or unrelated financial approval powers. Where policy requires appointment approval, keep appointments pending until approved by an authorised person.

### 7.3 Required general position catalogue

Make the following source positions available as configurable definitions. Preserve existing equivalents and use aliases/mappings rather than creating duplicate definitions because of punctuation or naming differences. Do not turn these into a large hardcoded role enum.

| Group | Position definitions |
| --- | --- |
| Church executive and administration | Lay Leader; Council Chair; Vice Council Chair; Council Secretary; Vice Council Secretary; Finance Chair; Vice Finance Chair; Chief Recording Secretary; Recording Secretary; Treasurer |
| Audit Committee | Audit Chairperson; Audit Vice Chairperson; Audit Committee Member |
| Projects Committee | Projects Chair; Projects Vice Chair; Projects Committee Member |
| Business Unit | Business Unit Chair; Business Unit Vice Chair; Business Unit Committee Member |
| Staff-Parish Relations | SPR Chair; SPR Vice Chair; SPR Committee Member |
| Board of Trustees | BOT Chair; BOT Vice Chair; BOT Secretary; BOT Committee Member |
| Nominations and Leadership Development | Nominations and Leadership Development Committee Member; Nominations and Leadership Development Secretary |
| Connectional Ministries leadership | Connectional Ministries Chair; Connectional Ministries Vice Chair; Connectional Ministries Secretary |
| Connectional Ministries coordinators | Nurturing Coordinator; Outreach Coordinator; Witnessing Coordinator; Prayer Coordinator; Children's Ministries Coordinator; Teen Ministries Coordinator |
| Statistics | Statistician; Statistician Vice |
| Preaching Point | Preaching Point Coordinator; Preaching Point Vice Coordinator; Preaching Point Secretary |
| Christian Education | Christian Education Chair; Christian Education Vice Chair; Class Coordinator / Teacher; Adult Church School Superintendent |
| Stewardship | Stewardship Chair; Stewardship Vice Chair; Stewardship Committee Member |
| Evangelism | Evangelism Chair; Evangelism Vice Chair; Evangelism Committee Member |
| Worship | Worship Chair; Worship Vice Chair; Worship Committee Member |
| Chief Director | Chief Director; Chief Director Committee Member |
| Praise in Worship | Praise in Worship Chair; Praise in Worship Vice; Praise in Worship Patron |
| Ushering | Head Usher; Head Usher Vice |
| Holy Communion | Holy Communion Chair; Holy Communion Vice |
| Education | Education Chair; Education Vice Chair; Education Committee Member |
| Teen Ministries | Teen Ministries Teacher; Teen Ministries Chair; Teen Ministries Vice |
| Family ministries | Family Ministries Chair; Couples Chair; Widows Chair; Singles Chair |
| Missions | Missions Chair; Missions Vice Chair; Missions Committee Member |
| Catering and Hospitality | Catering and Hospitality Chair; Catering and Hospitality Vice Chair; Catering and Hospitality Committee Member |
| Church and Society | Church and Society Chair; Church and Society Vice Chair; Church and Society Committee Member; Community Services Chair |
| History and Communications | History and Communications Chair; History and Communications Vice Chair; History and Communications Committee Member |
| Health and Welfare | Health and Welfare Chair; Health and Welfare Vice Chair; Health and Welfare Committee Member |
| Agriculture | Agriculture Chair; Agriculture Vice Chair; Agriculture Committee Member |
| Ministry with Women | Ministry with Women Chair; Ministry with Women Vice; Ministry with Women Committee Member |
| Prison Ministries | Prison Ministries Chair; Prison Ministries Vice; Prison Ministries Committee Member |
| Delegates | Delegate 1; Alternate Delegate 1; Delegate 2; Alternate Delegate 2 |
| Ecumenical and religious affairs | Ecumenical Religious Chair; Ecumenical Religious Vice |
| Bible ministry | Chief Bible Reader; Bible Readers Committee Member |

Pastor and Finance Secretary are required elsewhere in the source but absent from its main catalogue. Ensure both are represented through existing equivalent definitions or add them. Keep them distinct from Church Secretary, Council Secretary and Recording Secretary unless verified church policy equates particular offices.

### 7.4 Organisation positions

For UMYF, RRW, MUMC, MGSS and JSS, support these configurable organisation-scoped positions:

- Organisation Director.
- Organisation Chairperson and Organisation Vice Chairperson.
- Organisation Secretary.
- Organisation Treasurer and Organisation Finance Secretary.
- Organisation Projects Chair.
- Organisation Hospitality Chair.
- Organisation Communications Chair.
- Organisation Recreation Chair.
- Organisation Community Services Chair.
- Organisation Committee Member.

Keep organisation appointments inside the relevant organisation instance and administrative unit. UMYF in one Circuit must not share access automatically with UMYF in another.

## 8. Access control and dashboard contexts

Requirement group: `ACCESS`

### 8.1 Authorisation model

Evaluate the authenticated account, explicit action permission, requested resource, administrative scope, appointment validity and relevant workflow state. Default to denied access when no valid grant exists.

Role assignments need an explicit scope, such as a Conference, District, Circuit, organisation, committee or geographical section. Verify both the requested entity and all linked references. Check listing, search, detail, mutation, upload, export, print and reporting endpoints.

An individual may combine multiple valid roles, but segregation-of-duty rules still apply. Someone who holds both cashier and reviewer roles must not approve their own handover.

Remove appointment-derived grants when the originating appointment expires or is revoked, while preserving other valid grants. Track the source of each grant so removing one appointment does not remove unrelated access. Invalidate cached permissions or use a reliable equivalent so old sessions/tokens cannot retain revoked authority indefinitely.

### 8.2 Role and action matrix

Implement a configurable matrix. The following is the baseline from the source, with least-privilege defaults for actions it does not assign:

| Role or context | Baseline access | Explicit boundaries |
| --- | --- | --- |
| Super Administrator | System administration, scoped role configuration and controlled dashboard preview | No automatic financial approval through preview |
| Church Administrator / Church Secretary | Assigned Circuit setup, authorised membership and leadership administration | No unrestricted financial approval or higher-scope role assignment |
| Pastor, Lay Leader, Council Chair | Assigned leadership dashboard and authorised oversight | No automatic access to every personal field or transaction action |
| Council Secretary | Assigned council records and administration | Distinct from finance collection/reconciliation authority |
| Finance Secretary | POS, own cashier sessions and authorised collection records | Cannot approve own handover |
| Authorised Finance Committee Member | Explicitly granted POS and/or review actions | Committee membership alone does not grant all financial powers |
| Chief Recording Secretary | Submitted sessions, count verification, discrepancy recording and approval/rejection in assigned scope | No self-approval or silent receipt editing |
| Recording Secretary | Configured recording duties and assigned dashboard | Do not assume identical powers to Chief Recording Secretary |
| Treasurer | Approved collections, deposits, balances, statements, budgets and outstanding-reconciliation oversight | Posting, payment and approval powers require explicit grants |
| Finance Chair | Assigned finance oversight and configured approvals | No implicit right to bypass locks or self-approve |
| Committee Chairperson, Secretary or Member | Relevant committee programmes, reports and assigned responsibilities | No access to unrelated committees or finance posting by default |
| Organisation leadership | Assigned organisation membership, programmes and permitted reporting | No unrelated organisation or Circuit-wide access |
| Organisation Treasurer / Finance Secretary | Assigned organisation finance oversight / collection according to role | No automatic authority over Circuit or other organisation funds |
| Section financial team / Treasurer | Assigned section accounts and permitted financial workflows | No posting to another section |
| Audit Chairperson / Audit Committee Member | Authorised read-only financial inspection, audit evidence and findings | No ordinary posting, reconciliation approval or record alteration |
| District, Conference and Mini-Conference leadership | Configured oversight and reporting within assigned relationships | Oversight does not imply private-member-data access or transaction posting |
| Member | Own portal, permitted profile updates and own records where supported | No other member's private information or self-granted leadership |

### 8.3 Dashboard switching

Provide a visible switcher for the user's valid roles/scopes. Persist the selected context safely and restore it only if it remains authorised. Clear scoped caches and stale selections on context changes.

Show the active role, Circuit/organisation/section and relevant reporting period. Navigation and available actions must reflect the selected context. The server remains authoritative even if the browser retains an old context.

Reuse common dashboard components and data services. Provide meaningful role-specific tasks and summaries instead of duplicating dozens of near-identical pages.

### 8.4 View Dashboard As

Recommended default: a read-only role-and-scope preview with a prominent preview banner and explicit exit action. Preview permissions must be the intersection of the target context's permissions and the administrator's authorised preview scope.

Enforce preview restrictions on the server. Block financial submissions, approvals, role changes, account changes and other writes. Do not authenticate as another person, reuse their session, expose their secrets, or leave the administrator in preview accidentally after navigation.

Use real-role staging accounts to test write workflows. The source example accounts include `pastor@ecclesia.co.zw`, `layleader@ecclesia.co.zw`, `treasurer@ecclesia.co.zw`, `financesec@ecclesia.co.zw`, `recordingsecretary@ecclesia.co.zw`, `district@ecclesia.co.zw` and `conference@ecclesia.co.zw`. Provision only in staging/local, with secure activation and no real outbound messages. Existing test-account conventions may be used instead.

## 9. Administrative and organisation dashboards

Requirement group: `DASH`

| Dashboard | Required capabilities |
| --- | --- |
| Conference | District/Circuit oversight, membership and leadership summaries, financial summaries, District submissions, organisations, committees and programmes |
| District | Circuit oversight, District committees, membership, financial oversight, organisational activity, Circuit submissions, programmes and reports |
| Circuit | Pastor, Lay Leaders, Council, committees, organisations, sections, membership, finance, attendance, events and programmes |
| Mini-Conference | Participating units, leadership, committees, programmes, organisational participation, financial summaries and reporting |
| Organisation | Own membership, leadership, programmes, activities, attendance, events, budgets, finance, POS, receipts, reconciliation and reporting |
| Department / committee | Assigned responsibilities, programmes, activities and authorised reports, including Connectional Ministries, Evangelism and Agriculture contexts |

Use UMYF, RRW, MUMC, MGSS and JSS as the initial organisation catalogue, reusing existing equivalents. Membership links must reuse canonical people records. Keep administrative and financial organisation scopes explicit.

Where existing attendance, event or programme functionality works, connect it to the correct scope. Where absent, implement enough persistent workflow to create and manage the activity, record participation/attendance and generate the required scoped report. A dashboard shortcut to an empty page is incomplete.

Dashboard totals must derive from authorised data and documented definitions. Clearly identify date ranges, currencies, pending versus approved collections and active versus historical memberships. Provide useful empty, loading, validation and error states.

## 10. Accounting foundation before POS expansion

Requirement group: `ACCOUNT`

Establish or verify the accounting foundation before extending collection workflows. This intentionally changes the dependency order of the source's implementation phases: its Phase 9 accounting architecture must guide the POS work in Phases 7 and 8.

### 10.1 Chart of Accounts

Use the proposed source classifications as a configurable starting template:

| Proposed range | Classification |
| --- | --- |
| 10000 | Assets |
| 20000 | Liabilities |
| 30000 | Fund balances and net assets |
| 40000 | Income |
| 50000 | Programme and direct costs |
| 60000 | Operating expenses |
| 70000 | Transfers |
| 80000 | Control and reconciliation accounts |

Do not renumber or replace an existing working chart blindly. Preserve account references and historical reporting, introducing mappings or additive accounts where necessary.

Support parent/child accounts, account types, active status and posting restrictions. Parent summary accounts should not accept postings unless the existing accounting design explicitly supports it.

The proposed transfer/control ranges are classifications, not a rule that every transfer creates income or expense. Define posting and reporting treatment so internal movements do not inflate income.

### 10.2 Dimensions and ownership

Support the source dimensions: general ledger account, fund, cost centre, committee, organisation, Circuit, geographical section, payment method and transaction reference.

Not every dimension must be mandatory for every transaction. Apply required dimensions by transaction type and scope, and validate that combinations belong together. A selected organisation or fund cannot belong to a different Circuit from the transaction's owner.

Represent committees using cost centres or equivalent dimensions. Recognise Board of Trustees, Finance Committee, Lay Leaders, SPR, Nominations and Connectional Ministries.

Connectional Ministries must support Nurturing, Outreach, Witnessing, Prayer, Family, Statistics, History and Communication, Missions, Church and Society, Hospitality, Christian Education, Worship, Women, Youth, Children, and Stewardship and Temperance.

Do not create independent general ledgers for every committee merely to filter its expenses. Reuse a shared accounting engine with clear ownership and dimensions.

### 10.3 Organisations and independent section accounts

Organisation income belongs to its organisation's accounting scope and must not automatically become unrestricted Circuit income.

Each geographical section requires its own financial team, Treasurer, account structure, income/expenditure, POS, receipts, funds, supporting documents and reports. A shared Chart of Accounts template is compatible with independently maintained section account sets if the accounting model preserves independent balances and administration.

Select the implementation according to the existing model: scoped ledger books, separate account sets, or a proven equivalent. Separate physical databases are not required by the source. Do not infer that every section or organisation is a separate legal entity.

Circuit oversight must be explicitly authorised and ordinarily read-only for independent section accounts. Audit access must not grant ordinary posting powers. The source calls for section audits “bi-annually”; record a decision on whether that means twice yearly or every two years before scheduling audits.

### 10.4 Core accounting invariants

- Use exact decimal or integer-minor-unit money representations. Avoid binary floating point for persisted money and accounting calculations.
- Persist currency explicitly. Reuse existing configured currencies; do not silently aggregate different currencies.
- Every posted journal balances under the system's documented currency and functional-currency rules.
- Ledger lines reference valid accounts, accounting scope, effective date, period and source transaction.
- A business transaction posts once; retries and concurrent requests cannot duplicate its ledger effects.
- Posted entries are immutable through ordinary editing. Corrections use authorised reversals/adjustments linked to the original.
- Closed periods reject backdated postings except through a controlled, audited reopening or adjustment policy.
- Restricted/trust funds remain identifiable and spending is subject to their configured restrictions.
- Cash, bank, fund and ledger reports reconcile. Record opening balances with an auditable migration/source rather than a hidden manual offset.
- Preserve a trace from a dashboard amount to report lines, ledger entries, source transaction and supporting evidence.

For inter-scope transfers, record linked outgoing/incoming movements and a consistent completion/reversal state. Use appropriate control/due-to/due-from handling where the accounting structure requires it. Eliminate internal movements in consolidated reports when applicable. Do not duplicate one side or treat a cash handover as new donation income.

### 10.5 Explicit posting policy

Before wiring POS into journals, document exactly when a receipt, payment, reversal, deposit and handover affect the ledger.

Recommended default where no established policy exists: a successfully recorded receipt posts once to the appropriate cash/bank/clearing account and income/liability account according to its category. Cashier submission and handover approval update custody and reconciliation; they do not record the same income again. If existing policy defers posting, use that policy consistently and provide pending/posted reporting without double counting.

Do not classify all money received as income. Advances, refundable deposits and transfers may require other treatment. Use configured category-to-account rules and make unresolved classifications explicit.

## 11. Circuit POS, receipts and cashier sessions

Requirement group: `POS`

### 11.1 Collection entry

Provide POS access to Finance Secretary and explicitly authorised Finance Committee members in their scope. Capture:

- Member selection; support an authorised non-member/anonymous contribution policy if existing church practice requires it.
- Income/payment category and its fund/account mapping.
- Amount, currency, payment method and transaction reference.
- Circuit/organisation/section context, cashier and session.
- Receipt identity, transaction timestamp and effective accounting date.

Support configured cash, bank transfer, mobile money and other methods. A selected method is not proof of settlement. Preserve any existing integration's pending, successful, failed and reversed states. Do not invent live payment collection integrations where the source only requests recording a payment method.

Reject non-positive amounts, invalid currencies and unavailable account mappings. Enforce transaction-reference uniqueness only where its actual provider/business semantics require it. Prevent double submission through both UI state and backend idempotency/constraints.

### 11.2 Receipts

Issue stable unique receipt numbers using the existing scheme or an atomic, scope-aware numbering policy. Concurrent cashiers must not receive the same number.

Provide confirmation, detail view, printing and authorised reprinting. A print failure must allow reprinting the same receipt without recording another payment. Mark cancelled/reversed receipts visibly and retain their history. Account for refunds explicitly; deleting a receipt is not a refund.

Receipts must show the correct issuing unit, amount/currency, category, date, payment method and required reference information. Limit member information to what the receipt needs.

### 11.3 Session data

Persist session number, cashier, owning scope, opening/closing timestamps, transactions, category totals, payment-method totals, expected cash, declared cash, denomination counts, reconciliation status and approval details.

Calculate totals on the server. Physical cash counts must exclude bank/mobile payments. Where supported, include authorised opening float, cash refunds, payouts and transfers in the expected-cash formula. Keep denomination counts and differences separate for each currency.

Recommended formula, adapted to actual supported movements:

```text
Expected physical cash = opening cash + cash receipts - cash refunds - cash paid out - prior cash handovers
Cash difference = counted physical cash - expected physical cash
```

### 11.4 Session lifecycle

Implement an explicit state machine using existing names where equivalent:

| State | Allowed actions |
| --- | --- |
| Open | Authorised cashier records transactions, reviews totals and enters cash count |
| Submitted | Session snapshot is locked; authorised reviewer inspects it |
| Rejected / correction required | Reviewer reason is retained; permitted corrections and resubmission follow an audited route |
| Reconciled and closed | Handover approval, custody receipt and closure are finalised atomically; ordinary editing is blocked |

Submission must prevent concurrent late receipts from changing the submitted totals. Rejection must not unlock editing of posted receipts; use adjustments/reversals where needed. Preserve each submission and review outcome.

A new independent collection session must not overwrite the previous session. Reuse established policy on whether further sessions may open while earlier ones await review. Do not impose a global block across unrelated cashiers or scopes.

## 12. Reconciliation, Treasurer oversight and expenditure

Requirement group: `FINANCE`

### 12.1 Chief Recording Secretary

Provide a queue of submitted sessions with cashier, scope, time, totals and discrepancy indicators. Support inspection of transactions, categories, payment methods and denomination counts, independent confirmation of cash received, approval/rejection and reasons.

On approval, atomically record the received handover, approving identity, timestamp and final session state. Preserve audit history. Prevent self-approval even if the account holds multiple roles. Conflicting reviews must not both succeed.

Cash handover verification, non-cash settlement verification and bank reconciliation are distinct operations. Explain their status separately in the UI.

### 12.2 Treasurer

Provide approved collections, income/expenditure reports, cash/bank balances, deposits, financial statements, budgets, fund balances and outstanding-reconciliation information. Show pending collections separately where authorised instead of mixing them into approved totals.

Support deposit recording/verification with source cash movements and bank evidence. A deposit transfers value from cash to bank; it is not a second contribution.

### 12.3 Expenditure and budget gaps

The source requires expenditure, budgets and approval controls but does not fully define the payment workflow. Reuse existing working expenditure logic and complete missing steps.

Recommended baseline: prepare expense/request → attach evidence → submit → obtain configured approval → record payment → post → reconcile. Capture payee, purpose, owner, fund, cost centre, account, currency, amount, effective date and payment evidence.

Enforce configured approval thresholds, fund restrictions and segregation of duties. Decide whether budget overspend blocks submission/payment or requires an authorised override; do not invent an approval limit or silently bypass a budget.

Retain receipts/invoices and rejection/reversal reasons. Finance reports must use real expenditure data, not a manually entered summary balance.

### 12.4 Bank reconciliation and period close

Reuse existing bank reconciliation and period-close capabilities. Where missing, provide statement/cashbook matching, unmatched items, differences and an authorised completion action. Do not treat a cashier's cash count as bank reconciliation.

Period close must identify unresolved items according to configured policy, preserve a traceable close record and enforce posting restrictions. Any exceptional reopen requires an explicit permission and audit event.

## 13. Organisation POS and section operations

Requirement group: `SCOPED_FINANCE`

Reuse the collection, receipt, session, reconciliation and posting services for Circuit, organisation and section operations. Scope the shared services explicitly rather than duplicating financial logic in separate modules.

For every operation verify cashier authority, owning scope, account/fund compatibility and reviewer authority. Receipts, sessions, reports and exports must retain that ownership throughout their lifecycle.

Organisation membership does not grant finance authority. Section oversight does not grant posting authority. An organisation Treasurer must not access another organisation by changing a URL, request body, query parameter or cached browser context.

Support authorised consolidated views while preserving the underlying independent balances. Document exactly which units participate in a consolidated report and how inter-unit transfers are treated.

## 14. Database, API and integration requirements

Requirement group: `DATA`

### 14.1 Relationship coverage

Verify equivalent existing relationships before adding tables:

| Domain | Required relationships |
| --- | --- |
| Hierarchy | Conference → Districts → Circuits; configured Mini-Conference participation; Circuit → sections/committees/organisations |
| People | Circuit membership → member; member → organisation memberships; account → canonical member where applicable; optional family relationships |
| Leadership | Member → appointments; appointment → position, scope and term; appointment → committee/organisation where applicable |
| Access | Account → scoped role assignments; assignment → permission set; derived assignment → originating appointment |
| Import | Import job → staged rows, outcomes, confirmed operations and authorised owner/scope |
| Collections | Cashier → sessions; session → transactions; session → review/handover history; transaction → receipt |
| Accounting | Source transaction → journal → lines; lines → accounts, scope, funds and applicable dimensions; period → posting/close state |
| Operations | Scoped event/programme/activity → participation/attendance; audit activity → assigned scope and findings |

Use foreign keys, appropriate uniqueness constraints and indexes. Add indexes based on actual scoped queries and report paths. Avoid speculative schema proliferation.

### 14.2 APIs and consistency

- Follow the existing API style, error envelope, authentication and pagination.
- Validate server-side even when the client validates first.
- Validate all related identifiers, not only the parent resource ID.
- Return actionable errors without leaking private records or implementation secrets.
- Use transactions, locking, version checks or equivalent controls for concurrent approvals and financial operations.
- If the project uses microservices, identify the authoritative service for members, access and accounting. Reuse reliable existing integration patterns rather than writing directly to another service's database.
- If asynchronous integration is necessary, persist reliable events/outbox records and expose pending/failure states with safe retries. Do not claim a distributed operation is atomic without a real guarantee.
- Keep existing API clients compatible or provide an explicit migration path.

### 14.3 Migration safety

Prefer additive changes: add compatible structures, backfill deterministically, validate, then enforce constraints and switch usage. Never guess historical accounting dimensions or account/member links merely to satisfy a non-null column.

Use a staged mapping/review process for uncertain historical data. Record unmapped records and keep historical reports usable while resolving them. Do not merge people or recalculate old balances silently.

Test migrations against a representative sanitised copy. Compare row counts, key relationships, receipt totals, trial balances and important historical reports before and after. Separate reversible schema changes from irreversible data changes, and document backup/restore recovery where rollback cannot safely preserve newly written records.

## 15. Security, privacy and audit trail

Requirement group: `SECURITY`

Apply secure authentication, account recovery, scoped authorisation and private file access using the existing stack. Use stronger authentication controls for privileged accounts where supported and appropriate.

Audit sensitive operations: account linking, role/appointment changes, imports, member merges/transfers, sensitive profile changes, preview use, financial posting, reversal, session submission/review, period close/reopen, and sensitive exports.

An audit event should identify actor, action, affected resource/scope, timestamp, outcome and relevant reason/change metadata. Keep audit records protected from ordinary alteration. Avoid duplicating full sensitive profiles or secrets in audit payloads.

Protect uploaded photos, CSVs and finance evidence through authorised access rather than guessable public paths. Validate file types/sizes, escape rendered user input, and apply request-forgery protection where relevant to the authentication mechanism.

Use minimal access to personal data. Higher-level summaries should not automatically reveal next-of-kin contacts, household details, dates of birth or individual giving histories. Make retention, export and deletion behaviour explicit; preserve financial/audit history under the organisation's configured policy.

## 16. UI, UX and performance requirements

Requirement group: `UX`

Improve user flows while preserving the established product identity. Focus on clear tasks and correct behaviour before decorative changes.

- Group navigation by the active user's responsibilities. Remove inaccessible or dead-end actions from ordinary navigation.
- Keep current role, administrative unit and finance scope visible, especially in POS and reports.
- Use consistent names for Secretary roles, member statuses, session states and financial amounts.
- Provide field-level validation, useful empty states, recoverable errors and clear success outcomes.
- Preserve form values after recoverable failures. Prevent accidental duplicate submission.
- Make search, filters, pagination, bulk previews and export behaviour consistent.
- Use responsive layouts, accessible form labels, keyboard navigation, visible focus, adequate contrast and readable tables.
- Keep destructive or financially consequential actions explicit, with reasons and appropriate safeguards.
- Make receipt printing work on supported devices, and allow recovery after browser/network/print failure.
- Keep long-running imports resumable and show real progress.
- Optimise actual bottlenecks: avoid per-row import queries, N+1 report queries, unbounded lists and repeated full-ledger scans.
- Use caching only with correct user/scope keys and invalidation. Never reuse one user's cached private dashboard for another.

Record representative member counts, import sizes, query counts or timings available in the test environment. Report measured improvements and limits. Do not invent a performance claim or introduce a large infrastructure dependency without evidence.

## 17. Reporting requirements

Requirement group: `REPORT`

Preserve existing reports and extend their scope and correctness. Support:

- Conference, District, Circuit and configured Mini-Conference summaries.
- Organisation, committee and geographical-section reporting.
- Membership by status, section and organisation, including distinct-person counts.
- Current and historical leadership registers, positions, terms and appointment status.
- Profile completion using the configured required-field rule.
- Attendance, programmes, activities and events within their scope.
- Income, expenditure, funds, budgets, cash/bank and financial periods.
- Cashier sessions, cash counts, handovers, discrepancies and outstanding reconciliation.
- Trial balance, applicable financial statements and authorised consolidated reports.
- Section audit evidence, findings and report history as applicable to the agreed audit process.

Filters must use consistent dates, scope and currency. Membership in multiple organisations must not inflate total unique Circuit membership. Historical leadership reports must use appointments effective in the requested period.

Allow drill-down where permitted, reconcile financial reports to the ledger, and apply the same authorisation to export/print as to the screen. Make pending, approved, posted, reversed and cancelled treatment explicit.

## 18. Implementation sequence and completion gates

Work in small, reviewable changes. Reuse an equivalent feature that already passes its gate; do not rewrite it to match this guide's terminology.

| Phase | Work | Gate before dependent work |
| --- | --- | --- |
| 0 | Inspect repositories, establish baseline, create gap assessment and decisions log | Requirements mapped to real code and gaps prioritised |
| 1 | Repair authentication, scoped permissions, account/member links, role contexts and preview | Real-role access works; cross-scope API access and preview writes are blocked |
| 2 | Circuit hierarchy, registration, Secretary setup and onboarding | Circuit onboarding is valid, resumable and has no bootstrap dead end |
| 3 | Membership import, duplicate review, member portal and profile completion | Imports are validated/retry-safe; members access only permitted records |
| 4 | Position catalogue, leadership import, appointments and grant lifecycle | Existing members receive correct scoped appointments; expiry/revocation remove derived access |
| 5 | Accounting scope, accounts, funds, dimensions, journal rules and legacy mapping | Posting rules are documented and balanced; existing financial history remains correct |
| 6 | Circuit POS, receipt lifecycle, sessions, handovers and Treasurer oversight | Collections and reconciliation work end to end without duplicate postings |
| 7 | Organisation and section finance, expenditure, budgets, deposits and reconciliation | Scope isolation and independent balances pass; transfers do not inflate totals |
| 8 | Complete administrative/organisation dashboards, operations and reports | All required contexts show real authorised data and functioning workflows |
| 9 | Integrate regression/security/concurrency/performance checks and release preparation | Acceptance suite passes or genuine blockers are explicitly recorded |

Testing happens during every phase. Phase 9 integrates and verifies the complete result; it is not the first time the system is tested. Dashboard and operation work may proceed earlier when its dependencies are available.

If a business decision blocks one feature, isolate the affected part and continue other authorised work. Do not silently select an irreversible accounting policy to keep moving. Keep documentation current so another session can resume from the exact state.

## 19. Acceptance tests

Use the existing test framework. Add meaningful tests for authorisation, financial integrity, import retry behaviour and workflow transitions. Include UI/manual checks where automation is impractical, with repeatable steps and actual results. Avoid tests that only mirror implementation details.

### A. Circuit registration and onboarding

- Register a Circuit with a valid Conference/District and unique identification number.
- Reject a mismatched District/Conference through the API as well as the form.
- Assign/invite the Secretary without requiring the complete membership import first.
- Verify scoped onboarding access, resumable progress and no unintended finance approval.
- Retry registration without creating a duplicate Circuit.

### B. Membership import

- Download the required template and import representative valid rows.
- Exercise invalid headings, blank fields, invalid values, Unicode names and unknown references.
- Verify preview has no live membership side effects.
- Test shared/missing/changed phone numbers and ambiguous matches without automatic merges.
- Confirm one member can belong to multiple organisations without duplicate person records.
- Test large-job progress, interruption, retry and concurrent confirmation.
- Verify row counts reconcile and rejected rows can be corrected without duplicating prior successes.

### C. Member portal

- Activate/claim a member through the verified process and reject reused/expired activation links.
- Complete permitted profile information, including next of kin and relationships.
- Verify profile-completion calculations and reviewed changes.
- Block access to another member through altered IDs and prevent self-assignment of roles.
- Exercise assisted/no-phone access and minor/guardian rules where configured.

### D. Leadership import

- Import appointments for existing members using the base template and supported identifiers.
- Reject/flag unmatched members, ambiguous matches, unknown positions and invalid scopes/dates.
- Verify no new people are created and no unauthorised higher-scope grants can be imported.
- Verify successful appointments appear in registers and grant only mapped access.
- Reimport without creating duplicate appointments/grants.

### E. Multiple appointments and lifecycle

- Give one member several appointments and verify one member/account can switch valid contexts.
- Confirm future appointments grant no early access and expired/revoked appointments lose access.
- Preserve access from another still-valid appointment and retain historical registers.
- Verify cached sessions cannot continue exercising revoked financial authority.

### F. Role and scope enforcement

- Test major roles independently, including Pastor, Lay Leader, Treasurer, Finance Secretary, Chief Recording Secretary and auditors.
- Exercise direct URLs, crafted API requests, searches, exports, files and report endpoints.
- Block cross-Circuit, cross-organisation, cross-section and unrelated committee access.
- Verify higher-level oversight exposes only permitted data and actions.

### G. Dashboard preview

- Preview the major required dashboards with a visible banner and reliable exit action.
- Block writes on the server, especially posting, approval, role changes and profile edits.
- Confirm preview does not borrow another user's credentials or disclose their private fields.
- Verify ordinary authorised context is restored correctly.

### H. POS and reconciliation

- Record cash and non-cash collections, print/reprint receipts and verify currency-specific totals.
- Retry/double-click financial submissions without duplicate receipts or journal entries.
- Submit a session while testing concurrent late transactions; totals remain consistent.
- Verify cash count excludes non-cash receipts and handles supported cash movements.
- Reject with a reason, correct through permitted actions and resubmit with history preserved.
- Block self-approval and conflicting concurrent approvals.
- Approve handover, close the session and open a new independent session without overwriting history.
- Verify approval/printing/handover does not repost donation income.

### I. Organisation isolation

- Use organisation-specific membership, leadership, programmes and finance workflows.
- Verify organisation funds do not become unrestricted Circuit funds automatically.
- Change organisation IDs in URLs and payloads and confirm unauthorised access fails.
- Ensure one Circuit's organisation cannot access the same organisation name in another Circuit.

### J. Administrative hierarchy and reporting

- Verify Conference, District, Circuit and Mini-Conference access against configured relationships.
- Check dashboard values against the underlying authorised records.
- Verify unique-member counts and current/historical leadership reports.
- Confirm context switching clears stale scoped selections and cached data.

### K. Independent section accounting

- Record section income/expenditure, receipts and fund balances in the section's scope.
- Confirm independent account administration and reports.
- Verify authorised Circuit/audit visibility remains read-only where required.
- Verify section transfers and consolidated reports preserve balances and avoid double counting.
- Confirm audit history and the explicitly agreed audit frequency.

### L. Accounting integrity

- Verify balanced journal entries, source links, account/fund rules and financial statements.
- Test failure midway through posting: no orphan receipt, half-journal or inconsistent balance remains.
- Test concurrent posting and duplicate external references under their actual uniqueness rules.
- Verify reversals/refunds link to originals and preserve history.
- Reject postings into closed periods and unauthorised restricted-fund spending.
- Reconcile deposits, transfers, session totals, cash/bank balances and ledger reports.
- Verify multi-currency reports never silently combine currencies.

### M. Expenditure and budgets

- Exercise request, evidence attachment, submission, approval/rejection and payment.
- Apply configured approval limits and overspend behaviour.
- Prevent self-approval where required, duplicate payment/posting and cross-scope account selection.
- Verify reversals, supporting documents and financial report effects.

### N. Migration and regression

- Apply migrations to a representative existing dataset without resets or data loss.
- Compare member counts, relationships, receipt identifiers and historical financial reports.
- Verify existing logins, integrations, imports, reports and supported print flows still work.
- Demonstrate release and recovery procedures in a non-production environment.
- State which checks could not run and why; do not report them as passed.

## 20. Business decisions and proposed resolutions

Inspect existing policy/configuration first. Record evidence or adopt the reversible recommendation where appropriate. Ask the owner only for unresolved choices that materially affect the feature.

| Question | Recommended treatment pending verified policy | Affected work |
| --- | --- | --- |
| What is a Mini-Conference and how does it relate to other units? | Configured participating units and reporting relationships; no invented hierarchy level | Mini-Conference permissions and consolidation |
| Are local congregations/preaching points distinct from Circuits and sections? | Preserve existing distinct entities and relationships | Hierarchy, membership and reporting |
| Who may register Circuits and appoint privileged leaders? | Existing authorised administrative scope; no self-escalation | Onboarding and appointment approval |
| Are sections/organisations independent ledger units or dimensions of one accounting entity? | Preserve existing proven model; maintain independent balances and controlled ownership | Accounting architecture and transfers |
| Does “bi-annually” mean twice yearly or every two years? | Require an explicit frequency before scheduling | Section audit calendar |
| When does a collection post? | Follow documented existing policy; otherwise use the single-posting receipt default in section 10.5 | Journals, handovers and financial reports |
| Which currencies, conversion rates and reporting basis apply? | Reuse existing configuration; display currencies separately until a valid conversion policy exists | POS, statements and consolidation |
| Which fields/statuses are mandatory for members and children? | Minimal source register plus existing age-appropriate policy; no invented facts | Imports and completion rules |
| How are no-phone members and minors given portal access? | Configured assisted/guardian process; do not claim accounts through unverified matching | Activation and privacy |
| Are imports all-or-nothing or explicitly partial? | Reuse a reliable existing mode; otherwise choose and document one with safe retries | Import jobs and summaries |
| What limits govern approvals, fund spending and budget overrides? | Reuse configured policy; keep unresolved privileged actions unavailable | Payments and financial approvals |
| Can new sessions open before prior handovers are approved? | Preserve established policy; ensure sessions remain independent | POS operations |
| Is non-member or anonymous giving accepted? | Preserve existing church practice with explicit reporting and privacy rules | POS member selection |
| Can several people occupy each leadership position? | Configurable occupancy; no blanket single-holder rule | Appointment validation |

Do not use this table as a reason to stop the entire assignment. Resolve what the code and existing policy establish, progress independent work, and list only genuine remaining blockers.

## 21. Source coverage map

Use this map to confirm that no major part of the supplied document was omitted.

| Source section | Implementation coverage in this guide |
| --- | --- |
| 1 General implementation instructions | Sections 1–3, 14 and 18 |
| 2 Circuit registration and initial setup | Section 4 |
| 3 Initial membership import | Section 5 |
| 4 Member account and My Account | Section 6 |
| 5 Leadership import and position allocation | Sections 7–8 |
| 6 User management and role-based access | Section 8 |
| 7 Administrative dashboards | Sections 4 and 9 |
| 8 Organisational management | Sections 7, 9 and 13 |
| 9 Financial POS and cashier management | Sections 11–13 |
| 10 Chart of Accounts and accounting architecture | Sections 10, 12 and 13 |
| 11 Database and backend requirements | Sections 3 and 14 |
| 12 Security and data protection | Sections 6, 8 and 15 |
| 13 Reporting | Section 17 |
| 14 Implementation phases | Section 18, with accounting dependencies moved earlier |
| 15 Mandatory acceptance tests A–L | Section 19, retaining A–L and adding M–N |
| 16 Definition of done and final instruction | Sections 1, 3 and 22 |

## 22. Deliverables and definition of done

### 22.1 Required agent deliverables

Deliver working code, necessary migrations, meaningful tests and updated documentation in the existing repositories. Include any configuration/fixture changes required to run the new behaviour locally or in staging.

At completion, report:

1. What was already working and intentionally reused.
2. What changed, grouped by user workflow with actual file/module references.
3. What was verified, including relevant commands and results.
4. Any unresolved business decisions or genuine environment blockers and their exact impact.
5. Migration/release steps, recovery limitations and remaining production-only actions.

Do not declare a requirement complete because a route, table or component exists. Verify the authorised user can complete the workflow and the result persists correctly.

### 22.2 Completion checklist

- [ ] Existing code has been inspected and every requirement has an evidence-backed status.
- [ ] Circuit registration validates hierarchy and establishes a scoped Secretary and resumable onboarding.
- [ ] Membership import works without automatic uncertain merges or duplicate creation on retries.
- [ ] Members can securely activate and maintain permitted personal details.
- [ ] Leadership import references existing people and supports the complete configurable catalogue.
- [ ] Multiple appointments, terms, history and derived permissions work correctly.
- [ ] Major roles use real scoped dashboards and can switch authorised contexts.
- [ ] Dashboard preview is visibly read-only and enforced on the server.
- [ ] Conference, District, Circuit, Mini-Conference and organisation workflows work within configured relationships.
- [ ] Organisations reuse canonical member records and maintain their own authorised operations.
- [ ] Accounting foundations, funds, committee dimensions and independent section accounts are consistent.
- [ ] Circuit, organisation and section POS issue correct receipts and maintain independent sessions.
- [ ] Handover reconciliation, Treasurer oversight, expenditure and configured budget controls work.
- [ ] Cash handovers, deposits and transfers do not duplicate income.
- [ ] Posted records, reversals, approvals, audit trails and closed periods preserve integrity.
- [ ] Reports show real authorised data and reconcile to their source records.
- [ ] Security, concurrency, import, financial and migration acceptance checks pass.
- [ ] Existing records, reports, logins and integrations remain functional.
- [ ] Release documentation identifies all actual prerequisites and recovery steps.

The intended result is one integrated existing application: Circuit onboarding establishes structure, membership establishes people, appointments establish scoped responsibility, and those responsibilities control operational and financial workflows. Complete the missing connections as well as the missing screens.
