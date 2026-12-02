'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase';
import {
  ShieldCheck,
  Store,
  CheckCircle2,
  Ban,
  Stethoscope,
  LogOut,
  Loader2,
  ArrowRight,
  Calendar,
  RefreshCw,
  TrendingUp,
  Receipt,
  Users,
  Package,
  Search,
  ShoppingBag,
  Award,
  Download,
  Pill,
  ClipboardList,
} from 'lucide-react';

const OWNER_EMAIL = 'performzero8@gmail.com';

interface TenantRow {
  id: string;
  name: string;
  owner_name: string | null;
  phone: string | null;
  status: 'pending' | 'active' | 'suspended';
  enable_emr: boolean;
  subscription_end: string | null;
  created_at: string;
}

interface ProfileRow {
  id: string;
  tenant_id: string | null;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  role: string | null;
  created_at: string;
}

type DynamicRow = Record<string, unknown>;
type AdminTab = 'sales' | 'top' | 'patients' | 'inventory' | 'shops' | 'users';

function strVal(row: DynamicRow, keys: string[], fallback = ''): string {
  for (const key of keys) {
    const val = row[key];
    if (typeof val === 'string' && val.trim().length > 0) return val;
  }
  return fallback;
}

function numVal(row: DynamicRow, keys: string[], fallback = 0): number {
  for (const key of keys) {
    const val = row[key];
    if (typeof val === 'number' && !Number.isNaN(val)) return val;
    if (typeof val === 'string' && val.trim() !== '' && !Number.isNaN(Number(val))) {
      return Number(val);
    }
  }
  return fallback;
}

function formatBDT(amount: number): string {
  return `৳${Math.round(amount).toLocaleString('en-US')}`;
}

function formatDateTime(iso: string): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return iso;
  }
}

