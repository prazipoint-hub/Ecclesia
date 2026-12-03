import { useCallback, useEffect, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, RefreshCw, WalletCards } from 'lucide-react';
import { MainLayout } from '@/components/Layout/MainLayout';
import { useAuthStore } from '@/stores/authStore';
import { apiClient } from '@/utils/api';
import { FinanceNav } from '@/pages/finance/financeShared';
import { PageHeader } from '@/components/common/PageHeader';
import { MetricCard } from '@/components/common/MetricCard';
import { Button } from '@/components/common/Button';
import { Link } from 'react-router-dom';

interface FinanceDashboard {
  summary: {
    totalIncome: number;
    totalExpenditure?: number;
    totalExpense?: number;
    currentBalance: number;
    currency?: string;
    byCurrency?: Array<{ currency: string; totalIncome: number; totalExpenditure: number; currentBalance: number }>;
  };
  recentReceipts: Array<{
    id: string;
    receiptNumber: string;
    amount: number;
    currency: string;
    recordedAt: string;
  }>;
  pendingExpenditures: Array<{ id: string; purpose: string; amount: number; status: string }>;
}

const errorMessage = (error: unknown) => {
  if (typeof error === 'object' && error && 'response' in error)
    return (
      (error as { response?: { data?: { error?: string } } }).response?.data?.error ??
      'Finance data could not be loaded.'
    );
  return 'Finance data could not be loaded.';
};

const finite = (value: unknown) => {
  const parsed = typeof value === 'number' ? value : Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
};
const amount = (value: unknown, currency = 'USD') =>
  new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(finite(value));

export const FinancePage = () => {
  const { user } = useAuthStore();
  const [dashboard, setDashboard] = useState<FinanceDashboard | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    if (!user?.churchId) return;
    setIsLoading(true);
    setError(null);
    try {
      const { data } = await apiClient.get<FinanceDashboard>(
        `/api/v2/churches/${user.churchId}/dashboard`
      );
      setDashboard(data);
    } catch (loadError) {
      setError(errorMessage(loadError));
    } finally {
      setIsLoading(false);
    }
  }, [user?.churchId]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);
  const currency = dashboard?.summary.currency ?? 'USD';
  const currencyTotals = dashboard?.summary.byCurrency?.length
    ? dashboard.summary.byCurrency
    : dashboard ? [{ currency, totalIncome: finite(dashboard.summary.totalIncome), totalExpenditure: finite(dashboard.summary.totalExpenditure ?? dashboard.summary.totalExpense), currentBalance: finite(dashboard.summary.currentBalance) }] : [];

  return (
    <MainLayout>
      <div className="app-page">
        <PageHeader title="Finance dashboard" description="Monitor balances, income, expenditure approvals and reconciliation activity." eyebrow="Church finance" actions={<Button variant="secondary" onClick={() => void loadDashboard()} disabled={isLoading || !user?.churchId}><RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />Refresh</Button>} />
        <FinanceNav />
        {!user?.churchId ? (
          <div className="rounded-md border border-amber-200 bg-amber-50 p-5 text-amber-900">
            Assign this account to a church workspace before using finance.
          </div>
        ) : error ? (
          <div className="rounded-md border border-red-200 bg-red-50 p-5 text-red-800">
            <p>{error}</p>
            <button
              type="button"
              onClick={() => void loadDashboard()}
              className="mt-3 font-medium underline"
            >
              Try again
            </button>
          </div>
        ) : isLoading && !dashboard ? (
          <div className="rounded-lg border border-gray-200/80 bg-white p-10 text-center text-gray-500 shadow-card">
            Loading finance dashboard…
          </div>
        ) : (
          dashboard && (
            <>
              <div className="grid gap-4 md:grid-cols-3">
                {currencyTotals.map((total) => <div key={total.currency} className="contents">
                <MetricCard
                  label={`${total.currency} current balance`}
                  value={amount(total.currentBalance, total.currency)}
                  icon={WalletCards}
                  context="Available church funds"
                />
                <MetricCard
                  label={`${total.currency} income`}
                  value={amount(total.totalIncome, total.currency)}
                  icon={ArrowDownRight}
                  tone="positive"
                  context="Recorded in this period"
                />
                <MetricCard
                  label={`${total.currency} expenditure`}
                  value={amount(total.totalExpenditure, total.currency)}
                  icon={ArrowUpRight}
                  tone="warning"
                  context="Paid in this period"
                />
                </div>)}
              </div>
              <div className="grid gap-6 lg:grid-cols-2">
                <section className="rounded-card border border-gray-300 bg-white p-5 shadow-card">
                  <h2 className="text-lg font-medium text-gray-900">Recent receipts</h2>
                  <div className="mt-4 space-y-3">
                    {dashboard.recentReceipts.length ? (
                      dashboard.recentReceipts.map((receipt) => (
                        <Link
                          key={receipt.id}
                          to={`/receipts/church/${user?.churchId}/${receipt.id}`}
                          className="flex items-center justify-between rounded-md border border-gray-100 bg-gray-50/70 px-4 py-3"
                        >
                          <div>
                            <p className="financial-id">{receipt.receiptNumber}</p>
                            <p className="text-sm text-gray-500">
                              {new Date(receipt.recordedAt).toLocaleDateString()}
                            </p>
                          </div>
                          <span className="font-medium text-emerald-700">
                            {amount(receipt.amount, receipt.currency)}
                          </span>
                        </Link>
                      ))
                    ) : (
                      <p className="py-4 text-sm text-gray-500">No receipts recorded yet.</p>
                    )}
                  </div>
                </section>
                <section className="rounded-card border border-gray-300 bg-white p-5 shadow-card">
                  <h2 className="text-lg font-medium text-gray-900">Pending expenditure</h2>
                  <div className="mt-4 space-y-3">
                    {dashboard.pendingExpenditures.length ? (
                      dashboard.pendingExpenditures.map((expenditure) => (
                        <div
                          key={expenditure.id}
                          className="flex items-center justify-between rounded-md border border-gray-100 bg-gray-50/70 px-4 py-3"
                        >
                          <div>
                            <p className="font-medium text-gray-900">{expenditure.purpose}</p>
                            <p className="text-sm text-gray-500">{expenditure.status}</p>
                          </div>
                          <span className="font-medium text-gray-900">
                            {amount(expenditure.amount, currency)}
                          </span>
                        </div>
                      ))
                    ) : (
                      <p className="py-4 text-sm text-gray-500">
                        No expenditure approvals are waiting.
                      </p>
                    )}
                  </div>
                </section>
              </div>
            </>
          )
        )}
      </div>
    </MainLayout>
  );
};
