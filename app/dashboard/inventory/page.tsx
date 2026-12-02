'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase';
import {
  Pill,
  Search,
  Plus,
  MapPin,
  Package,
  AlertTriangle,
  Clock,
  Edit3,
  Trash2,
  ArrowLeft,
  Loader2,
  X,
  CheckCircle2,
  AlertCircle,
  Filter,
  Minus,
  Ban,
} from 'lucide-react';

interface Medicine {
  id: string;
  tenant_id: string;
  medicine_name: string;
  potency: string | null;
  form: string | null;
  brand: string | null;
  pack_size: string | null;
  rack_no: string | null;
  shelf_no: string | null;
  box_no: string | null;
  stock_qty: number;
  low_stock_alert: number;
  buy_price: number;
  sell_price: number;
  expiry_date: string | null;
  batch_no: string | null;
  created_at: string;
  updated_at: string;
}

const POTENCY_SUGGESTIONS = [
  'Q (Mother Tincture)',
  '3X',
  '6X',
  '12X',
  '30X',
  '200X',
  '6C',
  '30C',
  '200C',
  '1M',
  '10M',
  '50M',
  'CM',
  'LM1',
  'Combination / Patent',
];

const FORM_OPTIONS = [
  'Dilution',
  'Mother Tincture (Q)',
  'Biochemic Tablet',
  'Trituration',
  'Drops / Patent',
  'Syrup',
  'Ointment / Cream',
  'Globules',
  'Bio-Combination',
];

const BRAND_SUGGESTIONS = [
  'Dr. Reckeweg (Germany)',
  'Dr. Willmar Schwabe (Germany)',
  'Adel Pekana (Germany)',
  'SBL (India)',
  'WSI (India)',
  'New Life',
  'Hahnemann (BD)',
  'Local / Other',
];

const PACK_SUGGESTIONS = [
  '10ml',
  '20ml',
  '30ml',
  '100ml',
  '450ml',
  '25g',
  '100g',
  '450g',
  '1 Dram',
  '2 Dram',
  '1 Tube',
];

const INITIAL_FORM = {
  medicine_name: '',
  potency: '',
  form: '',
  brand: '',
  pack_size: '',
  rack_no: '',
  shelf_no: '',
  box_no: '',
  stock_qty: '',
  low_stock_alert: '',
  buy_price: '',
  sell_price: '',
  expiry_date: '',
  batch_no: '',
};

