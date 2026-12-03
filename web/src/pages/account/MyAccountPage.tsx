import { useQuery } from '@tanstack/react-query';
import { Bell, BellRing, Heart, Repeat, Target, Wallet, UserRound, Users, Contact } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { MainLayout } from '@/components/Layout/MainLayout';
import { apiClient } from '@/utils/api';
import type { GivingSummary, MyProfile, NotificationList } from '@/types/account';
import { PROFILE_KEY } from './MyProfilePage';
import { ErrorBlock, LoadingBlock, card, formatMoney, titleCase } from './shared';
import { PageHeader } from '@/components/common/PageHeader';
import type { ProfileCompletion } from '@/types/treasury';

const links: Array<{ to: string; label: string; description: string; icon: LucideIcon }> = [
  { to: '/my-account/profile', label: 'Profile', description: 'View and update your details', icon: UserRound },
  { to: '/my-account/completion', label: 'Photo, emergency & family details', description: 'Photo, next of kin, spouse details and dependants', icon: Contact },
  { to: '/my-account/giving', label: 'Giving', description: 'Receipts, totals and statements', icon: Wallet },
  { to: '/give', label: 'Give', description: 'Give your tithes and offerings online', icon: Heart },
  { to: '/my-account/pledges', label: 'Pledges', description: 'Goals you have committed to', icon: Target },
  { to: '/my-account/recurring', label: 'Recurring giving', description: 'Gifts on a schedule', icon: Repeat },
  { to: '/my-account/family', label: 'Family', description: 'Your household and relationships', icon: Users },
  { to: '/my-account/notifications', label: 'Notifications', description: 'Messages from your church', icon: Bell },
  { to: '/my-account/notification-preferences', label: 'Notification preferences', description: 'Choose how we contact you', icon: BellRing },
];

export const MyAccountPage = () => {
  const profile = useQuery({
    queryKey: PROFILE_KEY,
    queryFn: async () => (await apiClient.get<MyProfile>('/api/v2/me/profile')).data,
  });
  const summary = useQuery({
    queryKey: ['me', 'giving-summary', 'current'],
    queryFn: async () => (await apiClient.get<GivingSummary>('/api/v2/me/giving/summary')).data,
  });
  const notifications = useQuery({
    queryKey: ['me', 'notifications-count'],
    queryFn: async () =>
      (await apiClient.get<NotificationList>('/api/v2/me/notifications', { params: { page: 1, pageSize: 1 } })).data,
  });
  const completionQuery = useQuery({
    queryKey: ['me', 'profile-completion'],
    queryFn: async () => (await apiClient.get<ProfileCompletion>('/api/v2/me/profile-completion')).data,
  });

  const data = profile.data;
  const completion = completionQuery.data?.percent ?? 0;

  return (
    <MainLayout>
      <div className="mx-auto max-w-5xl space-y-6">
        <PageHeader title={data ? `Welcome, ${data.firstName}` : 'My account'} description="Manage your profile, church membership, family, giving and communication preferences." eyebrow="My account" />

        {profile.isLoading && <LoadingBlock label="Loading your account…" />}
        {profile.isError && <ErrorBlock error={profile.error} onRetry={() => profile.refetch()} />}

        <div className="grid gap-6 md:grid-cols-3">
          <section className={`${card} md:col-span-1`} aria-labelledby="summary-profile">
            <h2 id="summary-profile" className="text-sm font-medium uppercase tracking-wide text-gray-500">
              Membership
            </h2>
            {data ? (
              <div className="mt-3 space-y-1 text-sm text-gray-700">
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-primary-50 text-lg font-bold text-primary-700">{data.firstName.charAt(0)}{data.lastName.charAt(0)}</div>
                <p className="text-lg font-medium text-gray-900">
                  {data.firstName} {data.lastName}
                </p>
                <p>No. {data.membershipNumber}</p>
                <p>{titleCase(data.membershipStatus)}</p>
                <p>{data.church.name}</p>
                {data.section && <p>{data.section.name}</p>}
                <div className="pt-4">
                  <div className="flex items-center justify-between text-xs"><span className="font-semibold text-gray-600">Profile completion</span><span className="font-bold text-primary-700">{completion}%</span></div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-gray-100" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={completion}><span className="block h-full rounded-full bg-primary-600" style={{ width: `${completion}%` }} /></div>
                </div>
              </div>
            ) : (
              !profile.isError && <p className="mt-3 text-sm text-gray-500">—</p>
            )}
          </section>

          <section className={card} aria-labelledby="summary-giving">
            <h2 id="summary-giving" className="text-sm font-medium uppercase tracking-wide text-gray-500">
              {summary.data ? `Giving in ${summary.data.year}` : 'Giving this year'}
            </h2>
            {summary.isLoading && <LoadingBlock />}
            {summary.isError && <ErrorBlock error={summary.error} />}
            {summary.data &&
              (summary.data.totals.length === 0 ? (
                <p className="mt-3 text-sm text-gray-500">No giving recorded this year.</p>
              ) : (
                <ul className="mt-3 space-y-1">
                  {summary.data.totals.map((total) => (
                    <li key={total.currency} className="text-2xl font-medium text-gray-900">
                      {formatMoney(total.total, total.currency)}
                      <span className="ml-2 text-xs font-normal text-gray-500">
                        {total.count} {total.count === 1 ? 'receipt' : 'receipts'}
                      </span>
                    </li>
                  ))}
                </ul>
              ))}
          </section>

          <section className={card} aria-labelledby="summary-notifications">
            <h2 id="summary-notifications" className="text-sm font-medium uppercase tracking-wide text-gray-500">
              Notifications
            </h2>
            {notifications.isLoading && <LoadingBlock />}
            {notifications.isError && <ErrorBlock error={notifications.error} />}
            {notifications.data && (
              <p className="mt-3 text-2xl font-medium text-gray-900">
                {notifications.data.unreadCount}
                <span className="ml-2 text-sm font-normal text-gray-500">unread</span>
              </p>
            )}
          </section>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {links.map(({ to, label, description, icon: Icon }) => (
            <Link key={to} to={to} className={`${card} flex items-center gap-4 hover:border-primary-300`}>
              <span className="rounded-lg bg-primary-50 p-3 text-primary-600">
                <Icon className="h-5 w-5" />
              </span>
              <span>
                <span className="block font-medium text-gray-900">{label}</span>
                <span className="block text-sm text-gray-500">{description}</span>
              </span>
            </Link>
          ))}
        </div>
      </div>
    </MainLayout>
  );
};

export default MyAccountPage;
