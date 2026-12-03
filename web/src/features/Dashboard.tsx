import { ArrowRight, CalendarDays, CircleDollarSign, HeartHandshake, Sparkles, UserPlus, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { MainLayout } from '@/components/Layout/MainLayout';
import { MetricCard, MetricGrid } from '@/components/common/MetricCard';
import { PageHeader } from '@/components/common/PageHeader';

const stats = [
  { label: 'Active members', value: '1,234', change: '+4.8%', icon: Users, tone: 'text-primary-700 bg-primary-50' },
  { label: 'Monthly giving', value: '$12,500', change: '+8.2%', icon: CircleDollarSign, tone: 'text-emerald-700 bg-emerald-50' },
  { label: 'Upcoming events', value: '8', change: 'Next in 2 days', icon: CalendarDays, tone: 'text-amber-700 bg-amber-50' },
  { label: 'Care follow-ups', value: '14', change: '5 due today', icon: HeartHandshake, tone: 'text-rose-700 bg-rose-50' },
];

const activity = [
  { title: 'New member registered', detail: 'John Doe joined the church', time: '2 hours ago', icon: UserPlus, tone: 'bg-primary-50 text-primary-700' },
  { title: 'Offering received', detail: 'Sunday service collection · $2,450', time: 'Yesterday', icon: CircleDollarSign, tone: 'bg-emerald-50 text-emerald-700' },
  { title: 'Event scheduled', detail: 'Prayer meeting · Friday at 7:00 PM', time: 'Yesterday', icon: CalendarDays, tone: 'bg-amber-50 text-amber-700' },
];

export const Dashboard = () => (
  <MainLayout>
    <div className="app-page">
      <PageHeader
        eyebrow="Church overview"
        title="Good morning"
        description="Here’s what is happening across your church community today."
        actions={<p className="w-fit rounded-[10px] border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-600 shadow-card">{new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date())}</p>}
      />
      <MetricGrid>
        {stats.map(({ label, value, change, icon: Icon, tone }) => (
          <MetricCard key={label} label={label} value={value} context={`${change} this month`} iconElement={<span className={`flex h-10 w-10 items-center justify-center rounded-[10px] ${tone}`}><Icon className="h-5 w-5" /></span>} />
        ))}
      </MetricGrid>
      <div className="grid gap-5 lg:grid-cols-3">
        <section className="surface-panel lg:col-span-2">
          <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4 sm:px-6"><div><h2 className="text-base font-semibold text-gray-950">Recent activity</h2><p className="mt-0.5 text-sm text-gray-500">The latest updates from your workspace</p></div><Link to="/reports" className="text-sm font-semibold text-primary-700 hover:text-primary-800">View reports</Link></div>
          <div className="divide-y divide-gray-100 px-5 sm:px-6">{activity.map(({ title, detail, time, icon: Icon, tone }) => <div key={title} className="flex items-center gap-4 py-4"><span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md ${tone}`}><Icon className="h-4.5 w-4.5" /></span><div className="min-w-0 flex-1"><p className="font-medium text-gray-900">{title}</p><p className="truncate text-sm text-gray-500">{detail}</p></div><span className="hidden text-xs font-medium text-gray-400 sm:block">{time}</span></div>)}</div>
        </section>
        <section className="relative overflow-hidden rounded-card bg-navy-900 p-6 text-white shadow-card">
          <Sparkles className="relative h-6 w-6 text-primary-200" /><h2 className="relative mt-4 text-xl font-semibold">Quick actions</h2><p className="relative mt-1 text-sm leading-relaxed text-primary-100/75">Keep daily administration moving.</p>
          <div className="relative mt-6 space-y-2"><Link to="/members" className="flex h-[42px] items-center justify-between rounded-[10px] bg-white px-4 text-sm font-semibold text-primary-900 shadow-sm">Add a member<ArrowRight className="h-4 w-4" /></Link><Link to="/finance" className="flex h-[42px] items-center justify-between rounded-[10px] bg-white/10 px-4 text-sm font-semibold text-white hover:bg-white/15">Record an offering<ArrowRight className="h-4 w-4" /></Link><Link to="/events" className="flex h-[42px] items-center justify-between rounded-[10px] bg-white/10 px-4 text-sm font-semibold text-white hover:bg-white/15">Schedule an event<ArrowRight className="h-4 w-4" /></Link></div>
        </section>
      </div>
    </div>
  </MainLayout>
);
