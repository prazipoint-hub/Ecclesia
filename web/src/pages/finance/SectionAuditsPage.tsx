import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { MainLayout } from '@/components/Layout/MainLayout';
import { PageHeader } from '@/components/common/PageHeader';
import { FormField } from '@/components/forms/FormField';
import { FormTextarea } from '@/components/forms/FormTextarea';
import { FormSelect } from '@/components/forms/FormSelect';
import { EmptyBlock, ErrorBlock, LoadingBlock, card, primaryBtn, secondaryBtn } from '@/pages/account/shared';
import { NoAccess } from '@/pages/admin/adminShared';
import { apiClient } from '@/utils/api';
import { getApiErrorMessage } from '@/utils/apiError';
import { useAuthStore } from '@/stores/authStore';

interface AuditFinding { id: string; title: string; description: string; severity: string; owner: string | null; raisedAt: string; dueDate: string | null; managementResponse: string | null; status: string; remediationNotes: string | null; completedAt: string | null }
interface AuditCycle { id: string; cycle: number; periodStart: string; periodEnd: string; status: string; findings: string | null; evidence: string[] | null; checklist: Array<{ label: string; complete: boolean }> | null; auditFindings: AuditFinding[]; completedAt: string | null }
const DEFAULT_CHECKLIST = ['Receipts reviewed', 'Cash reconciliation checked', 'Bank reconciliation reviewed', 'Expenditure evidence checked', 'Restricted funds checked', 'Budgets checked'].map((label) => ({ label, complete: false }));

