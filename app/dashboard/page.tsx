'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase';
import {
  Pill,
  Package,
  ShoppingCart,
  Users,
  ShieldCheck,
  LogOut,
  Loader2,
  AlertTriangle,
  TrendingUp,
  Store,
  ArrowUpRight,
  Calendar,
  Download,
  Receipt,
  Wallet,
} from 'lucide-react';
import AccountSecurityBar from '../components/AccountSecurityBar';

interface ProfileData {
  full_name: string;
  email: string;
  role: string;
  tenant_id: string | null;
  tenant_name: string;
  enable_emr: boolean;
}

interface SaleRecord {
  id: string;
  customer_name: string | null;
  customer_phone: string | null;
  total_amount: number | null;
  paid_amount: number | null;
  due_amount: number | null;
  discount: number | null;
  total_profit: number | null;
  payment_method: string | null;
  created_at: string;
}

function getCurrentMonthStr() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function getTodayDateStr() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatBDT(amount: number) {
  return `৳${Math.round(amount).toLocaleString('en-US')}`;
}

function formatDateTime(iso: string) {
  try {
    return new Date(iso).toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return iso;
  }
}

export default function DashboardPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [stats, setStats] = useState({
    totalMedicines: 0,
    lowStock: 0,
    todaySales: 0,
    dailyProfit: 0,
    monthlyProfit: 0,
    totalPatients: 0,
  });

  // Historical Accounting Filter States
  const [filterMode, setFilterMode] = useState<'month' | 'date'>('month');
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthStr());
  const [selectedDate, setSelectedDate] = useState<string>(getTodayDateStr());
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historySales, setHistorySales] = useState<SaleRecord[]>([]);

  useEffect(() => {
    async function loadDashboard() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace('/login');
        return;
      }

      const { data: prof } = await supabase
        .from('profiles')
        .select('full_name, email, role, tenant_id, tenants(name, status, enable_emr)')
        .eq('id', user.id)
        .single();

      if (!prof) {
        router.replace('/login');
        return;
      }

      const tenant = Array.isArray(prof.tenants) ? prof.tenants[0] : prof.tenants;

      if (prof.role !== 'super_admin' && tenant?.status === 'suspended') {
        await supabase.auth.signOut();
        router.replace('/login');
        return;
      }

      setProfile({
        full_name: prof.full_name,
        email: prof.email,
        role: prof.role,
        tenant_id: prof.tenant_id,
        tenant_name: tenant?.name || 'My Homeopathy Pharmacy',
        enable_emr: tenant?.enable_emr ?? true,
      });

      if (prof.tenant_id) {
        const now = new Date();
        const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
        const monthStart = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);

        const [medsRes, monthSalesRes, patientsRes] = await Promise.all([
          supabase
            .from('medicines')
            .select('stock_qty, low_stock_alert')
            .eq('tenant_id', prof.tenant_id),
          supabase
            .from('sales')
            .select('total_amount, total_profit, created_at')
            .eq('tenant_id', prof.tenant_id)
            .gte('created_at', monthStart.toISOString()),
          supabase
            .from('patients')
            .select('id', { count: 'exact', head: true })
            .eq('tenant_id', prof.tenant_id),
        ]);

        const meds = medsRes.data || [];
        const lowCount = meds.filter(
          (m) => m.stock_qty <= (m.low_stock_alert ?? 5)
        ).length;

        let todayTotal = 0;
        let todayProfitTotal = 0;
        let monthProfitTotal = 0;

        (monthSalesRes.data || []).forEach((s) => {
          const amount = Number(s.total_amount || 0);
          const profit = Number(s.total_profit || 0);
          monthProfitTotal += profit;

          if (new Date(s.created_at) >= todayStart) {
            todayTotal += amount;
            todayProfitTotal += profit;
          }
        });

        setStats({
          totalMedicines: meds.length,
          lowStock: lowCount,
          todaySales: todayTotal,
          dailyProfit: todayProfitTotal,
          monthlyProfit: monthProfitTotal,
          totalPatients: patientsRes.count || 0,
        });
      }

      setLoading(false);
    }

    loadDashboard();
  }, [router, supabase]);

  // Direct Database Date-Range Query (Works for 50+ years without row limits)
  useEffect(() => {
    async function loadHistoricalSales() {
      if (!profile?.tenant_id) return;
      setHistoryLoading(true);

      let startDate: Date;
      let endDate: Date;

      if (filterMode === 'month') {
        const [yearStr, monthStr] = selectedMonth.split('-');
        const y = Number(yearStr);
        const m = Number(monthStr);
        startDate = new Date(y, m - 1, 1, 0, 0, 0, 0);
        endDate = new Date(y, m, 1, 0, 0, 0, 0);
      } else {
        const [yearStr, monthStr, dayStr] = selectedDate.split('-');
        const y = Number(yearStr);
        const m = Number(monthStr);
        const d = Number(dayStr);
        startDate = new Date(y, m - 1, d, 0, 0, 0, 0);
        endDate = new Date(y, m - 1, d + 1, 0, 0, 0, 0);
      }

      const { data } = await supabase
        .from('sales')
        .select(
          'id, customer_name, customer_phone, total_amount, paid_amount, due_amount, discount, total_profit, payment_method, created_at'
        )
        .eq('tenant_id', profile.tenant_id)
        .gte('created_at', startDate.toISOString())
        .lt('created_at', endDate.toISOString())
        .order('created_at', { ascending: false });

      setHistorySales((data as SaleRecord[]) || []);
      setHistoryLoading(false);
    }

    loadHistoricalSales();
  }, [profile?.tenant_id, filterMode, selectedMonth, selectedDate, supabase]);

  const historySummary = useMemo(() => {
    return historySales.reduce(
      (acc, s) => {
        acc.totalSales += Number(s.total_amount || 0);
        acc.totalProfit += Number(s.total_profit || 0);
        acc.totalDue += Number(s.due_amount || 0);
        acc.totalBills += 1;
        return acc;
      },
      { totalSales: 0, totalProfit: 0, totalDue: 0, totalBills: 0 }
    );
  }, [historySales]);

  function handleExportReport() {
    const headers = [
      'Date & Time',
      'Customer Name',
      'Phone',
      'Payment Method',
      'Total Amount',
      'Paid Amount',
      'Due Amount',
      'Net Profit',
    ];

    const rows = historySales.map((s) => [
      formatDateTime(s.created_at),
      s.customer_name || 'Walk-in',
      s.customer_phone || '',
      s.payment_method || '',
      Number(s.total_amount || 0),
      Number(s.paid_amount || 0),
      Number(s.due_amount || 0),
      Number(s.total_profit || 0),
    ]);

    const escapeCell = (cell: string | number) => {
      const str = String(cell ?? '');
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const csv = [
      headers.map(escapeCell).join(','),
      ...rows.map((r) => r.map(escapeCell).join(',')),
    ].join('\n');

    const label = filterMode === 'month' ? selectedMonth : selectedDate;
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `sales-report-${label}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    router.replace('/login');
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex items-center gap-2 text-slate-600 text-sm font-medium">
          <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
          Loading Pharmacy Dashboard...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Navbar */}
      <header className="bg-slate-900 text-white border-b border-slate-800 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center">
              <Pill className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <h1 className="font-bold text-base leading-tight">
                {profile?.tenant_name}
              </h1>
              <p className="text-xs text-slate-400">HomeoRack Pro</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {profile?.role === 'super_admin' && (
              <Link
                href="/admin"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-300 hover:bg-amber-500/30 text-xs font-semibold transition"
              >
                <ShieldCheck className="w-4 h-4" />
                Super Admin
              </Link>
            )}

            <div className="hidden sm:block text-right">
              <p className="text-xs font-semibold text-white">{profile?.full_name}</p>
              <p className="text-[11px] text-slate-400 capitalize">
                {profile?.role.replace('_', ' ')}
              </p>
            </div>

            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-red-600 text-slate-200 hover:text-white text-xs font-medium transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Logout
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        {/* Welcome Banner */}
        <div className="bg-gradient-to-r from-slate-900 to-emerald-900 rounded-2xl p-6 text-white shadow-lg flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-xs font-medium mb-2">
              <Store className="w-3.5 h-3.5" />
              Active Pharmacy Workspace
            </div>
            <h2 className="text-2xl font-bold">
              Welcome, {profile?.full_name}!
            </h2>
            <p className="text-slate-300 text-sm mt-1">
              Manage your homeopathic remedies, rack locations, POS sales, and patient visits from one place.
            </p>
          </div>
        </div>

        {/* Live Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase">
                Total Medicines
              </span>
              <Package className="w-5 h-5 text-emerald-600" />
            </div>
            <p className="text-3xl font-bold text-slate-900 mt-3">
              {stats.totalMedicines}
            </p>
            <p className="text-xs text-slate-500 mt-1">Items in rack inventory</p>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase">
                Low Stock Alert
              </span>
              <AlertTriangle className="w-5 h-5 text-amber-500" />
            </div>
            <p className="text-3xl font-bold text-amber-600 mt-3">
              {stats.lowStock}
            </p>
            <p className="text-xs text-slate-500 mt-1">Needs restocking soon</p>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase">
                Today&apos;s Sales
              </span>
              <TrendingUp className="w-5 h-5 text-blue-600" />
            </div>
            <p className="text-3xl font-bold text-slate-900 mt-3">
              {formatBDT(stats.todaySales)}
            </p>
            <p className="text-xs text-slate-500 mt-1">Total POS revenue today</p>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-emerald-700 uppercase">
                Daily Profit
              </span>
              <Wallet className="w-5 h-5 text-emerald-600" />
            </div>
            <p className="text-3xl font-bold text-emerald-600 mt-3">
              {formatBDT(stats.dailyProfit)}
            </p>
            <p className="text-xs text-slate-500 mt-1">Net profit earned today</p>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-emerald-800 uppercase">
                Monthly Profit
              </span>
              <Wallet className="w-5 h-5 text-teal-600" />
            </div>
            <p className="text-3xl font-bold text-teal-700 mt-3">
              {formatBDT(stats.monthlyProfit)}
            </p>
            <p className="text-xs text-slate-500 mt-1">Net profit this month</p>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase">
                Total Patients
              </span>
              <Users className="w-5 h-5 text-purple-600" />
            </div>
            <p className="text-3xl font-bold text-slate-900 mt-3">
              {stats.totalPatients}
            </p>
            <p className="text-xs text-slate-500 mt-1">Chamber EMR records</p>
          </div>
        </div>

        {/* Core Modules */}
        <div>
          <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider mb-4">
            Quick Modules
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <Link
              href="/dashboard/inventory"
              className="group bg-white rounded-2xl p-6 border border-slate-200 hover:border-emerald-500 hover:shadow-md transition"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Package className="w-6 h-6" />
                </div>
                <ArrowUpRight className="w-5 h-5 text-slate-400 group-hover:text-emerald-600 transition" />
              </div>
              <h4 className="font-bold text-lg text-slate-900">
                Medicine & Rack Locator
              </h4>
              <p className="text-sm text-slate-500 mt-1">
                Search remedies by potency, brand, and exact Rack / Shelf / Box number.
              </p>
            </Link>

            <Link
              href="/dashboard/pos"
              className="group bg-white rounded-2xl p-6 border border-slate-200 hover:border-blue-500 hover:shadow-md transition"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                  <ShoppingCart className="w-6 h-6" />
                </div>
                <ArrowUpRight className="w-5 h-5 text-slate-400 group-hover:text-blue-600 transition" />
              </div>
              <h4 className="font-bold text-lg text-slate-900">
                POS Billing & Profit
              </h4>
              <p className="text-sm text-slate-500 mt-1">
                Fast counter billing with automatic stock deduction and daily profit tracking.
              </p>
            </Link>

            {profile?.enable_emr && (
              <Link
                href="/dashboard/patients"
                className="group bg-white rounded-2xl p-6 border border-slate-200 hover:border-purple-500 hover:shadow-md transition"
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="w-11 h-11 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
                    <Users className="w-6 h-6" />
                  </div>
                  <ArrowUpRight className="w-5 h-5 text-slate-400 group-hover:text-purple-600 transition" />
                </div>
                <h4 className="font-bold text-lg text-slate-900">
                  Patient EMR & Visits
                </h4>
                <p className="text-sm text-slate-500 mt-1">
                  Maintain patient case notes, remedies prescribed, and follow-up dates.
                </p>
              </Link>
            )}
          </div>
        </div>

        {/* Monthly & Exact Date Accounting History */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-5 sm:p-6 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <Calendar className="w-5 h-5 text-emerald-600" />
                <h3 className="font-bold text-lg text-slate-900">
                  Monthly & Historical Profit Report
                </h3>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Check exact sales, net profit, and due amounts for any month or specific date across all years.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setFilterMode('month')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    filterMode === 'month'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  By Month
                </button>
                <button
                  type="button"
                  onClick={() => setFilterMode('date')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    filterMode === 'date'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Exact Date
                </button>
              </div>

              {filterMode === 'month' ? (
                <input
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-300 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              ) : (
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-300 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              )}

              <button
                type="button"
                onClick={handleExportReport}
                disabled={historySales.length === 0}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold transition cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </button>
            </div>
          </div>

          {/* Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 bg-slate-50/70 border-b border-slate-200">
            <div className="p-4 sm:p-5">
              <p className="text-[11px] font-semibold uppercase text-slate-500">
                Total Sales
              </p>
              <p className="text-xl sm:text-2xl font-bold text-slate-900 mt-1">
                {formatBDT(historySummary.totalSales)}
              </p>
            </div>
            <div className="p-4 sm:p-5">
              <p className="text-[11px] font-semibold uppercase text-slate-500">
                Net Profit
              </p>
              <p className="text-xl sm:text-2xl font-bold text-emerald-600 mt-1">
                {formatBDT(historySummary.totalProfit)}
              </p>
            </div>
            <div className="p-4 sm:p-5">
              <p className="text-[11px] font-semibold uppercase text-slate-500">
                Total Due
              </p>
              <p className="text-xl sm:text-2xl font-bold text-rose-600 mt-1">
                {formatBDT(historySummary.totalDue)}
              </p>
            </div>
            <div className="p-4 sm:p-5">
              <p className="text-[11px] font-semibold uppercase text-slate-500">
                Total Bills
              </p>
              <p className="text-xl sm:text-2xl font-bold text-blue-600 mt-1">
                {historySummary.totalBills}
              </p>
            </div>
          </div>

          {/* Bills Table */}
          {historyLoading ? (
            <div className="p-10 flex items-center justify-center gap-2 text-slate-500 text-sm">
              <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
              Loading records...
            </div>
          ) : historySales.length === 0 ? (
            <div className="p-10 text-center text-slate-500 text-sm">
              <Receipt className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              No sales recorded for{' '}
              <span className="font-semibold text-slate-700">
                {filterMode === 'month' ? selectedMonth : selectedDate}
              </span>
              .
            </div>
          ) : (
            <div className="overflow-x-auto max-h-96">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200 sticky top-0">
                  <tr>
                    <th className="px-5 py-3">Date & Time</th>
                    <th className="px-5 py-3">Customer</th>
                    <th className="px-5 py-3">Payment</th>
                    <th className="px-5 py-3 text-right">Total</th>
                    <th className="px-5 py-3 text-right">Due</th>
                    <th className="px-5 py-3 text-right">Profit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {historySales.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3 text-xs text-slate-600 whitespace-nowrap">
                        {formatDateTime(s.created_at)}
                      </td>
                      <td className="px-5 py-3">
                        <p className="font-medium text-slate-900">
                          {s.customer_name || 'Walk-in Customer'}
                        </p>
                        {s.customer_phone && (
                          <p className="text-xs text-slate-500">{s.customer_phone}</p>
                        )}
                      </td>
                      <td className="px-5 py-3">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-semibold uppercase">
                          {s.payment_method || 'Cash'}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right font-semibold text-slate-900">
                        {formatBDT(Number(s.total_amount || 0))}
                      </td>
                      <td className="px-5 py-3 text-right text-rose-600 font-medium">
                        {Number(s.due_amount || 0) > 0
                          ? formatBDT(Number(s.due_amount || 0))
                          : '—'}
                      </td>
                      <td className="px-5 py-3 text-right font-semibold text-emerald-700">
                        {formatBDT(Number(s.total_profit || 0))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <AccountSecurityBar />
      </main>
    </div>
  );
}