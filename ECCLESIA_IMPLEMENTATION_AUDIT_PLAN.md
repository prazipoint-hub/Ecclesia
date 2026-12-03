# ECCLESIA UMC MANAGEMENT SYSTEM
## Implementation Audit & Correction Plan
### Purpose
This document is an execution plan for an AI coding agent to audit the existing Ecclesia UMC Management System and correct it so that the live system matches the functional specification **to the tee**.

The existing Ecclesia application is a live production system. The goal is **not to rebuild it from scratch**. The agent must inspect the current implementation, identify gaps, preserve working functionality and production data, and implement only the changes required to bring the system into full compliance with the specification.

---

# 0. NON-NEGOTIABLE OPERATING RULES

Before changing anything, the agent must:

- Inspect the existing application architecture.
- Inspect the frontend.
- Inspect the backend.
- Inspect the database schema.
- Inspect authentication and authorization.
- Inspect all existing role and permission logic.
- Inspect all dashboards.
- Inspect financial modules.
- Inspect reports.
- Inspect APIs.
- Inspect existing integrations.
- Identify existing functionality and reuse it.
- Avoid creating duplicate modules.
- Avoid creating duplicate database entities.
- Preserve existing working functionality.
- Preserve existing records.
- Preserve existing reports.
- Preserve existing integrations.
- Maintain backward compatibility wherever possible.
- Use safe database migrations.
- Never seed dummy users, dummy transactions, or dummy financial records into production.
- Test changes in development/staging before production.
- Implement complete end-to-end workflows, not UI-only changes.
- Ensure all sensitive actions are auditable.
- Ensure API authorization cannot be bypassed by manipulating URLs or requests.

The agent must produce a gap report before making substantial changes.

---

# 1. FIRST DELIVERABLE: SYSTEM GAP ANALYSIS

Audit the current system against this document and classify every requirement as:

- `PASS` — already correctly implemented.
- `PARTIAL` — exists but does not fully match specification.
- `MISSING` — not implemented.
- `INCORRECT` — implemented in a way that conflicts with specification.
- `RISK` — technically present but unsafe, inconsistent, or likely to cause data/permission/financial integrity issues.

For each requirement record:

- Requirement ID.
- Current implementation.
- Expected implementation.
- Gap.
- Files/modules involved.
- Database entities involved.
- API endpoints involved.
- Roles affected.
- Migration required: Yes/No.
- Data migration required: Yes/No.
- Regression risk.
- Proposed correction.
- Test required.

Do not proceed with broad refactoring until this inventory exists.

---

# 2. TARGET SYSTEM MODEL

The system must function as one continuous model:

`Conference -> District -> Circuit`

with Mini-Conference supported as a configured administrative scope.

The operational chain must be:

`Circuit Registration`
-> `Membership Import`
-> `Member Records`
-> `Leadership Import`
-> `Leadership Appointments`
-> `Role/Permission Assignment`
-> `Role-Specific Dashboards`
-> `Operational Modules`
-> `Financial Operations`
-> `Reconciliation`
-> `Accounting`
-> `Reporting`
-> `Audit`

These must not be implemented as disconnected systems.

The membership register must be the central source of people records throughout Ecclesia.

A person must not be duplicated merely because they:
- belong to a section,
- belong to one or more organisations,
- hold multiple leadership appointments,
- hold roles at different administrative levels.

---

# 3. PHASE 1 — EXISTING SYSTEM AUDIT & ACCESS ARCHITECTURE

## 3.1 Authentication
Verify:
- User creation works.
- Login works.
- Secure password handling exists.
- Account activation exists where required.
- Password reset/management is secure.
- User account can be linked to a member record.
- Existing users remain valid after changes.

## 3.2 Authorization
Implement or correct:
- Role-based access control.
- Scope-based access control.
- Organisation-based access control.
- Committee-based access control.
- Section-level access control.
- Financial approval segregation.
- Controlled dashboard preview.
- Personal-information access restrictions.

## 3.3 Multiple roles
A single user must be able to have:
- Multiple leadership appointments.
- Multiple system roles.
- Multiple permitted scopes.
- Multiple dashboards/contexts.

Do not create separate accounts for each appointment.

## 3.4 Super Administrator
Add or verify:
- Super Administrator dashboard.
- `View Dashboard As` functionality.
- Ability to preview how each major role sees the system.
- Preview must not grant unauthorized transaction capability.
- Preview must not bypass permission checks.
- Preview must be clearly distinguishable from real logged-in context.

## 3.5 Staging test accounts
Provide development/staging accounts for major roles, including at least:
- Pastor.
- Lay Leader.
- Treasurer.
- Finance Secretary / Finance POS role.
- Chief Recording Secretary.
- District role.
- Conference role.