export const SectionAuditsPage = () => {
  const { sectionId = '' } = useParams();
  const permissions = useAuthStore((state) => state.user?.permissions ?? []);
  const canView = permissions.includes('section_audit:view');
  const canManage = permissions.includes('section_audit:manage');
  const qc = useQueryClient();
  const [periodStart, setPeriodStart] = useState('');
  const [periodEnd, setPeriodEnd] = useState('');
  const [evidence, setEvidence] = useState('');
  const [findings, setFindings] = useState<Record<string, string>>({});
  const [drafts, setDrafts] = useState<Record<string, { title: string; description: string; severity: string; owner: string; dueDate: string }>>({});
  const [responses, setResponses] = useState<Record<string, { managementResponse: string; remediationNotes: string; status: string }>>({});
  const key = ['section-audits', sectionId];
  const list = useQuery({ queryKey: key, enabled: canView && Boolean(sectionId), queryFn: async () => (await apiClient.get<AuditCycle[]>(`/api/v2/sections/${sectionId}/finance/audits`)).data });
  const refresh = () => void qc.invalidateQueries({ queryKey: key });
  const start = useMutation({ mutationFn: () => apiClient.post(`/api/v2/sections/${sectionId}/finance/audits`, { periodStart, periodEnd, evidence: evidence.split('\n').map((line) => line.trim()).filter(Boolean), checklist: DEFAULT_CHECKLIST }), onSuccess: () => { setPeriodStart(''); setPeriodEnd(''); setEvidence(''); refresh(); } });
  const complete = useMutation({ mutationFn: ({ id, approve }: { id: string; approve: boolean }) => apiClient.post(`/api/v2/sections/${sectionId}/finance/audits/${id}/complete`, { findings: findings[id]?.trim() || undefined, approve }), onSuccess: refresh });
  const addFinding = useMutation({ mutationFn: ({ auditId, draft }: { auditId: string; draft: { title: string; description: string; severity: string; owner: string; dueDate: string } }) => apiClient.post(`/api/v2/sections/${sectionId}/finance/audits/${auditId}/findings`, { ...draft, owner: draft.owner || undefined, dueDate: draft.dueDate || undefined }), onSuccess: (_data, variables) => { setDrafts({ ...drafts, [variables.auditId]: { title: '', description: '', severity: 'MEDIUM', owner: '', dueDate: '' } }); refresh(); } });
  const updateFinding = useMutation({ mutationFn: ({ auditId, findingId, value }: { auditId: string; findingId: string; value: { managementResponse: string; remediationNotes: string; status: string } }) => apiClient.put(`/api/v2/sections/${sectionId}/finance/audits/${auditId}/findings/${findingId}`, value), onSuccess: refresh });
  if (!canView) return <MainLayout><NoAccess permission="section_audit:view" /></MainLayout>;
  return <MainLayout><main className="app-page">
    <PageHeader title="Section audit workpapers" description="Run the half-year checklist, retain evidence, assign findings and track management remediation." actions={<div className="flex gap-2"><button type="button" className={`${secondaryBtn} print:hidden`} onClick={() => window.print()}>Print audit pack</button><Link className={secondaryBtn} to={`/sections/${sectionId}/finance`}>Finance workspace</Link></div>} />
    {canManage && <form className={`${card} space-y-4`} onSubmit={(event) => { event.preventDefault(); start.mutate(); }}>
      <h2 className="font-semibold text-gray-900">Start an audit cycle</h2>
      <div className="grid gap-3 sm:grid-cols-2"><FormField required type="date" label="Period start" value={periodStart} onChange={(e) => setPeriodStart(e.target.value)} /><FormField required type="date" label="Period end" value={periodEnd} onChange={(e) => setPeriodEnd(e.target.value)} /></div>
      <FormTextarea label="Evidence references (one per line)" value={evidence} onChange={(e) => setEvidence(e.target.value)} />
      {start.error && <p role="alert" className="text-sm text-red-700">{getApiErrorMessage(start.error)}</p>}
      <button className={primaryBtn} disabled={!periodStart || !periodEnd || start.isPending}>Start audit</button>
    </form>}
    {list.isLoading ? <LoadingBlock /> : list.error ? <ErrorBlock error={list.error} onRetry={() => list.refetch()} /> : !list.data?.length ? <EmptyBlock message="No audit cycles yet." /> : <ul className="space-y-3">{list.data.map((audit) => <li key={audit.id} className={`${card} space-y-3`}>
      <div className="flex flex-wrap justify-between gap-3"><div><h2 className="font-semibold text-gray-900">Cycle {audit.cycle}</h2><p className="text-sm text-gray-600">{audit.periodStart.slice(0, 10)} to {audit.periodEnd.slice(0, 10)}</p></div><span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold">{audit.status}</span></div>
      {audit.findings && <p className="rounded-lg bg-gray-50 p-3 text-sm text-gray-700">{audit.findings}</p>}
      {audit.evidence?.length ? <ul className="list-disc pl-5 text-sm text-gray-600">{audit.evidence.map((item) => <li key={item}>{item}</li>)}</ul> : null}
      <div><h3 className="text-sm font-semibold text-gray-900">Checklist</h3><ul className="mt-2 grid gap-2 sm:grid-cols-2">{(audit.checklist ?? DEFAULT_CHECKLIST).map((item) => <li key={item.label} className="flex items-center gap-2 rounded-lg border border-gray-200 p-2 text-sm"><span className={`h-2.5 w-2.5 rounded-full ${item.complete ? 'bg-green-500' : 'bg-gray-300'}`} />{item.label}</li>)}</ul></div>
      <div><h3 className="text-sm font-semibold text-gray-900">Findings and remediation</h3>{!audit.auditFindings.length ? <p className="mt-2 text-sm text-gray-500">No findings raised.</p> : <ul className="mt-2 space-y-3">{audit.auditFindings.map((finding) => { const response = responses[finding.id] ?? { managementResponse: finding.managementResponse ?? '', remediationNotes: finding.remediationNotes ?? '', status: finding.status }; return <li key={finding.id} className="rounded-xl border border-gray-200 p-4"><div className="flex flex-wrap justify-between gap-2"><div><p className="font-semibold text-gray-900">{finding.title}</p><p className="mt-1 text-sm text-gray-600">{finding.description}</p></div><span className="h-fit rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-900">{finding.severity} · {finding.status.replace(/_/g, ' ')}</span></div><dl className="mt-3 grid gap-2 text-xs text-gray-500 sm:grid-cols-3"><div><dt>Owner</dt><dd className="font-medium text-gray-800">{finding.owner || 'Unassigned'}</dd></div><div><dt>Raised</dt><dd className="font-medium text-gray-800">{finding.raisedAt.slice(0, 10)}</dd></div><div><dt>Due</dt><dd className="font-medium text-gray-800">{finding.dueDate?.slice(0, 10) || 'Not set'}</dd></div></dl>{canManage && <div className="mt-3 grid gap-2"><FormTextarea label="Management response" value={response.managementResponse} onChange={(event) => setResponses({ ...responses, [finding.id]: { ...response, managementResponse: event.target.value } })} /><FormTextarea label="Remediation notes" value={response.remediationNotes} onChange={(event) => setResponses({ ...responses, [finding.id]: { ...response, remediationNotes: event.target.value } })} /><FormSelect label="Status" value={response.status} options={['OPEN', 'IN_PROGRESS', 'RESOLVED', 'ACCEPTED'].map((value) => ({ value, label: value.replace(/_/g, ' ') }))} onChange={(event) => setResponses({ ...responses, [finding.id]: { ...response, status: event.target.value } })} /><button type="button" className={secondaryBtn} disabled={updateFinding.isPending} onClick={() => updateFinding.mutate({ auditId: audit.id, findingId: finding.id, value: response })}>Save remediation</button></div>}</li>; })}</ul>}</div>
      {canManage && (() => { const draft = drafts[audit.id] ?? { title: '', description: '', severity: 'MEDIUM', owner: '', dueDate: '' }; return <div className="rounded-xl border border-dashed border-gray-300 p-4"><h3 className="font-semibold text-gray-900">Raise a finding</h3><div className="mt-3 grid gap-3 sm:grid-cols-2"><FormField label="Title" value={draft.title} onChange={(event) => setDrafts({ ...drafts, [audit.id]: { ...draft, title: event.target.value } })} /><FormSelect label="Severity" value={draft.severity} options={['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((value) => ({ value, label: value }))} onChange={(event) => setDrafts({ ...drafts, [audit.id]: { ...draft, severity: event.target.value } })} /><FormField label="Owner" value={draft.owner} onChange={(event) => setDrafts({ ...drafts, [audit.id]: { ...draft, owner: event.target.value } })} /><FormField type="date" label="Due date" value={draft.dueDate} onChange={(event) => setDrafts({ ...drafts, [audit.id]: { ...draft, dueDate: event.target.value } })} /></div><FormTextarea label="Description" value={draft.description} onChange={(event) => setDrafts({ ...drafts, [audit.id]: { ...draft, description: event.target.value } })} /><button type="button" className={`${primaryBtn} mt-3`} disabled={draft.title.trim().length < 3 || draft.description.trim().length < 5 || addFinding.isPending} onClick={() => addFinding.mutate({ auditId: audit.id, draft })}>Add finding</button></div>; })()}
      {canManage && audit.status === 'OPEN' && <div className="space-y-2"><FormTextarea label="Findings" value={findings[audit.id] ?? ''} onChange={(e) => setFindings({ ...findings, [audit.id]: e.target.value })} /><div className="flex gap-2"><button type="button" className={secondaryBtn} disabled={complete.isPending} onClick={() => complete.mutate({ id: audit.id, approve: false })}>Complete</button><button type="button" className={primaryBtn} disabled={complete.isPending} onClick={() => complete.mutate({ id: audit.id, approve: true })}>Complete and approve</button></div></div>}
    </li>)}</ul>}
    {complete.error && <p role="alert" className="text-sm text-red-700">{getApiErrorMessage(complete.error)}</p>}
  </main></MainLayout>;
};
