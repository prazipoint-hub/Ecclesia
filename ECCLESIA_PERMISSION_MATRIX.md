# Ecclesia permission matrix (audit baseline)

Permissions must be evaluated as **role assignment + active scope + requested action**, never role name alone. Existing scoped assignments support start/end/revocation; preview contexts are read-only.

| Actor/context | View | Create/edit | Approve/reconcile/post | Administer | Required scope |
|---|---:|---:|---:|---:|---|
| Super Administrator | Yes | Yes | Only with an actual permitted assignment; preview cannot transact | Yes | Global |
| Church Secretary | Circuit onboarding/imports | Assigned records only | No implied finance approval | No | Circuit |
| Pastor / Lay Leader | Role dashboard and authorised operational records | As explicit permission grants | As explicit policy allows | No | Appointment scope |
| Treasurer | Approved sessions, balances, reports | Financial operations granted | Deposit/finance actions with segregation | No | Assigned financial scope |
| Chief Recording Secretary | Submitted sessions | Reconciliation records | Reconcile; cannot self-review | No | Assigned financial scope |
| Finance Chair / committee member | Assigned financial data | Requests/entries as granted | Sequential approvals only | No | Committee/organisation/circuit scope |
| Organisation leader | Assigned organisation | Assigned organisation | Only explicit financial/approval permissions | No | Organisation |
| Section financial team | Assigned section | Section records | Explicit posting/approval; Circuit oversight is read-only | No | Section |
| Audit Committee | Audit evidence/reports | No ordinary posting | Audit/review only | No | Assigned scope |

Required verification: direct URL, forged body, altered IDs and cross-scope requests must all be denied server-side.
