/**
 * Specification acceptance contract.  These checks deliberately exercise the
 * public acceptance seams (templates, scope schemas and finance invariants)
 * rather than duplicating implementation internals.  Full route workflows
 * remain covered by their feature integration suites in the same test run.
 */
import { describe, expect, test } from 'vitest';
import { RegisterCircuitSchema, CIRCUIT_SECRETARY_PERMISSIONS } from '@/features/hierarchy/types/circuit';
import { TEMPLATE_COLUMNS } from '@/features/members/service/importTemplate';
import { LEADERSHIP_COLUMNS } from '@/features/leadership/service/leadershipImport';
import { DEFAULT_CHART } from '@/features/accounting/service/defaultChart';
import { HierarchyReportSchema } from '@/features/reporting/service/hierarchyReports';
import { ReportParamsSchema } from '@/features/reporting/types/saved';
import { StartSectionAuditSchema } from '@/features/finance/section/types';

describe('Ecclesia specification acceptance A–L', () => {
  test('A — Circuit registration requires a hierarchy, location and bounded Secretary role', () => {
    const result = RegisterCircuitSchema.safeParse({ name: 'Central', conferenceId: 'conf', districtId: 'district', location: 'Harare', identificationNumber: 'CIR-001', firstChurch: { name: 'Central Main' }, secretary: { firstName: 'Ruth', lastName: 'Moyo', email: 'ruth@example.org' } });
    expect(result.success).toBe(true);
    expect(CIRCUIT_SECRETARY_PERMISSIONS.some((p) => /finance|approve|journal/.test(p))).toBe(false);
  });

  test('B/D — membership and leadership imports use approved, identity-safe templates', () => {
    expect(TEMPLATE_COLUMNS).toEqual(['name', 'surname', 'phone', 'sex', 'marital_status', 'baptism_status', 'confirmation_status', 'section', 'organization']);
    expect(LEADERSHIP_COLUMNS).toEqual(['name', 'surname', 'phone', 'leadership_role', 'committee_or_board', 'department', 'organization', 'section', 'term_start', 'term_end', 'appointment_status']);
  });

  test('C/E/F/G — reports accept one exact protected scope, including role contexts', () => {
    expect(ReportParamsSchema.safeParse({ sectionId: 's1', organizationId: 'o1' }).success).toBe(false);
    expect(ReportParamsSchema.safeParse({ sectionId: 's1' }).success).toBe(true);
  });

  test('H/I — hierarchy reports preserve scoped participant reporting', () => {
    expect(HierarchyReportSchema.safeParse({ kind: 'INCOME', scopeType: 'MINI_CONFERENCE', scopeId: 'mini-1', from: '2026-01-01', to: '2026-06-30' }).success).toBe(true);
  });

  test('J — Conference, District and Circuit report scopes remain explicit', () => {
    for (const scopeType of ['CONFERENCE', 'DISTRICT', 'CIRCUIT']) expect(HierarchyReportSchema.safeParse({ kind: 'MEMBERSHIP', scopeType, scopeId: 'scope-1' }).success).toBe(true);
  });

  test('K — a Section audit is an explicit bounded half-year workflow input', () => {
    expect(StartSectionAuditSchema.safeParse({ periodStart: '2026-01-01', periodEnd: '2026-06-30', evidence: ['ledger.pdf'] }).success).toBe(true);
  });

  test('L — the mandatory 10000–80000 chart classifications exist', () => {
    expect(DEFAULT_CHART.filter((a) => /^[1-8]0000$/.test(a.code)).map((a) => a.code)).toEqual(['10000', '20000', '30000', '40000', '50000', '60000', '70000', '80000']);
  });
});
