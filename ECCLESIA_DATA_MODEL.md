# Ecclesia current data-model map

| Required relationship | Current model / implementation | Status |
|---|---|---|
| Conference → District → Circuit | `Conference`, `District.conferenceId`, `Circuit.districtId` | Present; Mini-Conference absent. |
| Circuit → Church Secretary | Circuit bootstrap plus `Invitation` scoped grant | Present, with reuse/linking constraints to audit. |
| Circuit → people and local units | Circuit → `Church` → `Member`, `Section`, `Organization`, `Committee` | Present. |
| Person → many organisations | `OrganizationMembership` | Present. |
| Person → many appointments | `Appointment.memberId` and legacy leadership entities | Present but duplicated source of truth. |
| Appointment → position, scope and term | `PositionDefinition`, `Appointment`, derived `ScopedRoleAssignment` | Present. |
| User → member and many roles/scopes | `User.memberId`, `ScopedRoleAssignment` | Present. |
| Cashier → session → receipts/reconciliation | `CashSession`, `Receipt`, review/deposit services | Present but not all receipt paths participate. |
| Transaction → journal, fund, cost centre | `JournalEntry`/lines and finance models | Partial; dimension/currency enforcement needs completion. |
| Auditability | `AuditLog` and service audit writes | Partial cross-scope attribution review required. |

Schema authority: [prisma/schema.prisma](/home/josh/WebstormProjects/Ecclesia/prisma/schema.prisma).