Use secure activation/password management.

### Phase 1 acceptance
The application must no longer behave primarily as a Super Admin-only system. Major roles must be independently usable and testable.

---

# 4. PHASE 2 — CIRCUIT REGISTRATION & ONBOARDING

## 4.1 Circuit registration
A Circuit registration form must collect:

- Circuit Name.
- Parent District.
- Parent Conference.
- Circuit Location.
- Church Secretary.

Also capture:
- Circuit registration date.
- Unique Circuit identification number.
- Registration status.
- Account creation information.
- Created by.
- Last updated date.

The Circuit ID must be unique.

## 4.2 Administrative hierarchy validation
Enforce:
- District belongs to selected Conference.
- Invalid District/Conference combinations cannot be saved.
- Conference and District should be selected from registered records.
- Do not use uncontrolled free text for parent administrative entities.

## 4.3 Church Secretary assignment
Upon Circuit registration:
- Create or assign Church Secretary account.
- Assign Church Secretary role.
- Link account to Circuit.
- Grant Circuit onboarding dashboard access.
- Allow membership CSV upload.
- Allow leadership CSV upload.

Do **not** automatically grant unrestricted financial approval rights merely because the person is Church Secretary.

## 4.4 Circuit onboarding dashboard
Must support onboarding sequence:
1. Circuit profile.
2. Administrative hierarchy.
3. Church Secretary.
4. Membership upload.
5. Leadership upload.
6. Validation.
7. Completion status.

### Phase 2 acceptance
A new Circuit must be registrable end-to-end with correct hierarchy and Secretary assignment.

---

# 5. PHASE 3 — MEMBERSHIP MANAGEMENT

## 5.1 Membership CSV template
Provide downloadable CSV template with required columns:

- `name`
- `surname`
- `phone`
- `sex`
- `marital_status`
- `baptism_status`
- `confirmation_status`
- `section`
- `organization`

Validate exact expected headings.

## 5.2 Import workflow
Church Secretary must be able to:
1. Download official template.
2. Populate it.
3. Upload CSV.
4. Preview records.
5. View validation errors.
6. Correct invalid entries.
7. Confirm import.
8. View import summary.

## 5.3 Import summary
Show:
- Total records uploaded.
- Successfully imported.
- Rejected.
- Duplicates.
- Records requiring correction.

## 5.4 Validation
Validate:
- Required fields.
- Phone number format.
- Sex values.
- Marital status.
- Baptism status.
- Confirmation status.
- Existing section references.
- Organisation references.

Sections and organisations must be valid registered entities or created through an authorized setup workflow.

## 5.5 Duplicate handling
Do not create duplicate members.

Use:
- Phone number as important matching field.
- Other identifying data as secondary checks.

For uncertain matches:
- Flag for review.
- Do not automatically merge.
- Do not automatically create another person.

## 5.6 Membership record
Each successfully imported member must have one unique record linked to:
- Circuit.
- Section.
- Organisation(s), where applicable.
- Contact information.
- Membership status.

A member may:
- belong to a section,
- participate in one or more organisations,
- hold one or more leadership appointments,

without duplicate person records.

## 5.7 Performance
Large imports must:
- not time out,
- not create incomplete partial records,
- be transactionally safe,
- provide a recoverable failure state.

### Phase 3 acceptance
The membership register becomes the authoritative people database.

---

# 6. MEMBER ACCOUNT / MY ACCOUNT PORTAL

## 6.1 Account activation
After import, members must be able to:
- securely claim/activate their account,
- verify their identity,
- access My Account.

## 6.2 Profile fields

### Personal information
- Full names.
- Date of birth.
- Gender.
- Marital information.
- Contact details.
- Residential address.

### Family/emergency information
- Next of kin.
- Next of kin relationship.
- Next of kin phone.
- Emergency contact.
- Emergency contact relationship.
- Spouse information where applicable.
- Dependants where applicable.

### Church information
- Geographical section.
- Membership details.
- Baptism details.
- Confirmation details.
- Organisation membership.
- Ministry participation.

### Other
- Profile photograph.
- Other church-configured information.

## 6.3 Profile completion
Members must be able to:
- complete missing information,
- update permitted information,
- submit sensitive membership changes for verification where required.

Authorized admins must be able to:
- monitor profile completion,
- identify incomplete profiles.

Personal information must be permission-protected.

### Acceptance
A member can activate an account, complete the profile, and unauthorized users cannot access private data.

---

# 7. PHASE 4 — LEADERSHIP MANAGEMENT

## 7.1 Leadership CSV
Provide downloadable CSV template with:

- `name`
- `surname`
- `phone`
- `leadership_role`
- `committee_or_board`
- `department`
- `organization`
- `section`
- `term_start`
- `term_end`
- `appointment_status`