function getExpiryStatus(expiryDate: string | null): 'expired' | 'soon' | 'ok' | 'none' {
  if (!expiryDate) return 'none';
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exp = new Date(expiryDate);
  exp.setHours(0, 0, 0, 0);
  const diffDays = Math.ceil((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return 'expired';
  if (diffDays <= 60) return 'soon';
  return 'ok';
}

export default function InventoryPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [loading, setLoading] = useState(true);
  const [tenantId, setTenantId] = useState<string | null>(null);
  const [shopName, setShopName] = useState('HomeoRack Pro');
  const [medicines, setMedicines] = useState<Medicine[]>([]);

  // Search & Filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'expiring_soon' | 'expired'>('all');
  const [rackFilter, setRackFilter] = useState<string>('all');

  // Modal states
  const [modalOpen, setModalOpen] = useState(false);
  const [editingMed, setEditingMed] = useState<Medicine | null>(null);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Toast / feedback
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  function showToast(type: 'success' | 'error', text: string) {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3500);
  }

  const fetchMedicines = useCallback(
    async (tId: string) => {
      const { data, error } = await supabase
        .from('medicines')
        .select('*')
        .eq('tenant_id', tId)
        .order('medicine_name', { ascending: true });

      if (error) {
        showToast('error', error.message);
        return;
      }
      setMedicines((data as Medicine[]) || []);
    },
    [supabase]
  );

  useEffect(() => {
    async function init() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace('/login');
        return;
      }

      const { data: prof } = await supabase
        .from('profiles')
        .select('tenant_id, tenants(name)')
        .eq('id', user.id)
        .single();

      if (!prof?.tenant_id) {
        router.replace('/dashboard');
        return;
      }

      const tenant = Array.isArray(prof.tenants) ? prof.tenants[0] : prof.tenants;
      setTenantId(prof.tenant_id);
      if (tenant?.name) setShopName(tenant.name);

      await fetchMedicines(prof.tenant_id);
      setLoading(false);
    }

    init();
  }, [router, supabase, fetchMedicines]);

  // Unique rack numbers for dropdown filter
  const uniqueRacks = useMemo(() => {
    const set = new Set<string>();
    medicines.forEach((m) => {
      if (m.rack_no?.trim()) set.add(m.rack_no.trim());
    });
    return Array.from(set).sort();
  }, [medicines]);

  // Stats
  const stats = useMemo(() => {
    let totalUnits = 0;
    let lowCount = 0;
    let expiringSoonCount = 0;
    let expiredCount = 0;

    medicines.forEach((m) => {
      totalUnits += m.stock_qty || 0;
      if ((m.stock_qty || 0) <= (m.low_stock_alert ?? 5)) lowCount++;
      const expStatus = getExpiryStatus(m.expiry_date);
      if (expStatus === 'soon') expiringSoonCount++;
      if (expStatus === 'expired') expiredCount++;
    });

    return {
      totalItems: medicines.length,
      totalUnits,
      lowCount,
      expiringSoonCount,
      expiredCount,
    };
  }, [medicines]);

  // Filtered medicines
  const filteredMedicines = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return medicines.filter((m) => {
      if (stockFilter === 'low' && (m.stock_qty || 0) > (m.low_stock_alert ?? 5)) {
        return false;
      }

      if (stockFilter === 'expiring_soon') {
        if (getExpiryStatus(m.expiry_date) !== 'soon') return false;
      }

      if (stockFilter === 'expired') {
        if (getExpiryStatus(m.expiry_date) !== 'expired') return false;
      }

      if (rackFilter !== 'all' && (m.rack_no?.trim() || '') !== rackFilter) {
        return false;
      }

      if (!q) return true;

      const searchable = [
        m.medicine_name,
        m.potency,
        m.form,
        m.brand,
        m.pack_size,
        m.rack_no,
        m.shelf_no,
        m.box_no,
        m.batch_no,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return searchable.includes(q);
    });
  }, [medicines, searchQuery, stockFilter, rackFilter]);

  function openAddModal() {
    setEditingMed(null);
    setFormData(INITIAL_FORM);
    setModalOpen(true);
  }

  function openEditModal(med: Medicine) {
    setEditingMed(med);
    setFormData({
      medicine_name: med.medicine_name || '',
      potency: med.potency || '',
      form: med.form || '',
      brand: med.brand || '',
      pack_size: med.pack_size || '',
      rack_no: med.rack_no || '',
      shelf_no: med.shelf_no || '',
      box_no: med.box_no || '',
      stock_qty: String(med.stock_qty ?? 0),
      low_stock_alert: String(med.low_stock_alert ?? 5),
      buy_price: med.buy_price ? String(med.buy_price) : '',
      sell_price: med.sell_price ? String(med.sell_price) : '',
      expiry_date: med.expiry_date || '',
      batch_no: med.batch_no || '',
    });
    setModalOpen(true);
  }

  async function handleSaveMedicine(e: React.FormEvent) {
    e.preventDefault();
    if (!tenantId) return;

    if (!formData.medicine_name.trim()) {
      showToast('error', 'Medicine name is required.');
      return;
    }

    setSaving(true);

    const payload = {
      tenant_id: tenantId,
      medicine_name: formData.medicine_name.trim(),
      potency: formData.potency.trim() || null,
      form: formData.form.trim() || null,
      brand: formData.brand.trim() || null,
      pack_size: formData.pack_size.trim() || null,
      rack_no: formData.rack_no.trim() || null,
      shelf_no: formData.shelf_no.trim() || null,
      box_no: formData.box_no.trim() || null,
      stock_qty: Math.max(0, parseInt(formData.stock_qty, 10) || 0),
      low_stock_alert: Math.max(0, parseInt(formData.low_stock_alert, 10) || 5),
      buy_price: Number(formData.buy_price) || 0,
      sell_price: Number(formData.sell_price) || 0,
      expiry_date: formData.expiry_date.trim() ? formData.expiry_date : null,
      batch_no: formData.batch_no.trim() || null,
      updated_at: new Date().toISOString(),
    };

    if (editingMed) {
      const { error } = await supabase
        .from('medicines')
        .update(payload)
        .eq('id', editingMed.id);

      if (error) {
        showToast('error', error.message);
        setSaving(false);
        return;
      }
      showToast('success', `${payload.medicine_name} updated!`);
    } else {
      const { error } = await supabase.from('medicines').insert(payload);

      if (error) {
        showToast('error', error.message);
        setSaving(false);
        return;
      }
      showToast('success', `${payload.medicine_name} added to rack!`);
    }

    await fetchMedicines(tenantId);
    setSaving(false);
    setModalOpen(false);
  }

  async function handleQuickStock(med: Medicine, delta: number) {
    const nextQty = Math.max(0, (med.stock_qty || 0) + delta);
    if (nextQty === med.stock_qty) return;

    setBusyId(med.id);
    const { error } = await supabase
      .from('medicines')
      .update({ stock_qty: nextQty, updated_at: new Date().toISOString() })
      .eq('id', med.id);

    if (error) {
      showToast('error', error.message);
    } else {
      setMedicines((prev) =>
        prev.map((item) =>
          item.id === med.id ? { ...item, stock_qty: nextQty } : item
        )
      );
    }
    setBusyId(null);
  }

  async function handleDelete(med: Medicine) {
    const ok = window.confirm(
      `Delete "${med.medicine_name} ${med.potency || ''}" from inventory?`
    );
    if (!ok) return;

    setBusyId(med.id);
    const { error } = await supabase.from('medicines').delete().eq('id', med.id);

    if (error) {
      showToast('error', error.message);
    } else {
      setMedicines((prev) => prev.filter((item) => item.id !== med.id));
      showToast('success', `${med.medicine_name} deleted.`);
    }
    setBusyId(null);
  }

  const estimatedProfit =
    (Number(formData.sell_price) || 0) - (Number(formData.buy_price) || 0);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex items-center gap-2 text-slate-600 text-sm font-medium">
          <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
          Loading Medicine Rack Inventory...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-12">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 px-4 py-3 rounded-xl shadow-lg text-sm font-semibold border ${
            toast.type === 'success'
              ? 'bg-emerald-600 text-white border-emerald-500'
              : 'bg-red-600 text-white border-red-500'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4" />
          ) : (
            <AlertCircle className="w-4 h-4" />
          )}
          {toast.text}
        </div>
      )}

      {/* Top Navbar */}
      <header className="bg-slate-900 text-white border-b border-slate-800 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition"
              title="Back to Dashboard"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center">
              <Pill className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <h1 className="font-bold text-base leading-tight">
                Medicine & Rack Locator
              </h1>
              <p className="text-xs text-slate-400">{shopName}</p>
            </div>
          </div>

          <button
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold shadow-sm transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Medicine
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Compact Summary Strip */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
          <button
            onClick={() => setStockFilter('all')}
            className={`text-left rounded-xl p-4 border flex items-center justify-between transition cursor-pointer ${
              stockFilter === 'all'
                ? 'bg-emerald-50/70 border-emerald-400 ring-2 ring-emerald-200'
                : 'bg-white border-slate-200 hover:border-emerald-300'
            }`}
          >
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase">Total Remedies</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{stats.totalItems}</p>
            </div>
            <Package className="w-6 h-6 text-emerald-600" />
          </button>

          <div className="bg-white rounded-xl p-4 border border-slate-200 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase">Total Units</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{stats.totalUnits}</p>
            </div>
            <Pill className="w-6 h-6 text-blue-600" />
          </div>

          <button
            onClick={() => setStockFilter(stockFilter === 'low' ? 'all' : 'low')}
            className={`text-left rounded-xl p-4 border flex items-center justify-between transition cursor-pointer ${
              stockFilter === 'low'
                ? 'bg-amber-50 border-amber-400 ring-2 ring-amber-200'
                : 'bg-white border-slate-200 hover:border-amber-300'
            }`}
          >
            <div>
              <p className="text-xs font-semibold text-amber-700 uppercase">Low Stock</p>
              <p className="text-2xl font-bold text-amber-600 mt-1">{stats.lowCount}</p>
            </div>
            <AlertTriangle className="w-6 h-6 text-amber-500" />
          </button>

          <button
            onClick={() =>
              setStockFilter(stockFilter === 'expiring_soon' ? 'all' : 'expiring_soon')
            }
            className={`text-left rounded-xl p-4 border flex items-center justify-between transition cursor-pointer ${
              stockFilter === 'expiring_soon'
                ? 'bg-orange-50 border-orange-400 ring-2 ring-orange-200'
                : 'bg-white border-slate-200 hover:border-orange-300'
            }`}
          >
            <div>
              <p className="text-xs font-semibold text-orange-700 uppercase">
                Expiring Soon
              </p>
              <p className="text-2xl font-bold text-orange-600 mt-1">
                {stats.expiringSoonCount}
              </p>
            </div>
            <Clock className="w-6 h-6 text-orange-500" />
          </button>

          <button
            onClick={() => setStockFilter(stockFilter === 'expired' ? 'all' : 'expired')}
            className={`text-left rounded-xl p-4 border flex items-center justify-between transition cursor-pointer col-span-2 md:col-span-1 ${
              stockFilter === 'expired'
                ? 'bg-red-50 border-red-400 ring-2 ring-red-200'
                : 'bg-white border-slate-200 hover:border-red-300'
            }`}
          >
            <div>
              <p className="text-xs font-semibold text-red-700 uppercase">Expired</p>
              <p className="text-2xl font-bold text-red-600 mt-1">{stats.expiredCount}</p>
            </div>
            <Ban className="w-6 h-6 text-red-500" />
          </button>
        </div>

        {/* Instant Search & Filter Bar */}
        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-3">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-5 h-5 text-emerald-600 absolute left-3.5 top-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Type medicine name, potency (200C, Q), brand (Reckeweg), or rack (A-1)..."
                className="w-full pl-11 pr-10 py-2.5 rounded-xl border-2 border-slate-200 focus:border-emerald-500 focus:outline-none text-sm font-medium text-slate-900"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-3 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={stockFilter}
                onChange={(e) =>
                  setStockFilter(
                    e.target.value as 'all' | 'low' | 'expiring_soon' | 'expired'
                  )
                }
                className="px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="all">All Status</option>
                <option value="low">Low Stock ({stats.lowCount})</option>
                <option value="expiring_soon">
                  Expiring Soon ({stats.expiringSoonCount})
                </option>
                <option value="expired">Expired ({stats.expiredCount})</option>
              </select>

              <div className="relative">
                <Filter className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <select
                  value={rackFilter}
                  onChange={(e) => setRackFilter(e.target.value)}
                  className="pl-9 pr-8 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="all">All Racks</option>
                  {uniqueRacks.map((rack) => (
                    <option key={rack} value={rack}>
                      Rack: {rack}
                    </option>
                  ))}
                </select>
              </div>

              {(stockFilter !== 'all' || rackFilter !== 'all' || searchQuery) && (
                <button
                  onClick={() => {
                    setStockFilter('all');
                    setRackFilter('all');
                    setSearchQuery('');
                  }}
                  className="px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Medicines List */}
        {filteredMedicines.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-3">
              <MapPin className="w-7 h-7" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">
              {medicines.length === 0
                ? 'Your Medicine Rack is Empty'
                : 'No Matching Medicines Found'}
            </h3>
            <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
              {medicines.length === 0
                ? 'Add your first remedy with Rack, Shelf, and Box number to experience instant 1-second locating.'
                : 'Try searching a different remedy name, potency, or reset the filters.'}
            </p>
            {medicines.length === 0 && (
              <button
                onClick={openAddModal}
                className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm transition cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add First Medicine
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredMedicines.map((med) => {
              const isLow = (med.stock_qty || 0) <= (med.low_stock_alert ?? 5);
              const expStatus = getExpiryStatus(med.expiry_date);

              return (
                <div
                  key={med.id}
                  className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md hover:border-emerald-300 transition p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    {/* Top Row: Name + Potency Badge */}
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-lg text-slate-900 leading-snug">
                          {med.medicine_name}
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {[med.brand, med.form, med.pack_size]
                            .filter(Boolean)
                            .join(' • ')}
                        </p>
                      </div>
                      {med.potency && (
                        <span className="shrink-0 px-2.5 py-1 rounded-lg bg-slate-900 text-emerald-400 text-xs font-bold">
                          {med.potency}
                        </span>
                      )}
                    </div>

                    {/* Prominent Rack / Shelf / Box Locator Badge */}
                    <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2.5 flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                        <MapPin className="w-4 h-4" />
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold text-emerald-950">
                        <span>
                          RACK:{' '}
                          <span className="text-emerald-700 text-sm">
                            {med.rack_no || '—'}
                          </span>
                        </span>
                        <span className="text-emerald-300">|</span>
                        <span>
                          SHELF:{' '}
                          <span className="text-emerald-700 text-sm">
                            {med.shelf_no || '—'}
                          </span>
                        </span>
                        <span className="text-emerald-300">|</span>
                        <span>
                          BOX:{' '}
                          <span className="text-emerald-700 text-sm">
                            {med.box_no || '—'}
                          </span>
                        </span>
                      </div>
                    </div>

                    {/* Price & Expiry Info */}
                    <div className="flex items-center justify-between text-xs pt-1">
                      <div>
                        <span className="text-slate-500">Sell Price: </span>
                        <span className="font-bold text-slate-900 text-sm">
                          ৳{Number(med.sell_price || 0).toLocaleString()}
                        </span>
                        {med.buy_price > 0 && (
                          <span className="text-slate-400 ml-1.5">
                            (Buy ৳{Number(med.buy_price).toLocaleString()})
                          </span>
                        )}
                      </div>

                      {med.expiry_date && (
                        <span
                          className={`px-2 py-0.5 rounded-md font-semibold ${
                            expStatus === 'expired'
                              ? 'bg-red-100 text-red-700'
                              : expStatus === 'soon'
                                ? 'bg-orange-100 text-orange-700'
                                : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {expStatus === 'expired'
                            ? 'Expired: '
                            : expStatus === 'soon'
                              ? 'Soon: '
                              : 'Exp: '}
                          {med.expiry_date}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Bottom Row: Quick Stock Control & Edit/Delete */}
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        disabled={busyId === med.id || med.stock_qty <= 0}
                        onClick={() => handleQuickStock(med, -1)}
                        className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 flex items-center justify-center text-slate-700 cursor-pointer"
                        title="Decrease stock"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>

                      <span
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                          isLow
                            ? 'bg-amber-100 text-amber-800 border border-amber-300'
                            : 'bg-slate-100 text-slate-800'
                        }`}
                      >
                        Stock: {med.stock_qty}
                      </span>

                      <button
                        disabled={busyId === med.id}
                        onClick={() => handleQuickStock(med, 1)}
                        className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-emerald-100 hover:text-emerald-700 disabled:opacity-40 flex items-center justify-center text-slate-700 cursor-pointer"
                        title="Increase stock"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => openEditModal(med)}
                        className="p-2 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition cursor-pointer"
                        title="Edit medicine"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        disabled={busyId === med.id}
                        onClick={() => handleDelete(med)}
                        className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                        title="Delete medicine"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Add / Edit Medicine Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl border border-slate-200 overflow-hidden my-8">
            <div className="bg-slate-900 px-6 py-4 flex items-center justify-between text-white">
              <div className="flex items-center gap-2.5">
                <Pill className="w-5 h-5 text-emerald-400" />
                <h2 className="font-bold text-base">
                  {editingMed ? 'Edit Medicine Details' : 'Add New Medicine to Rack'}
                </h2>
              </div>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleSaveMedicine}
              className="p-6 space-y-5 max-h-[80vh] overflow-y-auto"
            >
              {/* Section 1: Remedy Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Medicine / Remedy Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.medicine_name}
                    onChange={(e) =>
                      setFormData({ ...formData, medicine_name: e.target.value })
                    }
                    placeholder="e.g., Arnica Montana, Bryonia Alba, R-11"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Potency
                  </label>
                  <input
                    list="potency-list"
                    value={formData.potency}
                    onChange={(e) =>
                      setFormData({ ...formData, potency: e.target.value })
                    }
                    placeholder="e.g., 30C, 200C, Q"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <datalist id="potency-list">
                    {POTENCY_SUGGESTIONS.map((p) => (
                      <option key={p} value={p} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Form
                  </label>
                  <select
                    value={formData.form}
                    onChange={(e) =>
                      setFormData({ ...formData, form: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="">Select form (Optional)...</option>
                    {FORM_OPTIONS.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Company / Brand
                  </label>
                  <input
                    list="brand-list"
                    value={formData.brand}
                    onChange={(e) =>
                      setFormData({ ...formData, brand: e.target.value })
                    }
                    placeholder="e.g., Dr. Reckeweg (Germany)"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <datalist id="brand-list">
                    {BRAND_SUGGESTIONS.map((b) => (
                      <option key={b} value={b} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Pack Size
                  </label>
                  <input
                    list="pack-list"
                    value={formData.pack_size}
                    onChange={(e) =>
                      setFormData({ ...formData, pack_size: e.target.value })
                    }
                    placeholder="e.g., 30ml, 25g, 1 Dram"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <datalist id="pack-list">
                    {PACK_SUGGESTIONS.map((p) => (
                      <option key={p} value={p} />
                    ))}
                  </datalist>
                </div>
              </div>

              {/* Section 2: Physical Rack Location */}
              <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-4">
                <p className="text-xs font-bold text-emerald-900 uppercase flex items-center gap-1.5 mb-3">
                  <MapPin className="w-4 h-4 text-emerald-600" />
                  Physical Rack Location
                </p>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Rack No
                    </label>
                    <input
                      type="text"
                      value={formData.rack_no}
                      onChange={(e) =>
                        setFormData({ ...formData, rack_no: e.target.value })
                      }
                      placeholder="e.g., A-1"
                      className="w-full px-3 py-2 rounded-lg border border-emerald-300 bg-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Shelf No
                    </label>
                    <input
                      type="text"
                      value={formData.shelf_no}
                      onChange={(e) =>
                        setFormData({ ...formData, shelf_no: e.target.value })
                      }
                      placeholder="e.g., 2"
                      className="w-full px-3 py-2 rounded-lg border border-emerald-300 bg-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Box / Row
                    </label>
                    <input
                      type="text"
                      value={formData.box_no}
                      onChange={(e) =>
                        setFormData({ ...formData, box_no: e.target.value })
                      }
                      placeholder="e.g., B-04"
                      className="w-full px-3 py-2 rounded-lg border border-emerald-300 bg-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>
              </div>

              {/* Section 3: Stock, Pricing & Expiry */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Stock Qty
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={formData.stock_qty}
                    onChange={(e) =>
                      setFormData({ ...formData, stock_qty: e.target.value })
                    }
                    placeholder="0"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Low Alert At
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formData.low_stock_alert}
                    onChange={(e) =>
                      setFormData({ ...formData, low_stock_alert: e.target.value })
                    }
                    placeholder="5"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Buy Price (৳)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={formData.buy_price}
                    onChange={(e) =>
                      setFormData({ ...formData, buy_price: e.target.value })
                    }
                    placeholder="0"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Sell Price (৳)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={formData.sell_price}
                    onChange={(e) =>
                      setFormData({ ...formData, sell_price: e.target.value })
                    }
                    placeholder="0"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Expiry Date (Optional)
                  </label>
                  <input
                    type="date"
                    value={formData.expiry_date}
                    onChange={(e) =>
                      setFormData({ ...formData, expiry_date: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Batch No (Optional)
                  </label>
                  <input
                    type="text"
                    value={formData.batch_no}
                    onChange={(e) =>
                      setFormData({ ...formData, batch_no: e.target.value })
                    }
                    placeholder="e.g., B-2026-09"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              {(Number(formData.buy_price) > 0 || Number(formData.sell_price) > 0) && (
                <div className="text-xs font-semibold px-3.5 py-2 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-between">
                  <span>Estimated Profit per Unit:</span>
                  <span
                    className={
                      estimatedProfit >= 0 ? 'text-emerald-700' : 'text-red-600'
                    }
                  >
                    ৳{estimatedProfit.toFixed(2)}
                  </span>
                </div>
              )}

              {/* Footer Buttons */}
              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white text-sm font-semibold flex items-center gap-2 shadow-sm cursor-pointer"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {editingMed ? 'Update Medicine' : 'Save Medicine'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}