function formatRack(m: DynamicRow): string {
  const parts = [
    strVal(m, ['rack_no']) ? `R:${strVal(m, ['rack_no'])}` : '',
    strVal(m, ['shelf_no']) ? `S:${strVal(m, ['shelf_no'])}` : '',
    strVal(m, ['box_no']) ? `B:${strVal(m, ['box_no'])}` : '',
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(' / ') : '—';
}

function downloadCSV(filename: string, headers: string[], rows: (string | number)[][]) {
  const escapeCell = (cell: string | number) => {
    const s = String(cell ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const csv = [
    headers.map(escapeCell).join(','),
    ...rows.map((r) => r.map(escapeCell).join(',')),
  ].join('\n');

  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filename}-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export default function SuperAdminPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [adminName, setAdminName] = useState('Main Owner');
  const [activeTab, setActiveTab] = useState<AdminTab>('sales');

  const [tenants, setTenants] = useState<TenantRow[]>([]);
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [sales, setSales] = useState<DynamicRow[]>([]);
  const [saleItems, setSaleItems] = useState<DynamicRow[]>([]);
  const [medicines, setMedicines] = useState<DynamicRow[]>([]);
  const [patients, setPatients] = useState<DynamicRow[]>([]);
  const [visits, setVisits] = useState<DynamicRow[]>([]);

  const [selectedTenantId, setSelectedTenantId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const fetchAllData = useCallback(async () => {
    const [
      tenantsRes,
      profilesRes,
      salesRes,
      itemsRes,
      medsRes,
      patientsRes,
      visitsRes,
    ] = await Promise.all([
      supabase.from('tenants').select('*').order('created_at', { ascending: false }),
      supabase.from('profiles').select('*').order('created_at', { ascending: false }),
      supabase
        .from('sales')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(1000),
      supabase.from('sale_items').select('*').limit(3000),
      supabase
        .from('medicines')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(3000),
      supabase
        .from('patients')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(3000),
      supabase
        .from('visits')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(2000),
    ]);

    if (tenantsRes.data) setTenants(tenantsRes.data as TenantRow[]);
    if (profilesRes.data) setProfiles(profilesRes.data as ProfileRow[]);
    if (salesRes.data) setSales(salesRes.data as DynamicRow[]);
    if (itemsRes.data) setSaleItems(itemsRes.data as DynamicRow[]);
    if (medsRes.data) setMedicines(medsRes.data as DynamicRow[]);
    if (patientsRes.data) setPatients(patientsRes.data as DynamicRow[]);
    if (visitsRes.data) setVisits(visitsRes.data as DynamicRow[]);
  }, [supabase]);

  useEffect(() => {
    async function initAdmin() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace('/login');
        return;
      }

      const { data: profile } = await supabase
        .from('profiles')
        .select('full_name, role')
        .eq('id', user.id)
        .single();

      const isOwner =
        user.email?.toLowerCase() === OWNER_EMAIL ||
        profile?.role === 'super_admin';

      if (!isOwner) {
        router.replace('/dashboard');
        return;
      }

      setAdminName(profile?.full_name || user.email || 'Main Owner');
      await fetchAllData();
      setLoading(false);
    }

    initAdmin();
  }, [router, supabase, fetchAllData]);

  async function handleRefresh() {
    setRefreshing(true);
    await fetchAllData();
    setRefreshing(false);
  }

  async function toggleStatus(tenant: TenantRow) {
    setUpdatingId(tenant.id);
    const nextStatus = tenant.status === 'active' ? 'suspended' : 'active';

    await supabase
      .from('tenants')
      .update({ status: nextStatus })
      .eq('id', tenant.id);

    await fetchAllData();
    setUpdatingId(null);
  }

  async function toggleEmr(tenant: TenantRow) {
    setUpdatingId(tenant.id);

    await supabase
      .from('tenants')
      .update({ enable_emr: !tenant.enable_emr })
      .eq('id', tenant.id);

    await fetchAllData();
    setUpdatingId(null);
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    router.replace('/login');
  }

  const tenantMap = useMemo(() => {
    const map: Record<string, TenantRow> = {};
    for (const t of tenants) map[t.id] = t;
    return map;
  }, [tenants]);

  const ownerEmailByTenant = useMemo(() => {
    const map: Record<string, string> = {};
    for (const p of profiles) {
      if (p.tenant_id && p.email && !map[p.tenant_id]) {
        map[p.tenant_id] = p.email;
      }
    }
    return map;
  }, [profiles]);

  const visitsByPatientId = useMemo(() => {
    const map: Record<string, DynamicRow[]> = {};
    for (const v of visits) {
      const pid = strVal(v, ['patient_id']);
      if (!pid) continue;
      if (!map[pid]) map[pid] = [];
      map[pid].push(v);
    }
    return map;
  }, [visits]);

  const itemsBySaleId = useMemo(() => {
    const map: Record<string, DynamicRow[]> = {};
    for (const item of saleItems) {
      const saleId = strVal(item, ['sale_id']);
      if (!saleId) continue;
      if (!map[saleId]) map[saleId] = [];
      map[saleId].push(item);
    }
    return map;
  }, [saleItems]);

  const statsByTenant = useMemo(() => {
    const map: Record<
      string,
      { revenue: number; profit: number; bills: number; meds: number; patients: number }
    > = {};

    const ensure = (id: string) => {
      if (!map[id]) map[id] = { revenue: 0, profit: 0, bills: 0, meds: 0, patients: 0 };
      return map[id];
    };

    for (const s of sales) {
      const tid = strVal(s, ['tenant_id']);
      if (!tid) continue;
      const entry = ensure(tid);
      entry.bills += 1;
      entry.revenue += numVal(s, ['total_amount']);
      entry.profit += numVal(s, ['total_profit']);
    }

    for (const m of medicines) {
      const tid = strVal(m, ['tenant_id']);
      if (tid) ensure(tid).meds += 1;
    }

    for (const pt of patients) {
      const tid = strVal(pt, ['tenant_id']);
      if (tid) ensure(tid).patients += 1;
    }

    return map;
  }, [sales, medicines, patients]);

  const globalMetrics = useMemo(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    let totalRevenue = 0;
    let totalProfit = 0;
    let todayRevenue = 0;
    let todayBills = 0;
    let totalBuyCost = 0;

    for (const s of sales) {
      const amt = numVal(s, ['total_amount']);
      const prof = numVal(s, ['total_profit']);
      const created = strVal(s, ['created_at']);
      totalRevenue += amt;
      totalProfit += prof;
      if (created.startsWith(todayStr)) {
        todayRevenue += amt;
        todayBills += 1;
      }
    }

    for (const it of saleItems) {
      totalBuyCost += numVal(it, ['buy_price']) * numVal(it, ['quantity'], 1);
    }

    return {
      totalRevenue,
      totalBuyCost,
      totalProfit,
      todayRevenue,
      todayBills,
      activeShops: tenants.filter((t) => t.status === 'active').length,
      suspendedShops: tenants.filter((t) => t.status === 'suspended').length,
    };
  }, [sales, saleItems, tenants]);

  // Filtered Sales
  const filteredSales = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return sales.filter((s) => {
      const tid = strVal(s, ['tenant_id']);
      if (selectedTenantId !== 'all' && tid !== selectedTenantId) return false;
      if (!q) return true;

      const shopName = (tenantMap[tid]?.name || '').toLowerCase();
      const customer = strVal(s, ['customer_name']).toLowerCase();
      const phone = strVal(s, ['customer_phone']).toLowerCase();
      const saleId = strVal(s, ['id']);
      const itemsText = (itemsBySaleId[saleId] || [])
        .map((it) => `${strVal(it, ['medicine_name'])} ${strVal(it, ['potency'])}`)
        .join(' ')
        .toLowerCase();

      return (
        shopName.includes(q) ||
        customer.includes(q) ||
        phone.includes(q) ||
        itemsText.includes(q)
      );
    });
  }, [sales, selectedTenantId, searchQuery, tenantMap, itemsBySaleId]);

  // Top Selling Medicines Aggregation
  const topMedicines = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const map: Record<
      string,
      {
        name: string;
        potency: string;
        qty: number;
        totalSell: number;
        totalBuy: number;
        totalProfit: number;
        orders: number;
        shops: Set<string>;
      }
    > = {};

    for (const it of saleItems) {
      const tid = strVal(it, ['tenant_id']);
      if (selectedTenantId !== 'all' && tid !== selectedTenantId) continue;

      const name = strVal(it, ['medicine_name'], 'Unknown Medicine');
      const potency = strVal(it, ['potency']);
      const key = `${name.toLowerCase()}||${potency.toLowerCase()}`;

      if (q && !`${name} ${potency}`.toLowerCase().includes(q)) continue;

      const qty = numVal(it, ['quantity'], 1);
      const buyUnit = numVal(it, ['buy_price'], 0);
      const sellUnit = numVal(it, ['sell_price'], 0);
      const lineTotal = numVal(it, ['line_total'], sellUnit * qty);
      const lineProfit = numVal(it, ['line_profit'], lineTotal - buyUnit * qty);

      if (!map[key]) {
        map[key] = {
          name,
          potency,
          qty: 0,
          totalSell: 0,
          totalBuy: 0,
          totalProfit: 0,
          orders: 0,
          shops: new Set(),
        };
      }
      map[key].qty += qty;
      map[key].totalSell += lineTotal;
      map[key].totalBuy += buyUnit * qty;
      map[key].totalProfit += lineProfit;
      map[key].orders += 1;
      if (tid) map[key].shops.add(tid);
    }

    return Object.values(map).sort((a, b) => b.qty - a.qty);
  }, [saleItems, selectedTenantId, searchQuery]);

  // Filtered Patients & Visits
  const filteredPatients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return patients.filter((pt) => {
      const tid = strVal(pt, ['tenant_id']);
      if (selectedTenantId !== 'all' && tid !== selectedTenantId) return false;
      if (!q) return true;

      const pid = strVal(pt, ['id']);
      const shopName = (tenantMap[tid]?.name || '').toLowerCase();
      const name = strVal(pt, ['name']).toLowerCase();
      const phone = strVal(pt, ['phone']).toLowerCase();
      const address = strVal(pt, ['address']).toLowerCase();
      const ptVisits = visitsByPatientId[pid] || [];
      const remediesText = ptVisits
        .map(
          (v) =>
            `${strVal(v, ['prescribed_remedies'])} ${strVal(v, ['chief_complaints'])} ${strVal(v, ['case_notes'])}`
        )
        .join(' ')
        .toLowerCase();

      return (
        shopName.includes(q) ||
        name.includes(q) ||
        phone.includes(q) ||
        address.includes(q) ||
        remediesText.includes(q)
      );
    });
  }, [patients, selectedTenantId, searchQuery, tenantMap, visitsByPatientId]);

  // Filtered Inventory
  const filteredInventory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return medicines.filter((m) => {
      const tid = strVal(m, ['tenant_id']);
      if (selectedTenantId !== 'all' && tid !== selectedTenantId) return false;
      if (!q) return true;

      const shopName = (tenantMap[tid]?.name || '').toLowerCase();
      const name = strVal(m, ['medicine_name']).toLowerCase();
      const potency = strVal(m, ['potency']).toLowerCase();
      const brand = strVal(m, ['brand']).toLowerCase();
      const rack = formatRack(m).toLowerCase();

      return (
        shopName.includes(q) ||
        name.includes(q) ||
        potency.includes(q) ||
        brand.includes(q) ||
        rack.includes(q)
      );
    });
  }, [medicines, selectedTenantId, searchQuery, tenantMap]);

  // Export CSV handlers
  function exportCurrentTabCSV() {
    if (activeTab === 'sales') {
      const rows = filteredSales.map((s) => {
        const saleId = strVal(s, ['id']);
        const tid = strVal(s, ['tenant_id']);
        const items = itemsBySaleId[saleId] || [];
        const itemsStr = items
          .map(
            (it) =>
              `${strVal(it, ['medicine_name'])} ${strVal(it, ['potency'])} x${numVal(it, ['quantity'], 1)} (Buy:${numVal(it, ['buy_price'])} Sell:${numVal(it, ['sell_price'])})`
          )
          .join(' | ');
        const buyCost = items.reduce(
          (sum, it) => sum + numVal(it, ['buy_price']) * numVal(it, ['quantity'], 1),
          0
        );
        return [
          formatDateTime(strVal(s, ['created_at'])),
          tenantMap[tid]?.name || 'Unknown',
          strVal(s, ['customer_name'], 'Walk-in'),
          strVal(s, ['customer_phone'], ''),
          strVal(s, ['payment_method'], ''),
          itemsStr,
          buyCost,
          numVal(s, ['total_amount']),
          numVal(s, ['due_amount']),
          numVal(s, ['total_profit']),
        ];
      });
      downloadCSV(
        'homeorack-all-sales',
        ['Date', 'Pharmacy', 'Customer Name', 'Customer Phone', 'Payment', 'Medicines Sold', 'Buy Cost', 'Sell Total', 'Due', 'Profit'],
        rows
      );
    } else if (activeTab === 'top') {
      const rows = topMedicines.map((m, idx) => [
        idx + 1,
        m.name,
        m.potency,
        m.qty,
        m.orders,
        m.shops.size,
        m.totalBuy,
        m.totalSell,
        m.totalProfit,
      ]);
      downloadCSV(
        'homeorack-top-medicines',
        ['Rank', 'Medicine', 'Potency', 'Total Qty Sold', 'Orders', 'Shops Count', 'Total Buy Cost', 'Total Revenue', 'Total Profit'],
        rows
      );
    } else if (activeTab === 'patients') {
      const rows = filteredPatients.map((pt) => {
        const pid = strVal(pt, ['id']);
        const tid = strVal(pt, ['tenant_id']);
        const ptVisits = visitsByPatientId[pid] || [];
        const latest = ptVisits[0];
        return [
          formatDateTime(strVal(pt, ['created_at'])),
          tenantMap[tid]?.name || 'Unknown',
          strVal(pt, ['name'], 'Unnamed'),
          strVal(pt, ['phone'], ''),
          strVal(pt, ['age']) || numVal(pt, ['age'], 0) || '',
          strVal(pt, ['gender'], ''),
          strVal(pt, ['address'], ''),
          ptVisits.length,
          latest ? strVal(latest, ['prescribed_remedies']) : '',
          latest ? strVal(latest, ['chief_complaints']) : '',
        ];
      });
      downloadCSV(
        'homeorack-all-patients',
        ['Registered', 'Pharmacy', 'Patient Name', 'Phone', 'Age', 'Gender', 'Address', 'Visits', 'Latest Prescribed Remedies', 'Chief Complaints'],
        rows
      );
    } else if (activeTab === 'inventory') {
      const rows = filteredInventory.map((m) => {
        const tid = strVal(m, ['tenant_id']);
        const buy = numVal(m, ['buy_price'], 0);
        const sell = numVal(m, ['sell_price'], 0);
        return [
          tenantMap[tid]?.name || 'Unknown',
          strVal(m, ['medicine_name']),
          strVal(m, ['potency']),
          strVal(m, ['form']),
          strVal(m, ['brand']),
          formatRack(m),
          numVal(m, ['stock_qty'], 0),
          buy,
          sell,
          sell - buy,
        ];
      });
      downloadCSV(
        'homeorack-all-inventory',
        ['Pharmacy', 'Medicine', 'Potency', 'Form', 'Brand', 'Rack/Shelf/Box', 'Stock Qty', 'Buy Price', 'Sell Price', 'Unit Profit'],
        rows
      );
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-white">
        <div className="flex items-center gap-2 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-amber-400" />
          Loading Main Owner Command Center...
        </div>
      </div>
    );
  }

  const showFilterBar =
    activeTab === 'sales' ||
    activeTab === 'top' ||
    activeTab === 'patients' ||
    activeTab === 'inventory';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Navbar */}
      <header className="bg-slate-950 text-white border-b border-slate-800 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-amber-400" />
            </div>
            <div className="truncate">
              <h1 className="font-bold text-base leading-tight truncate">
                HomeoRack Pro <span className="text-amber-400">Owner Panel</span>
              </h1>
              <p className="text-xs text-slate-400 truncate">
                Main Admin: {adminName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition"
            >
              My Shop
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>

            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-red-600 text-slate-200 hover:text-white text-xs font-medium transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Global KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase">
                Total Pharmacies
              </span>
              <Store className="w-5 h-5 text-slate-700" />
            </div>
            <p className="text-2xl sm:text-3xl font-bold mt-2">{tenants.length}</p>
            <p className="text-xs text-slate-500 mt-1">
              <span className="text-emerald-600 font-semibold">
                {globalMetrics.activeShops} active
              </span>{' '}
              • {globalMetrics.suspendedShops} suspended
            </p>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase">
                All-Shop Sales
              </span>
              <TrendingUp className="w-5 h-5 text-emerald-600" />
            </div>
            <p className="text-2xl sm:text-3xl font-bold text-emerald-600 mt-2">
              {formatBDT(globalMetrics.totalRevenue)}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Today:{' '}
              <span className="font-semibold text-slate-700">
                {formatBDT(globalMetrics.todayRevenue)}
              </span>{' '}
              ({globalMetrics.todayBills} bills)
            </p>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase">
                Total Profit / Buy
              </span>
              <Receipt className="w-5 h-5 text-blue-600" />
            </div>
            <p className="text-2xl sm:text-3xl font-bold text-blue-700 mt-2">
              {formatBDT(globalMetrics.totalProfit)}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Buy Cost: {formatBDT(globalMetrics.totalBuyCost)} • {sales.length} bills
            </p>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase">
                Patients & Stock
              </span>
              <Package className="w-5 h-5 text-amber-600" />
            </div>
            <p className="text-2xl sm:text-3xl font-bold text-slate-900 mt-2">
              {patients.length}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {visits.length} visits • {medicines.length} meds
            </p>
          </div>
        </div>

        {/* Section Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
          <button
            onClick={() => setActiveTab('sales')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer ${
              activeTab === 'sales'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            <ShoppingBag className="w-4 h-4" />
            Sales ({sales.length})
          </button>

          <button
            onClick={() => setActiveTab('top')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer ${
              activeTab === 'top'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            <Award className="w-4 h-4" />
            Top Medicines ({topMedicines.length})
          </button>

          <button
            onClick={() => setActiveTab('patients')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer ${
              activeTab === 'patients'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            <ClipboardList className="w-4 h-4" />
            Patients & EMR ({patients.length})
          </button>

          <button
            onClick={() => setActiveTab('inventory')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer ${
              activeTab === 'inventory'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            <Pill className="w-4 h-4" />
            Inventory Buy/Sell ({medicines.length})
          </button>

          <button
            onClick={() => setActiveTab('shops')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer ${
              activeTab === 'shops'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            <Store className="w-4 h-4" />
            Pharmacies ({tenants.length})
          </button>

          <button
            onClick={() => setActiveTab('users')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer ${
              activeTab === 'users'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            <Users className="w-4 h-4" />
            Users ({profiles.length})
          </button>
        </div>

        {/* Shared Filter & Export Bar */}
        {showFilterBar && (
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between shadow-sm">
            <div className="flex flex-col sm:flex-row gap-2 flex-1">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search shop, medicine, patient, phone..."
                  className="pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 w-full focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <select
                value={selectedTenantId}
                onChange={(e) => setSelectedTenantId(e.target.value)}
                className="px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="all">All Pharmacies ({tenants.length})</option>
                {tenants.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              onClick={exportCurrentTabCSV}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition cursor-pointer shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Export Excel (CSV)
            </button>
          </div>
        )}

        {/* TAB 1: LIVE SALES FEED */}
        {activeTab === 'sales' && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            {filteredSales.length === 0 ? (
              <div className="p-12 text-center text-slate-500 text-sm">
                No sales recorded yet for this filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-5 py-3.5">Date & Time</th>
                      <th className="px-5 py-3.5">Pharmacy</th>
                      <th className="px-5 py-3.5">Customer & Phone</th>
                      <th className="px-5 py-3.5">Medicines Sold (Buy → Sell)</th>
                      <th className="px-5 py-3.5 text-right">Total & Profit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredSales.map((s) => {
                      const saleId = strVal(s, ['id']);
                      const tid = strVal(s, ['tenant_id']);
                      const shop = tenantMap[tid];
                      const items = itemsBySaleId[saleId] || [];
                      const totalAmt = numVal(s, ['total_amount']);
                      const discount = numVal(s, ['discount']);
                      const dueAmt = numVal(s, ['due_amount']);
                      const profit = numVal(s, ['total_profit']);
                      const paymentMethod = strVal(s, ['payment_method']);

                      return (
                        <tr key={saleId} className="hover:bg-slate-50/70 align-top">
                          <td className="px-5 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                            <p>{formatDateTime(strVal(s, ['created_at']))}</p>
                            {paymentMethod && (
                              <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] uppercase font-semibold">
                                {paymentMethod}
                              </span>
                            )}
                          </td>

                          <td className="px-5 py-3.5">
                            <p className="font-semibold text-slate-900">
                              {shop?.name || 'Unknown Shop'}
                            </p>
                            <p className="text-xs text-slate-500">
                              {shop?.owner_name || ownerEmailByTenant[tid] || '—'}
                            </p>
                          </td>

                          <td className="px-5 py-3.5">
                            <p className="font-medium text-slate-800">
                              {strVal(s, ['customer_name'], 'Walk-in Customer')}
                            </p>
                            <p className="text-xs text-emerald-700 font-medium">
                              {strVal(s, ['customer_phone'], '—')}
                            </p>
                          </td>

                          <td className="px-5 py-3.5">
                            {items.length === 0 ? (
                              <span className="text-xs text-slate-400">No item details</span>
                            ) : (
                              <div className="flex flex-wrap gap-1.5">
                                {items.map((it, idx) => {
                                  const medName = strVal(it, ['medicine_name'], 'Medicine');
                                  const potency = strVal(it, ['potency']);
                                  const qty = numVal(it, ['quantity'], 1);
                                  const buyPrice = numVal(it, ['buy_price'], 0);
                                  const sellPrice = numVal(it, ['sell_price'], 0);

                                  return (
                                    <span
                                      key={strVal(it, ['id']) || idx}
                                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 text-slate-800 text-xs font-medium"
                                    >
                                      {medName}
                                      {potency ? ` ${potency}` : ''} × {qty}
                                      <span className="text-slate-500">
                                        (B:{formatBDT(buyPrice)} → S:{formatBDT(sellPrice)})
                                      </span>
                                    </span>
                                  );
                                })}
                              </div>
                            )}
                          </td>

                          <td className="px-5 py-3.5 text-right whitespace-nowrap">
                            <p className="font-bold text-emerald-700">
                              {formatBDT(totalAmt)}
                            </p>
                            {discount > 0 && (
                              <p className="text-[11px] text-amber-600">
                                Disc: {formatBDT(discount)}
                              </p>
                            )}
                            {dueAmt > 0 && (
                              <p className="text-[11px] text-rose-600 font-medium">
                                Due: {formatBDT(dueAmt)}
                              </p>
                            )}
                            <p className="text-[11px] text-blue-600 font-semibold">
                              Profit: {formatBDT(profit)}
                            </p>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: TOP SELLING MEDICINES */}
        {activeTab === 'top' && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            {topMedicines.length === 0 ? (
              <div className="p-12 text-center text-slate-500 text-sm">
                No medicine sales data yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-5 py-3.5">#</th>
                      <th className="px-5 py-3.5">Medicine & Potency</th>
                      <th className="px-5 py-3.5 text-right">Qty Sold</th>
                      <th className="px-5 py-3.5 text-right">Orders / Shops</th>
                      <th className="px-5 py-3.5 text-right">Total Buy Cost</th>
                      <th className="px-5 py-3.5 text-right">Total Revenue</th>
                      <th className="px-5 py-3.5 text-right">Total Profit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {topMedicines.map((m, idx) => (
                      <tr key={`${m.name}-${m.potency}`} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3.5 font-bold text-slate-400">
                          {idx + 1}
                        </td>
                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-slate-900">{m.name}</p>
                          {m.potency && (
                            <span className="inline-block mt-0.5 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[11px] font-semibold">
                              {m.potency}
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right font-bold text-slate-900">
                          {m.qty}
                        </td>
                        <td className="px-5 py-3.5 text-right text-xs text-slate-600">
                          {m.orders} bills • {m.shops.size} shops
                        </td>
                        <td className="px-5 py-3.5 text-right text-slate-600">
                          {formatBDT(m.totalBuy)}
                        </td>
                        <td className="px-5 py-3.5 text-right font-bold text-emerald-700">
                          {formatBDT(m.totalSell)}
                        </td>
                        <td className="px-5 py-3.5 text-right font-semibold text-blue-700">
                          {formatBDT(m.totalProfit)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: PATIENTS & VISITS (EMR) */}
        {activeTab === 'patients' && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            {filteredPatients.length === 0 ? (
              <div className="p-12 text-center text-slate-500 text-sm">
                No patient records found for this filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-5 py-3.5">Registered</th>
                      <th className="px-5 py-3.5">Pharmacy / Doctor</th>
                      <th className="px-5 py-3.5">Patient Name & Phone</th>
                      <th className="px-5 py-3.5">Age / Gender / Address</th>
                      <th className="px-5 py-3.5">Prescribed Remedies & Visits</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredPatients.map((pt) => {
                      const pid = strVal(pt, ['id']);
                      const tid = strVal(pt, ['tenant_id']);
                      const shop = tenantMap[tid];
                      const ptVisits = visitsByPatientId[pid] || [];
                      const age =
                        strVal(pt, ['age']) ||
                        (numVal(pt, ['age'], 0) ? String(numVal(pt, ['age'])) : '—');
                      const gender = strVal(pt, ['gender'], '—');
                      const address = strVal(pt, ['address']);

                      return (
                        <tr key={pid} className="hover:bg-slate-50/70 align-top">
                          <td className="px-5 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                            {formatDateTime(strVal(pt, ['created_at']))}
                          </td>
                          <td className="px-5 py-3.5">
                            <p className="font-semibold text-slate-900">
                              {shop?.name || 'Unknown Shop'}
                            </p>
                            <p className="text-xs text-slate-500">
                              {shop?.owner_name || '—'}
                            </p>
                          </td>
                          <td className="px-5 py-3.5">
                            <p className="font-semibold text-slate-900">
                              {strVal(pt, ['name'], 'Unnamed Patient')}
                            </p>
                            <p className="text-xs text-emerald-700 font-medium">
                              {strVal(pt, ['phone'], 'No phone')}
                            </p>
                          </td>
                          <td className="px-5 py-3.5 text-xs text-slate-600">
                            <p>
                              {age} • {gender}
                            </p>
                            {address && (
                              <p className="text-slate-400 mt-0.5 max-w-[180px] truncate">
                                {address}
                              </p>
                            )}
                          </td>
                          <td className="px-5 py-3.5">
                            {ptVisits.length === 0 ? (
                              <span className="text-xs text-slate-400">No visits logged</span>
                            ) : (
                              <div className="space-y-1.5">
                                {ptVisits.slice(0, 3).map((v, idx) => {
                                  const remedy = strVal(v, ['prescribed_remedies']);
                                  const complaint = strVal(v, ['chief_complaints']);
                                  const notes = strVal(v, ['case_notes']);
                                  const followUp = strVal(v, ['follow_up_date']);
                                  return (
                                    <div
                                      key={strVal(v, ['id']) || idx}
                                      className="p-2 rounded-lg bg-purple-50/70 border border-purple-100 text-xs"
                                    >
                                      <p className="font-semibold text-purple-900">
                                        {remedy || 'No remedy recorded'}
                                      </p>
                                      {complaint && (
                                        <p className="text-slate-700 mt-0.5">
                                          Complaints: {complaint}
                                        </p>
                                      )}
                                      {notes && (
                                        <p className="text-slate-500 mt-0.5 line-clamp-2">
                                          Notes: {notes}
                                        </p>
                                      )}
                                      <p className="text-[10px] text-slate-400 mt-1">
                                        {formatDateTime(strVal(v, ['created_at']))}
                                        {followUp ? ` • Follow-up: ${followUp}` : ''}
                                      </p>
                                    </div>
                                  );
                                })}
                                {ptVisits.length > 3 && (
                                  <p className="text-[11px] text-slate-500">
                                    + {ptVisits.length - 3} more visits
                                  </p>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: INVENTORY BUY/SELL AUDIT */}
        {activeTab === 'inventory' && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            {filteredInventory.length === 0 ? (
              <div className="p-12 text-center text-slate-500 text-sm">
                No medicines found for this filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-5 py-3.5">Pharmacy</th>
                      <th className="px-5 py-3.5">Medicine & Potency</th>
                      <th className="px-5 py-3.5">Brand / Rack</th>
                      <th className="px-5 py-3.5 text-right">Stock</th>
                      <th className="px-5 py-3.5 text-right">Buy Price</th>
                      <th className="px-5 py-3.5 text-right">Sell Price</th>
                      <th className="px-5 py-3.5 text-right">Unit Profit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredInventory.map((m) => {
                      const mid = strVal(m, ['id']);
                      const tid = strVal(m, ['tenant_id']);
                      const buy = numVal(m, ['buy_price'], 0);
                      const sell = numVal(m, ['sell_price'], 0);
                      const stock = numVal(m, ['stock_qty'], 0);
                      const form = strVal(m, ['form']);

                      return (
                        <tr key={mid} className="hover:bg-slate-50/70">
                          <td className="px-5 py-3.5 font-medium text-slate-800">
                            {tenantMap[tid]?.name || 'Unknown'}
                          </td>
                          <td className="px-5 py-3.5">
                            <p className="font-semibold text-slate-900">
                              {strVal(m, ['medicine_name'], 'Unnamed')}
                            </p>
                            <p className="text-xs text-slate-500">
                              {strVal(m, ['potency'], '—')}
                              {form ? ` • ${form}` : ''}
                            </p>
                          </td>
                          <td className="px-5 py-3.5 text-xs text-slate-600">
                            <p>{strVal(m, ['brand'], '—')}</p>
                            <p className="text-slate-400">{formatRack(m)}</p>
                          </td>
                          <td className="px-5 py-3.5 text-right font-semibold text-slate-800">
                            {stock}
                          </td>
                          <td className="px-5 py-3.5 text-right text-slate-600">
                            {formatBDT(buy)}
                          </td>
                          <td className="px-5 py-3.5 text-right font-bold text-emerald-700">
                            {formatBDT(sell)}
                          </td>
                          <td className="px-5 py-3.5 text-right font-semibold text-blue-700">
                            {formatBDT(sell - buy)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 5: PHARMACIES & CONTROL */}
        {activeTab === 'shops' && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-bold text-slate-900">
                Registered Pharmacies & Chambers
              </h2>
              <span className="text-xs text-slate-500">
                Live sales, stock & access control per shop
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3.5">Pharmacy Name</th>
                    <th className="px-5 py-3.5">Owner & Contact</th>
                    <th className="px-5 py-3.5">Live Usage</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5">Doctor EMR</th>
                    <th className="px-5 py-3.5">Subscription</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {tenants.map((t) => {
                    const st = statsByTenant[t.id] || {
                      revenue: 0,
                      profit: 0,
                      bills: 0,
                      meds: 0,
                      patients: 0,
                    };

                    return (
                      <tr key={t.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-4">
                          <p className="font-semibold text-slate-900">{t.name}</p>
                          <button
                            onClick={() => {
                              setSelectedTenantId(t.id);
                              setActiveTab('sales');
                            }}
                            className="text-xs text-emerald-600 hover:underline font-medium mt-0.5 cursor-pointer"
                          >
                            View shop sales →
                          </button>
                        </td>

                        <td className="px-5 py-4">
                          <p className="font-medium text-slate-800">
                            {t.owner_name || '—'}
                          </p>
                          <p className="text-xs text-slate-500">
                            {ownerEmailByTenant[t.id] || 'No email'}
                          </p>
                          <p className="text-xs text-slate-500">{t.phone || 'No phone'}</p>
                        </td>

                        <td className="px-5 py-4 text-xs">
                          <p className="font-bold text-emerald-700">
                            {formatBDT(st.revenue)} ({st.bills} bills)
                          </p>
                          <p className="text-blue-600 font-medium">
                            Profit: {formatBDT(st.profit)}
                          </p>
                          <p className="text-slate-500 mt-0.5">
                            {st.meds} meds • {st.patients} patients
                          </p>
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
                              t.status === 'active'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-red-50 text-red-700 border border-red-200'
                            }`}
                          >
                            {t.status === 'active' ? (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            ) : (
                              <Ban className="w-3.5 h-3.5" />
                            )}
                            {t.status}
                          </span>
                        </td>

                        <td className="px-5 py-4">
                          <button
                            disabled={updatingId === t.id}
                            onClick={() => toggleEmr(t)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                              t.enable_emr
                                ? 'bg-purple-50 text-purple-700 border-purple-200 hover:bg-purple-100'
                                : 'bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200'
                            }`}
                          >
                            <Stethoscope className="w-3.5 h-3.5" />
                            {t.enable_emr ? 'EMR ON' : 'EMR OFF'}
                          </button>
                        </td>

                        <td className="px-5 py-4 text-xs text-slate-600">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5 text-slate-400" />
                            {t.subscription_end || 'N/A'}
                          </span>
                        </td>

                        <td className="px-5 py-4 text-right">
                          <button
                            disabled={updatingId === t.id}
                            onClick={() => toggleStatus(t)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                              t.status === 'active'
                                ? 'bg-red-50 text-red-700 hover:bg-red-600 hover:text-white'
                                : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white'
                            }`}
                          >
                            {updatingId === t.id
                              ? 'Saving...'
                              : t.status === 'active'
                                ? 'Suspend'
                                : 'Activate'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 6: ALL REGISTERED USERS */}
        {activeTab === 'users' && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="font-bold text-slate-900">All Registered Users</h2>
              <p className="text-xs text-slate-500">
                Every pharmacy owner & doctor account on HomeoRack Pro
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3.5">Full Name</th>
                    <th className="px-5 py-3.5">Email</th>
                    <th className="px-5 py-3.5">Phone</th>
                    <th className="px-5 py-3.5">Pharmacy</th>
                    <th className="px-5 py-3.5">Role</th>
                    <th className="px-5 py-3.5">Joined</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {profiles.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 font-semibold text-slate-900">
                        {p.full_name || '—'}
                      </td>
                      <td className="px-5 py-3.5 text-slate-700">{p.email || '—'}</td>
                      <td className="px-5 py-3.5 text-slate-600">{p.phone || '—'}</td>
                      <td className="px-5 py-3.5 font-medium text-slate-800">
                        {p.tenant_id ? tenantMap[p.tenant_id]?.name || '—' : '—'}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                            p.role === 'super_admin'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {p.role || 'owner'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-500">
                        {formatDateTime(p.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}