## 7.2 Matching rule
Every leadership appointment must reference an existing member.

Primary match:
- Phone number.

Secondary verification:
- Name/surname and other available identifying data.

If a match is uncertain:
- Flag for correction.
- Do not create a new member.

## 7.3 Leadership import workflow
Support:
1. Download template.
2. Populate appointments.
3. Upload.
4. Preview proposed allocations.
5. Show unmatched members.
6. Show invalid/unrecognized positions.
7. Correct errors.
8. Confirm import.
9. Generate Circuit leadership register.

## 7.4 After successful import
System must:
- assign leadership position,
- create appropriate role assignments,
- link person to committee/board/organisation,
- apply permission set,
- store term dates,
- display role in appropriate dashboards.

## 7.5 Appointment history
Support:
- Term start.
- Term end.
- Appointment status.
- Appointment history.
- Replacement.
- Renewal.
- Historical leadership registers.

Expired appointments must remain in history.

Position definitions must remain available after an office holder's term ends.

## 7.6 Multiple appointments
Allow:
- many people in same role where church structure allows,
- one person to hold many roles.

Do not duplicate the member or user account.

---

# 8. LEADERSHIP POSITION CATALOGUE

Implement the specification's leadership catalogue as **configurable position definitions**, not hard-coded navigation logic.

The catalogue must include the positions specified under:

## 8.1 Church executive / administration
Including:
- Lay Leader.
- Council Chair.
- Vice Council Chair.
- Council Secretary.
- Vice Council Secretary.
- Finance Chair.
- Vice Finance Chair.
- Chief Recording Secretary.
- Recording Secretary.
- Treasurer.
- Statistician.
- Statistician Vice.

## 8.2 Boards / committees
Including at minimum:
- Audit.
- Projects.
- Business Unit.
- Staff-Parish Relations.
- Board of Trustees.
- Nominations and Leadership Development.

Include Chair/Vice/Secretary/Member variants as defined.

## 8.3 Connectional Ministries
Support:
- Connectional Ministries Chair.
- Vice Chair.
- Secretary.
- Coordinators.
- Nurturing.
- Outreach.
- Witnessing.
- Prayer.
- Children's Ministries.
- Teen Ministries.

## 8.4 Witnessing Ministries
Support all listed positions such as:
- Preaching Point Coordinator.
- Christian Education.
- Class Coordinator / Teacher.
- Adult Church School Superintendent.
- Stewardship.
- Evangelism.
- Worship.
- Chief Director.
- Praise in Worship.
- Head Usher.
- Holy Communion.

## 8.5 Nurturing
Support listed roles including:
- Education.
- Teen Ministries.
- Family Ministries.
- Couples.
- Widows.
- Singles.
- Agriculture.

## 8.6 Outreach
Support:
- Missions.
- Catering and Hospitality.
- Church and Society.
- Community Services.
- History and Communications.
- Health and Welfare.
- Ministry with Women.
- Prison Ministries.

## 8.7 Delegates
Support:
- Delegate 1.
- Alternate Delegate 1.
- Delegate 2.
- Alternate Delegate 2.

## 8.8 Ecumenical / religious affairs
Support:
- Ecumenical Religious Chair.
- Ecumenical Religious Vice.

## 8.9 Bible ministry
Support:
- Chief Bible Reader.
- Bible Readers Committee Member.

## 8.10 Extensibility
A Circuit must be able to create additional position definitions without source-code changes.

---

# 9. ORGANISATION-SPECIFIC LEADERSHIP

Organisation leadership must be separate from general Circuit leadership.

Support:
- UMYF.
- RRW.
- MUMC.
- MGSS.
- JSS.

For UMYF, RRW and MUMC, implement the positions explicitly listed in the specification, including combinations of:

- President / Chairperson.
- Vice President / Vice Chairperson.
- Secretary.
- Vice Secretary where applicable.
- Publicity Secretary where applicable.
- Treasurer.
- Finance Chair.
- Finance Vice Chair.
- Finance Committee Member(s).
- Projects Chair.
- Projects Vice Chair.
- Projects Committee Member(s).
- BOT Chair.
- BOT Vice Chair.
- World Friendship Chair.
- World Friendship Vice Chair.
- World Friendship Committee Member(s).
- Recreation Chair.
- Recreation Vice Chair.
- Recreation Committee Member(s).
- Community Service Chair.
- Community Service Vice Chair.
- Community Service Committee Member(s).
- Evangelism Chair.
- Evangelism Vice Chair.
- Evangelism Committee Member(s).
- Nominations Committee Member(s).
- Father Advisor(s).
- Mother Advisor(s).

