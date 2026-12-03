import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MainLayout } from '@/components/Layout/MainLayout';
import { Modal } from '@/components/forms/Modal';
import { ErrorBlock, LoadingBlock, formatDate, primaryBtn, secondaryBtn, titleCase } from '@/pages/account/shared';
import { NoAccess } from '@/pages/admin/adminShared';
import { useAuthStore } from '@stores/authStore';
import { apiClient } from '@/utils/api';
import { can, fullName, type MemberDetail } from '@/types/people';
import { BackLink, Badge, FormError } from './peopleShared';
import { DetailItem, DetailList } from '@/components/common/DetailList';
import { Tabs } from '@/components/common/Tabs';
import { CalendarDays, Church, Mail, Pencil, Phone, UserRound } from 'lucide-react';
import { FormField } from '@/components/forms/FormField';
import { FormSelect } from '@/components/forms/FormSelect';

type MemberTab = 'overview' | 'family' | 'church' | 'organizations' | 'leadership' | 'attendance' | 'pastoral' | 'finance' | 'documents' | 'history';

export const MemberDetailPage = () => {
  const { id = '' } = useParams();
  const permissions = useAuthStore((s) => s.user?.permissions);
  const allowed = can(permissions, 'member:view');
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  const [editing, setEditing] = useState(false);
  const [edit, setEdit] = useState({ firstName: '', middleName: '', lastName: '', gender: 'OTHER', email: '', phone: '', address: '', membershipStatus: 'ACTIVE' });
  const [tab, setTab] = useState<MemberTab>('overview');

  const member = useQuery({
    queryKey: ['members', 'detail', id],
    enabled: allowed && Boolean(id),
    queryFn: async () => (await apiClient.get<MemberDetail>(`/api/v2/members/${id}`)).data,
  });

  const archived = Boolean(member.data?.archivedAt);
  const toggle = useMutation({
    mutationFn: async () => (await apiClient.put(`/api/v2/members/${id}/${archived ? 'restore' : 'archive'}`)).data,
    onSuccess: async () => {
      setConfirming(false);
      await queryClient.invalidateQueries({ queryKey: ['members'] });
    },
  });
  const save = useMutation({
    mutationFn: () => apiClient.put(`/api/v2/members/${id}`, { ...edit, middleName: edit.middleName || undefined, email: edit.email || undefined, phone: edit.phone || undefined, address: edit.address || undefined }),
    onSuccess: async () => { setEditing(false); await queryClient.invalidateQueries({ queryKey: ['members'] }); },
  });
  const openEdit = () => {
    if (!member.data) return;
    const value = member.data;
    setEdit({ firstName: value.firstName, middleName: value.middleName ?? '', lastName: value.lastName, gender: value.gender ?? 'OTHER', email: value.email ?? '', phone: value.phone ?? '', address: value.address ?? '', membershipStatus: value.membershipStatus });
    setEditing(true);
  };

  const m = member.data;
  const completeness = m ? Math.round(([m.email, m.phone, m.address, m.dateOfBirth, m.maritalStatus, m.section].filter(Boolean).length / 6) * 100) : 0;
  const tabItems: Array<{ value: MemberTab; label: string }> = [
    { value: 'overview', label: 'Overview' }, { value: 'family', label: 'Family' }, { value: 'church', label: 'Church' }, { value: 'organizations', label: 'Organisations' },
    ...(can(permissions, 'leadership:appointment:view') ? [{ value: 'leadership' as const, label: 'Leadership' }] : []),
    ...(can(permissions, 'attendance:view') || can(permissions, 'attendance:analytics:view') ? [{ value: 'attendance' as const, label: 'Attendance' }] : []),
    ...(can(permissions, 'pastoral:case:view') ? [{ value: 'pastoral' as const, label: 'Pastoral' }] : []),
    ...(can(permissions, 'finance:view') ? [{ value: 'finance' as const, label: 'Finance' }] : []),
    ...(can(permissions, 'document:view') ? [{ value: 'documents' as const, label: 'Documents' }] : []),
    { value: 'history', label: 'History' },
  ];
  return (
    <MainLayout>
      <div className="mx-auto max-w-5xl space-y-6">
        {!allowed ? (
          <NoAccess permission="member:view" />
        ) : member.isLoading ? (
          <LoadingBlock label="Loading member…" />
        ) : member.isError ? (
          <ErrorBlock error={member.error} onRetry={() => void member.refetch()} />
        ) : (
          m && (
            <>
              <section className="rounded-card border border-gray-300 bg-white p-5 shadow-card sm:p-6">
                <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-center gap-4">
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-primary-50 text-primary-700 ring-1 ring-primary-100"><UserRound className="h-7 w-7" /></div>
                    <div className="min-w-0">
                      <BackLink to="/members/search">Member directory</BackLink>
                      <h1 className="mt-1 truncate text-gray-950">{fullName(m)}</h1>
                      <div className="mt-2 flex flex-wrap items-center gap-2"><span className="financial-id">{m.membershipNumber}</span><Badge value={m.membershipStatus} /><span className="rounded-full bg-primary-50 px-2.5 py-1 text-xs font-semibold text-primary-800">Profile {completeness}%</span>{archived && <Badge value="INACTIVE" label={`Archived ${formatDate(m.archivedAt)}`} />}</div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">{can(permissions, 'member:update') && <button type="button" className={primaryBtn} onClick={openEdit}><Pencil className="h-4 w-4" />Edit Member</button>}{can(permissions, 'member:archive') && <button type="button" className={archived ? primaryBtn : secondaryBtn} onClick={() => setConfirming(true)}>{archived ? 'Restore member' : 'Archive member'}</button>}</div>
                </div>
                <div className="mt-5 grid gap-3 border-t border-gray-200 pt-4 sm:grid-cols-3">
                  <div className="flex items-center gap-2 text-sm text-gray-600"><Mail className="h-4 w-4 text-gray-400" /><span className="truncate">{m.email || 'No email recorded'}</span></div>
                  <div className="flex items-center gap-2 text-sm text-gray-600"><Phone className="h-4 w-4 text-gray-400" /><span>{m.phone || 'No phone recorded'}</span></div>
                  <div className="flex items-center gap-2 text-sm text-gray-600"><Church className="h-4 w-4 text-gray-400" /><span className="truncate">{m.church?.name || 'Church not recorded'}</span></div>
                </div>
              </section>
              <Tabs<MemberTab> label="Member record sections" value={tab} onChange={setTab} items={tabItems} />
              {tab === 'overview' && <section className="section-card"><h2 className="mb-5 text-base font-semibold">Personal and contact information</h2><DetailList><DetailItem label="Email">{m.email || '—'}</DetailItem><DetailItem label="Phone">{m.phone || '—'}</DetailItem><DetailItem label="Gender">{titleCase(m.gender)}</DetailItem><DetailItem label="Date of birth">{m.dateOfBirth ? formatDate(m.dateOfBirth) : '—'}</DetailItem><DetailItem label="Marital status">{m.maritalStatus ? titleCase(m.maritalStatus) : '—'}</DetailItem><DetailItem label="Address">{m.address || '—'}</DetailItem></DetailList></section>}
              {tab === 'family' && <section className="section-card"><h2 className="mb-5 text-base font-semibold">Family information</h2><DetailList><DetailItem label="Household">{m.family?.name ?? 'Not linked'}</DetailItem><DetailItem label="Household role">{m.isDependent ? 'Dependent member' : 'Primary / independent member'}</DetailItem><DetailItem label="Parent / guardian">{m.parentMember ? `${m.parentMember.firstName} ${m.parentMember.lastName}` : '—'}</DetailItem><DetailItem label="Dependants">{m.childMembers?.length ? m.childMembers.map((child) => `${child.firstName} ${child.lastName}`).join(', ') : '—'}</DetailItem><DetailItem label="Next of kin">{m.nextOfKin ? `${m.nextOfKin.name} · ${m.nextOfKin.relationship} · ${m.nextOfKin.phone}` : 'Not recorded'}</DetailItem><DetailItem label="Marital status">{m.maritalStatus ? titleCase(m.maritalStatus) : 'Not recorded'}</DetailItem></DetailList></section>}
              {tab === 'church' && <section className="section-card"><h2 className="mb-5 flex items-center gap-2 text-base font-semibold"><Church className="h-4 w-4 text-primary-700" />Church membership</h2><DetailList><DetailItem label="Church">{m.church?.name || '—'}</DetailItem><DetailItem label="Section">{m.section?.name || 'Not assigned'}</DetailItem><DetailItem label="Membership status">{titleCase(m.membershipStatus)}</DetailItem><DetailItem label="Member since">{formatDate(m.membershipDate)}</DetailItem><DetailItem label="Membership number" mono>{m.membershipNumber}</DetailItem></DetailList></section>}
              {tab === 'organizations' && <section className="section-card"><h2 className="mb-5 text-base font-semibold">Organisation memberships</h2>{m.organizationMemberships?.length ? <ul className="divide-y divide-gray-100">{m.organizationMemberships.map((item) => <li key={item.id} className="flex justify-between gap-3 py-3"><span className="font-medium">{item.organization.name}</span><span className="text-sm text-gray-500">{titleCase(item.status)} · joined {formatDate(item.joinedAt)}</span></li>)}</ul> : <p className="text-sm text-gray-500">No organisation memberships recorded.</p>}</section>}
              {tab === 'leadership' && <section className="section-card"><h2 className="text-base font-semibold">Leadership appointments</h2><p className="mt-2 text-sm text-gray-600">Open the person-centric leadership register to review current and previous terms.</p><a href={`/leadership/register?memberId=${m.id}`} className={`${secondaryBtn} mt-4 inline-flex`}>Open leadership record</a></section>}
              {tab === 'attendance' && <section className="section-card"><h2 className="text-base font-semibold">Attendance</h2><p className="mt-2 text-sm text-gray-600">Attendance remains sourced from event check-in records.</p><a href={`/events/analytics?memberId=${m.id}`} className={`${secondaryBtn} mt-4 inline-flex`}>View attendance analytics</a></section>}
              {tab === 'pastoral' && <section className="section-card"><h2 className="text-base font-semibold">Pastoral care</h2><p className="mt-2 text-sm text-gray-600">Confidential care indicators are available only to pastoral roles.</p><a href={`/pastoral/members/${m.id}`} className={`${secondaryBtn} mt-4 inline-flex`}>Open pastoral profile</a></section>}
              {tab === 'finance' && <section className="section-card"><h2 className="text-base font-semibold">Giving and receipts</h2><p className="mt-2 text-sm text-gray-600">Financial information is restricted to authorised finance roles.</p><a href={`/finance?memberId=${m.id}`} className={`${secondaryBtn} mt-4 inline-flex`}>Open finance records</a></section>}
              {tab === 'documents' && <section className="section-card"><h2 className="text-base font-semibold">Documents</h2><p className="mt-2 text-sm text-gray-600">Open scoped documents associated with this administrative record.</p><a href={`/documents?memberId=${m.id}`} className={`${secondaryBtn} mt-4 inline-flex`}>Open documents</a></section>}
              {tab === 'history' && <section className="section-card"><h2 className="mb-5 flex items-center gap-2 text-base font-semibold"><CalendarDays className="h-4 w-4 text-primary-700" />Record history</h2><ol className="space-y-4 border-l border-gray-200 pl-5 text-sm"><li className="relative"><span className="absolute -left-[25px] top-1 h-2 w-2 rounded-full bg-primary-600 ring-4 ring-primary-50" /><p className="font-semibold text-gray-900">Membership started</p><p className="mt-1 text-gray-500">{formatDate(m.membershipDate)}</p></li>{archived && <li className="relative"><span className="absolute -left-[25px] top-1 h-2 w-2 rounded-full bg-red-500 ring-4 ring-red-50" /><p className="font-semibold text-gray-900">Member archived</p><p className="mt-1 text-gray-500">{formatDate(m.archivedAt)}</p></li>}</ol></section>}
            </>
          )
        )}
      </div>
      <Modal
        open={confirming}
        title={archived ? 'Restore this member?' : 'Archive this member?'}
        onClose={() => setConfirming(false)}
        footer={
          <>
            <button type="button" className={secondaryBtn} onClick={() => setConfirming(false)}>Cancel</button>
            <button type="button" className={primaryBtn} disabled={toggle.isPending} onClick={() => toggle.mutate()}>
              {toggle.isPending ? 'Saving…' : archived ? 'Restore' : 'Archive'}
            </button>
          </>
        }
      >
        <p className="text-sm text-gray-700">
          {archived
            ? 'The member will appear in the directory and mailings again.'
            : 'Archived members are hidden from the directory and mailings, are signed out, and can no longer sign in. Their history is kept and you can restore them later.'}
        </p>
        <div className="mt-3"><FormError error={toggle.error} /></div>
      </Modal>
      <Modal open={editing} title="Edit Member" onClose={() => !save.isPending && setEditing(false)} footer={<><button type="button" className={secondaryBtn} onClick={() => setEditing(false)}>Cancel</button><button type="button" className={primaryBtn} disabled={save.isPending || !edit.firstName.trim() || !edit.lastName.trim()} onClick={() => save.mutate()}>{save.isPending ? 'Saving…' : 'Save changes'}</button></>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="First name" value={edit.firstName} onChange={(e) => setEdit({ ...edit, firstName: e.target.value })} required />
          <FormField label="Middle name" value={edit.middleName} onChange={(e) => setEdit({ ...edit, middleName: e.target.value })} />
          <FormField label="Last name" value={edit.lastName} onChange={(e) => setEdit({ ...edit, lastName: e.target.value })} required />
          <FormSelect label="Gender" value={edit.gender} options={['MALE', 'FEMALE', 'OTHER'].map((value) => ({ value, label: titleCase(value) }))} onChange={(e) => setEdit({ ...edit, gender: e.target.value })} />
          <FormField type="email" label="Email" value={edit.email} onChange={(e) => setEdit({ ...edit, email: e.target.value })} />
          <FormField label="Phone" value={edit.phone} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} />
          <FormField className="sm:col-span-2" label="Address" value={edit.address} onChange={(e) => setEdit({ ...edit, address: e.target.value })} />
          <FormSelect label="Membership status" value={edit.membershipStatus} options={['ACTIVE', 'INACTIVE', 'TRANSFERRED', 'DECEASED'].map((value) => ({ value, label: titleCase(value) }))} onChange={(e) => setEdit({ ...edit, membershipStatus: e.target.value })} />
        </div>
        <div className="mt-3"><FormError error={save.error} /></div>
      </Modal>
    </MainLayout>
  );
};
