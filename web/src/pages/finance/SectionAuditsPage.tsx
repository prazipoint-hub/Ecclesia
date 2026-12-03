import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { MainLayout } from '@/components/Layout/MainLayout';
import { PageHeader } from '@/components/common/PageHeader';
import { FormField } from '@/components/forms/FormField';
import { FormTextarea } from '@/components/forms/FormTextarea';
import { EmptyBlock, ErrorBlock, LoadingBlock, card, primaryBtn, secondaryBtn } from '@/pages/account/shared';
import { NoAccess } from '@/pages/admin/adminShared';
import { apiClient } from '@/utils/api';
import { getApiErrorMessage } from '@/utils/apiError';
import { useAuthStore } from '@/stores/authStore';

interface AuditCycle { id: string; cycle: number; periodStart: string; periodEnd: string; status: string; findings: string | null; evidence: string[] | null; completedAt: string | null }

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
  const key = ['section-audits', sectionId];
  const list = useQuery({ queryKey: key, enabled: canView && Boolean(sectionId), queryFn: async () => (await apiClient.get<AuditCycle[]>(`/api/v2/sections/${sectionId}/finance/audits`)).data });
  const refresh = () => void qc.invalidateQueries({ queryKey: key });
  const start = useMutation({ mutationFn: () => apiClient.post(`/api/v2/sections/${sectionId}/finance/audits`, { periodStart, periodEnd, evidence: evidence.split('\n').map((line) => line.trim()).filter(Boolean) }), onSuccess: () => { setPeriodStart(''); setPeriodEnd(''); setEvidence(''); refresh(); } });
  const complete = useMutation({ mutationFn: ({ id, approve }: { id: string; approve: boolean }) => apiClient.post(`/api/v2/sections/${sectionId}/finance/audits/${id}/complete`, { findings: findings[id]?.trim() || undefined, approve }), onSuccess: refresh });
  if (!canView) return <MainLayout><NoAccess permission="section_audit:view" /></MainLayout>;
  return <MainLayout><main className="app-page">
    <PageHeader title="Section audits" description="Run the persisted half-year audit cycle, retain evidence and record immutable findings." actions={<Link className={secondaryBtn} to={`/sections/${sectionId}/finance`}>Finance workspace</Link>} />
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
      {canManage && audit.status === 'OPEN' && <div className="space-y-2"><FormTextarea label="Findings" value={findings[audit.id] ?? ''} onChange={(e) => setFindings({ ...findings, [audit.id]: e.target.value })} /><div className="flex gap-2"><button type="button" className={secondaryBtn} disabled={complete.isPending} onClick={() => complete.mutate({ id: audit.id, approve: false })}>Complete</button><button type="button" className={primaryBtn} disabled={complete.isPending} onClick={() => complete.mutate({ id: audit.id, approve: true })}>Complete and approve</button></div></div>}
    </li>)}</ul>}
    {complete.error && <p role="alert" className="text-sm text-red-700">{getApiErrorMessage(complete.error)}</p>}
  </main></MainLayout>;
};