Enforce specified eligibility rules where applicable:
- Father Advisor must be a full MUMC member.
- Mother Advisor must be a full RRW member.

Important:
The source specification contains an incomplete JSS subsection. Do not invent JSS leadership positions. Preserve JSS as an organisation and leave its configurable leadership catalogue available for authorized setup unless another approved source provides the missing structure.

---

# 10. ROLE-SPECIFIC DASHBOARDS

Implement or verify dashboards for major roles.

At minimum:

- Church Administrator / Secretary POS.
- Pastor.
- Associate Pastor.
- Lay Leader.
- Council Chair.
- Council Secretary.
- Chief Recording Secretary.
- Treasurer.
- Finance Chair.
- Finance Committee Member / POS.
- Projects Chair.
- Projects Vice Chair.
- Projects Committee Member.
- Business Unit Chair.
- Business Unit Vice Chair.
- Business Unit Committee Member.
- SPR Chair.
- SPR Vice Chair.
- SPR Committee Member.
- BOT Chair.
- BOT Vice Chair.
- BOT Secretary.
- BOT Committee Member.
- Statistician.
- Vice Statistician.
- Connectional Ministries roles.
- Organisation President/Chairperson.
- Organisation Treasurer / POS.
- Organisation Finance Chair.
- Organisation Finance Committee Member / POS.
- Organisation Committee Chair.
- Organisation Secretary.
- Organisation Committee Member.
- District leadership.
- Conference leadership.
- Mini-Conference leadership.
- Audit Committee Member.
- Other configurable positions.

SPR dashboards should function similarly to an HR management dashboard.

Dashboard visibility must derive from valid role + appointment + scope.

---

# 11. PHASE 5 — ADMINISTRATIVE DASHBOARDS

## 11.1 Conference dashboard
Must support:
- District management.
- Circuit management.
- Conference membership summaries.
- Conference leadership.
- Conference financial summaries.
- District submissions.
- Organisational reporting.
- Committee reporting.
- Conference programmes.

## 11.2 District dashboard
Must support:
- Circuit management/oversight.
- District committees.
- Membership summaries.
- Financial oversight.
- Organisational activities.
- Circuit submissions.
- District programmes.
- District reports.

## 11.3 Circuit dashboard
Must support:
- Pastor.
- Lay Leaders.
- Council.
- Committees.
- Organisations.
- Geographical sections.
- Membership.
- Finance.
- Attendance.
- Events.
- Programmes.

## 11.4 Mini-Conference dashboard
Must support:
- Participating administrative units.
- Leadership.
- Committees.
- Programmes.
- Organisational participation.
- Financial summaries.
- Reporting.

## 11.5 Inheritance / repeated structures
District and Conference levels must use equivalent role-based and dashboard structures for:
- main church functions,
- organisations.

District can:
- oversee Circuits,
- run its own programmes.

Conference can:
- oversee Districts,
- run its own programmes.

All dashboard switching must respect scope.

---

# 12. PHASE 6 — ORGANISATIONAL MANAGEMENT

Support:
- UMYF.
- RRW.
- MUMC.
- MGSS.
- JSS.

Each organisation must have its own:

- Membership register.
- Leadership structure.
- Dashboard.
- Programmes.
- Activities.
- Attendance.
- Events.
- Budgets.
- Financial records.
- POS.
- Receipts.
- Reconciliation.
- Reporting.

Rules:
- Organisation leaders may manage only assigned organisations.
- A person in multiple organisations uses the same master member record.
- Organisation finances must remain within the organisation accounting scope.

---

# 13. PHASE 7 — CIRCUIT FINANCIAL POS

## 13.1 POS access
Provide POS access for:
- Church Administrator / Secretary.
- Finance Committee Members.

## 13.2 POS transaction fields
Support:
- Member selection.
- Income category.
- Amount received.
- Payment method.
- Transaction reference.
- Receipt generation.
- Receipt printing.
- Session totals.
- Session closure.

## 13.3 Payment methods
Support at minimum:
- Cash.
- Bank transfer.
- Mobile money.
- Other configured payment methods.

## 13.4 Currencies
Receipts and collections must support multiple currencies across payment methods.

---

# 14. CASHIER SESSION CONTROL

Each collection session must store:
- Session number.
- Cashier.
- Circuit or organisation.
- Opening date/time.
- Closing date/time.
- Transactions.
- Income category totals.
- Payment-method totals.
- Expected cash.
- Actual cash received.
- Cash denomination breakdown.
- Reconciliation status.
- Approval details.

Once submitted:
- ordinary editing must be locked.

No silent modification of approved financial records.

---

# 15. CHIEF RECORDING SECRETARY RECONCILIATION

Chief Recording Secretary must be able to:

