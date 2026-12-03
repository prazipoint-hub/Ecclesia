import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Landmark } from 'lucide-react';
import { MainLayout } from '@/components/Layout/MainLayout';
import { useAuthStore } from '@/stores/authStore';
import { apiClient } from '@/utils/api';
import { getApiErrorMessage } from '@/utils/apiError';

type Organization = { id: string; name: string; shortName: string; organizationType: string; status: string; memberCount?: number };

/** Entry point for the five church organisations. Finance links remain tied to
 * the organisation id returned by the API; an altered URL cannot broaden access. */
export const OrganizationFinanceHubPage = () => {
  const churchId = useAuthStore((state) => state.user?.churchId);
  const [items, setItems] = useState<Organization[]>([]);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!churchId) return;
    apiClient.get<{ organizations: Organization[] }>('/api/v2/organizations', { params: { churchId, take: 200 } })
      .then(({ data }) => setItems(data.organizations ?? []))
      .catch((cause) => setError(getApiErrorMessage(cause, 'Organisations could not be loaded.')));
  }, [churchId]);
  return <MainLayout><main className="app-page"><header><p className="page-eyebrow">Organisations</p><h1 className="mt-2 text-2xl font-medium text-gray-950">Organisation workspaces</h1><p className="mt-2 text-gray-600">Open UMYF, RRW, MUMC, MGSS or JSS only in the organisation you are authorised to operate.</p></header>{!churchId ? <p className="rounded-md border border-amber-200 bg-amber-50 p-5 text-amber-900">Choose a church workspace to manage its organisations.</p> : error ? <p role="alert" className="rounded-md border border-red-200 bg-red-50 p-5 text-red-800">{error}</p> : <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{items.map((organization) => <article key={organization.id} className="rounded-card border border-gray-300 bg-white p-5 shadow-card"><div className="flex items-start justify-between gap-3"><span className="rounded-md bg-primary-50 p-2.5 text-primary-700"><Landmark className="h-5 w-5" /></span><span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-600">{organization.status}</span></div><h2 className="mt-4 text-lg font-medium text-gray-900">{organization.name}</h2><p className="mt-1 text-sm text-gray-500">{organization.organizationType} · {organization.memberCount ?? 0} members</p><Link className="mt-5 inline-flex h-9 items-center rounded-md bg-primary-600 px-3 text-sm font-medium text-white shadow-sm hover:bg-primary-700" to={`/organizations/${organization.id}`}>Open workspace</Link></article>)}{!items.length && <p className="text-sm text-gray-500">No organisations are configured for this church yet.</p>}</div>}</main></MainLayout>;
};