1. View submitted cashier sessions.
2. Review transaction details.
3. Review income categories.
4. Review payment-method totals.
5. Review denomination breakdown.
6. Confirm actual cash received.
7. Approve or reject reconciliation.
8. Record discrepancies.
9. Record explanations.

On approval:
- mark handover received,
- close session,
- record approver identity,
- record timestamp,
- preserve audit history,
- permit a new independent session.

---

# 16. TREASURER FUNCTIONS

Treasurer must have access to:
- Approved collection sessions.
- Income reports.
- Expenditure reports.
- Bank balances.
- Cash balances.
- Deposit verification.
- Financial statements.
- Budget monitoring.
- Fund balances.
- Outstanding reconciliation reports.

---

# 17. PHASE 8 — ORGANISATION POS

Every configured organisation must have:
- independent POS,
- cashier sessions,
- receipts,
- reconciliation,
- reporting.

Organisation income must post within that organisation's accounting scope.

Organisation funds must **not** automatically become unrestricted Circuit income.

---

# 18. EXPENDITURE REQUEST WORKFLOW

## 18.1 General
All committee Chairperson dashboards must include:
- expenditure request form,
- quotation upload option.

## 18.2 Connectional Ministries approval order
Enforce exactly:
1. Ministry Coordinator.
2. Connectional Ministries Chairperson.
3. Finance Chairperson.
4. Lay Leader.
5. Treasurer.

## 18.3 Boards / administrative committees
Enforce:
1. Finance Chairperson.
2. Lay Leader.
3. Treasurer.

## 18.4 Organisations
Enforce:
1. Finance Chairperson.
2. President.
3. Treasurer.

## 18.5 Sections
Enforce:
1. Secretary.
2. Section Leader.
3. Treasurer.

Approval must be sequential.

The system must store:
- requester,
- request date,
- amount,
- purpose,
- budget/fund/cost center where applicable,
- quotation attachments,
- each approval decision,
- approver,
- approval timestamp,
- rejection comments,
- final status,
- audit trail.

---

# 19. PHASE 9 — CHART OF ACCOUNTS

Implement a hierarchical double-entry Chart of Accounts.

Use proposed classes:

- `10000` Assets
- `20000` Liabilities
- `30000` Fund balances / net assets
- `40000` Income
- `50000` Programme / direct costs
- `60000` Operating expenses
- `70000` Transfers
- `80000` Control / reconciliation accounts

---

# 20. ACCOUNTING DIMENSIONS

Each financial transaction must support:

- General Ledger Account.
- Fund.
- Cost Centre.
- Committee.
- Organisation.
- Circuit.
- Section.
- Payment Method.
- Transaction Reference.

Do not create unnecessary separate ledgers for every committee.

Use cost centres or equivalent dimensions to represent committee/ministry activity.

---

# 21. COMMITTEE / COST CENTRE STRUCTURE

Recognize:
- Board of Trustees.
- Finance Committee.
- Lay Leaders.
- SPR.
- Nominations.
- Connectional Ministries.

Connectional Ministries must support cost-center/dimension reporting for:
- Nurturing.
- Outreach.
- Witnessing.
- Prayer.
- Family.
- Statistics.
- History and Communication.
- Missions.
- Church and Society.
- Hospitality.
- Christian Education.
- Worship.
- Women.
- Youth.
- Children.
- Stewardship and Temperance.

---

# 22. INDEPENDENT SECTION ACCOUNTING

Each geographical section must have:

- Independent financial team.
- Section Treasurer.
- Independent Chart of Accounts.
- Income.
- Expenditure.
- POS.
- Receipts.
- Fund balances.
- Financial reports.
- Supporting documents.

Circuit leadership may have authorized read-only visibility.

Audit Committee:
- may inspect,
- may audit,
- must not have normal transaction-posting rights.

Sections must support bi-annual audits.

---

# 23. FINANCIAL CONTROLS

Implement:
- Double-entry bookkeeping.
- Balanced journal entries.
- Fund restrictions.
- Budget controls.
- Transaction references.
- Approval workflows.
- Bank reconciliation.
- Audit trails.
- Period closing.
- Reversals.
- Adjustments.

Trust/ring-fenced funds must remain separate from unrestricted funds.

All financial posting must be atomic.

Approved transactions must not be silently editable.

Corrections should use controlled reversal/adjustment mechanisms.

---

# 24. DATABASE / BACKEND MODEL

Inspect current schema first.

System must support relationships equivalent to:

- Conference -> Districts.
- District -> Circuits.
- Circuit -> Church Secretary.
- Circuit -> Membership.
- Circuit -> Sections.
- Circuit -> Committees.
- Circuit -> Organisations.
- Member -> Multiple Organisations.
- Member -> Multiple Leadership Appointments.
- Leadership Appointment -> Position.
- Leadership Appointment -> Committee or Organisation.
- Leadership Appointment -> Term.
- User Account -> Member Record.
- User -> Multiple Role Assignments.
- Role Assignment -> Organisational Scope.
- Role Assignment -> Permission Set.
- Cashier -> Collection Sessions.
- Collection Session -> Transactions.
- Collection Session -> Reconciliation.
- Transaction -> General Ledger Entries.
- Transaction -> Fund and Cost Centre.

Require:
- foreign keys,
- unique constraints,
- transactional integrity,
- audit logging.

Do not force these exact table names if the existing database already has valid equivalents. Map existing entities first and migrate safely.

---

# 25. SECURITY / DATA PROTECTION

Verify and test:

- RBAC.
- Scope-based access.
- Organisation isolation.
- Committee isolation.
- Section financial isolation.
- Approval segregation.
- Secure authentication.
- Audit logging.
- Controlled role preview.
- Personal-data restrictions.

Members may access their own personal information.

Other users may access personal data only where authorized.

Test attempted unauthorized access through:
- direct URLs,
- altered IDs,
- API calls,
- forged payloads,
- cross-organisation IDs,
- cross-Circuit IDs,
- cross-District IDs,
- cross-Conference IDs.

Sensitive actions must be traceable.

---

# 26. REPORTING

Preserve existing reports.

Expand reporting to support:

- Conference.
- District.
- Circuit.
- Organisation.
- Committee.
- Section.
- Membership status.
- Leadership appointments.
- Leadership terms.
- Income.
- Expenditure.
- Funds.
- Cashier sessions.
- Reconciliation.
- Financial periods.

Required reports include:

## 26.1 Circuit leadership register
Generated from active/historical leadership assignments.

## 26.2 Membership register
Filter/group by:
- section,
- organisation.

## 26.3 Profile completion report
Show members who have not completed My Account information.

---

# 27. IMPLEMENTATION ORDER

Follow this sequence unless an existing architectural dependency makes a minor reordering necessary.

## Phase 1
Existing System Audit and Access Architecture
- roles,
- permissions,
- login/user creation,
- role assignments,
- dashboard preview,
- staging accounts.

## Phase 2
Circuit Registration and Onboarding
- Circuit registration,
- District/Conference relationships,
- Secretary assignment,
- onboarding dashboard.

## Phase 3
Membership
- CSV template,
- import,
- validation,
- duplicate detection,
- member records,
- My Account,
- profile completion.

## Phase 4
Leadership
- position catalogue,
- CSV template,
- member matching,
- appointments,
- terms,
- role allocation,
- permission allocation,
- leadership registers.

## Phase 5
Administrative Dashboards
- Conference,
- District,
- Circuit,
- Mini-Conference,
- switching.

## Phase 6
Organisations
- dashboards,
- membership,
- leadership,
- programmes,
- events,
- permissions.

## Phase 7
Circuit Finance POS
- POS,
- cashiers,
- sessions,
- receipts,
- reconciliation,
- Treasurer oversight.

## Phase 8
Organisation POS
- organisation POS,
- sessions,
- reconciliation,
- reporting.

## Phase 9
Chart of Accounts
- classifications,
- cost centres,
- funds,
- organisations,
- sections,
- double-entry,
- financial reporting.

## Phase 10
Testing and Production Readiness
- end-to-end tests,
- security tests,
- import tests,
- financial reconciliation tests,
- reports,
- migration verification,
- production deployment.

---

# 28. MANDATORY ACCEPTANCE TESTS

The AI agent must implement automated tests where practical and record manual test evidence where automation is not practical.

## Test A — Circuit registration
1. Register Circuit.
2. Select Parent District.
3. Select Parent Conference.
4. Enter location.
5. Assign Church Secretary.
6. Verify hierarchy.

PASS only if invalid hierarchy combinations are rejected.

## Test B — Membership import
1. Login as Secretary.
2. Download CSV.
3. Upload completed list.
4. Verify validation.
5. Correct invalid rows.
6. Complete import.
7. Verify register.
8. Verify section assignments.
9. Verify organisation assignments.
10. Verify no duplicate members.

## Test C — Member account
1. Activate account.
2. Login to My Account.
3. Complete next-of-kin.
4. Complete relationship information.
5. Complete additional information.
6. Verify profile completion.
7. Verify unauthorized users cannot access private details.

## Test D — Leadership import
1. Download leadership template.
2. Assign existing members.
3. Upload.
4. Verify member matching.
5. Correct unmatched rows.
6. Confirm import.
7. Verify leadership register.
8. Verify role/dashboard permissions.

## Test E — Multiple appointments
1. Assign one member multiple positions.
2. Verify only one member record.
3. Verify all appointments.
4. Verify all authorized dashboards/contexts.
5. Verify no unauthorized dashboard access.

## Test F — Role access
Independently test:
- Pastor.
- Lay Leader.
- Treasurer.
- Finance role.
- Chief Recording Secretary.
- Other major roles.

For every role test:
- visible navigation,
- hidden navigation,
- API access,
- create/edit permissions,
- approval capability,
- scope restrictions.

## Test G — Dashboard preview
1. Login Super Admin.
2. Preview major dashboards.
3. Verify correct UI.
4. Verify preview cannot bypass financial controls.

## Test H — POS and reconciliation
1. Record contributions.
2. Issue receipts.
3. Close session.
4. Submit session.
5. Reconcile as Chief Recording Secretary.
6. Approve handover.
7. Verify approved session locked.
8. Verify audit log.

## Test I — Organisation isolation
Verify each organisation can access:
- own membership,
- own leadership,
- own POS,
- own finances,

while being blocked from unauthorized access to other organisations.

## Test J — Administrative hierarchy
Verify:
- Conference views.
- District views.
- Circuit views.
- Mini-Conference views.
- Reporting by hierarchy.
- Correct scope inheritance.

## Test K — Independent section accounting
Verify:
- section has own accounts,
- section financial team can transact,
- authorized Circuit oversight is read-only where specified,
- Audit Committee can audit but not post transactions.

## Test L — Accounting integrity
Verify:
- journals balance,
- fund balances reconcile,
- financial statements reconcile,
- consolidated reports reconcile,
- reversal/adjustment behavior,
- period close protections.

---

# 29. ADDITIONAL REGRESSION TESTS REQUIRED

Because this is a live system, also test:

- Existing users can still log in.
- Existing members remain intact.
- Existing IDs are not unnecessarily changed.
- Existing receipts remain available.
- Existing financial transactions reconcile.
- Existing reports still work.
- Existing integrations still work.
- Existing roles are migrated rather than duplicated where possible.
- Existing organisation/committee records are reused.
- Existing finance data retains original history.
- No migration creates duplicate members.
- No migration creates duplicate accounts.
- No migration reassigns funds to the wrong scope.
- No migration removes old leadership history.
- No migration grants broader permissions than before without explicit requirement.

---

# 30. DATA MIGRATION STRATEGY

For every schema/data change:

1. Inspect current data.
2. Create mapping from existing model to target model.
3. Back up.
4. Create idempotent migration where possible.
5. Run migration on staging clone.
6. Compare record counts before/after.
7. Check orphan records.
8. Check duplicate records.
9. Check foreign-key failures.
10. Verify financial totals before/after.
11. Verify role assignments before/after.
12. Verify user/member mapping.
13. Verify rollback path.
14. Deploy only after acceptance tests pass.

Never rewrite historical financial data simply to make it fit a new model unless an explicit migration rule has been defined.

---

# 31. AI AGENT WORKING METHOD

For every phase, the agent must use this workflow:

## Step 1 — Inspect
Identify all relevant:
- routes,
- pages,
- components,
- controllers,
- services,
- APIs,
- models,
- migrations,
- DB tables,
- tests.

## Step 2 — Map
Create a concise current-state map.

## Step 3 — Compare
Compare against this specification.

## Step 4 — Plan
List exact code/database changes.

## Step 5 — Implement
Make the smallest safe change that achieves compliance.

## Step 6 — Test
Run:
- unit tests,
- integration tests,
- authorization tests,
- workflow tests,
- migration tests.

## Step 7 — Verify UI and backend
A feature is not complete if only the UI exists.

Verify:
- backend behavior,
- database persistence,
- API authorization,
- scope filtering,
- audit logs.

## Step 8 — Record result
Update compliance matrix:
- PASS,
- PARTIAL,
- MISSING,
- INCORRECT,
- FIXED.

Do not mark FIXED without test evidence.

---

# 32. REQUIRED OUTPUTS FROM THE AI AGENT

The AI agent should maintain these files during the project:

## `ECCLESIA_COMPLIANCE_MATRIX.md`
Every specification requirement with status.

## `ECCLESIA_GAP_REPORT.md`
Detailed gaps found before implementation.

## `ECCLESIA_DATA_MODEL.md`
Actual current schema mapped to required relationships.

## `ECCLESIA_PERMISSION_MATRIX.md`
For each role:
- scope,
- view,
- create,
- edit,
- approve,
- reconcile,
- post,
- reverse,
- report,
- administer.

## `ECCLESIA_MIGRATION_PLAN.md`
All migrations and data-mapping decisions.

## `ECCLESIA_TEST_REPORT.md`
Acceptance and regression tests with pass/fail evidence.

## `ECCLESIA_CHANGELOG.md`
Every significant correction made.

---

# 33. PERMISSION MATRIX MUST BE EXPLICIT

Do not rely on role names alone.

For every role define permissions at action level.

At minimum include:

- View.
- Create.
- Edit.
- Delete where allowed.
- Submit.
- Approve.
- Reject.
- Reconcile.
- Post transaction.
- Reverse transaction.
- Close period.
- Export.
- Print.
- Manage users.
- Assign roles.
- Assign leadership.
- View personal information.
- View financial information.
- Manage configuration.

Also include scope:
- Own record.
- Assigned section.
- Assigned organisation.
- Assigned committee.
- Circuit.
- District.
- Conference.
- Mini-Conference.
- Global/Super Admin.

---

# 34. CRITICAL ARCHITECTURAL PRINCIPLES

The corrected system must satisfy all of these:

1. **One person = one member identity.**
2. **One user account may have multiple roles.**
3. **Leadership appointment is not the same thing as unrestricted access.**
4. **Permissions are determined by role + scope.**
5. **Organisation finances remain isolated.**
6. **Section finances remain isolated.**
7. **Historical leadership is never erased.**
8. **Approved finance records are immutable through ordinary edit flows.**
9. **Corrections use controlled audit-safe mechanisms.**
10. **All financial posting is double-entry and atomic.**
11. **All sensitive actions are traceable.**
12. **Parent hierarchy is validated.**
13. **Membership import does not create duplicates.**
14. **Leadership import does not create people.**
15. **Dashboards reflect real authorization, not just hidden menu items.**
16. **API security matches frontend security.**
17. **Existing production data must survive implementation.**
18. **Reports must reconcile with transactional data.**
19. **Configurable church positions should not require source changes.**
20. **The platform must work as one integrated system from onboarding to reporting.**

---

# 35. SPECIFICATION AMBIGUITIES — DO NOT INVENT

Where the source specification is incomplete or internally inconsistent, the agent must not silently invent rules.

Known examples:
- Some leadership numbering is duplicated/inconsistent.
- The JSS organisation leadership subsection is incomplete.
- Some role naming varies between Finance Secretary / Finance Committee / Administrator POS terminology.
- Some Church/Circuit terminology is inconsistent.

In these cases:

1. Preserve existing valid production behavior if it does not conflict with an explicit requirement.
2. Use configurable entities instead of hard-coding assumptions.
3. Record the ambiguity in `ECCLESIA_GAP_REPORT.md`.
4. Do not fabricate missing church governance rules.
5. Implement only what is explicitly supported by the approved specification.

---

# 36. DEFINITION OF DONE

The project is only complete when all of the following are true:

- A Circuit can be registered with correct District, Conference, location, and Secretary.
- Secretary can upload membership CSV.
- Members are created without duplication.
- Members can complete My Account.
- Secretary can upload leadership CSV.
- Leadership references existing members.
- Leadership catalogue is configurable.
- Leadership appointments assign proper permissions.
- Role-specific dashboards work.
- Dashboard preview works safely.
- Conference dashboard works.
- District dashboard works.
- Circuit dashboard works.
- Mini-Conference dashboard works.
- Organisations have independent operational and financial capabilities.
- Circuit POS works.
- Organisation POS works.
- Receipts work.
- Cashier sessions work.
- Reconciliation works.
- Treasurer oversight works.
- Expenditure approval workflows work in specified order.
- Chart of Accounts works.
- Double-entry works.
- Committee/cost-centre dimensions work.
- Independent section accounting works.
- Fund restrictions work.
- Bank reconciliation works.
- Audit trails work.
- Reports work.
- Existing reports remain intact.
- Existing production data remains intact.
- Existing integrations remain intact.
- All mandatory acceptance tests pass.
- Security tests pass.
- Migration verification passes.
- Financial balances reconcile before and after migration.

---

# 37. FINAL INSTRUCTION TO THE AI CODING AGENT

Treat the existing Ecclesia application as a live system that must be corrected, not replaced.

Do not blindly rewrite modules that already work.

Do not implement requirements as isolated screens.

Start with a complete audit.

Map every current feature to the target specification.

Correct gaps systematically.

Use the existing member record as the core people identity.

Make leadership appointments drive scoped permissions.

Keep organisations, sections, committees and administrative levels correctly isolated.

Protect production data.

Protect financial integrity.

Require test evidence before marking any requirement complete.

The final application must behave as one integrated church management system from:

`Circuit Registration`
through
`Membership`
through
`Leadership`
through
`Role-Based Access`
through
`Organisations`
through
`Finance`
through
`Accounting`
through
`Reporting`.

The final compliance target is not "close enough."

**The target is complete functional compliance with the Ecclesia UMC Management System specification.**
