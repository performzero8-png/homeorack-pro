'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase';
import {
  ShoppingCart,
  Search,
  Plus,
  Minus,
  Trash2,
  ArrowLeft,
  Loader2,
  MapPin,
  Receipt,
  TrendingUp,
  Wallet,
  CreditCard,
  Printer,
  X,
  CheckCircle2,
  AlertCircle,
  Clock,
  Package,
} from 'lucide-react';

interface Medicine {
  id: string;
  medicine_name: string;
  potency: string | null;
  brand: string | null;
  pack_size: string | null;
  rack_no: string | null;
  shelf_no: string | null;
  box_no: string | null;
  stock_qty: number;
  buy_price: number;
  sell_price: number;
}

interface CartItem {
  medicine: Medicine;
  quantity: number;
}

interface SaleRecord {
  id: string;
  customer_name: string | null;
  customer_phone: string | null;
  subtotal: number;
  discount: number;
  total_amount: number;
  paid_amount: number;
  due_amount: number;
  total_profit: number;
  payment_method: string | null;
  created_at: string;
}

interface SaleItemRecord {
  id?: string;
  medicine_name: string;
  potency: string | null;
  quantity: number;
  sell_price: number;
  line_total: number;
}

interface ReceiptData {
  sale: SaleRecord;
  items: SaleItemRecord[];
  previousDue: number;
  totalDueBill: number;
}

const PAYMENT_METHODS = ['Cash', 'bKash', 'Nagad', 'Card', 'Due'];

function normalizeCustomerKey(name?: string | null, phone?: string | null): string | null {
  const cleanPhone = (phone || '').replace(/\D/g, '').trim();
  if (cleanPhone.length >= 6) return `phone:${cleanPhone}`;
  const cleanName = (name || '').trim().toLowerCase();
  if (!cleanName || cleanName === 'walk-in customer') return null;
  return `name:${cleanName}`;
}

export default function PosPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [loading, setLoading] = useState(true);
  const [tenantId, setTenantId] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [shopName, setShopName] = useState('HomeoRack Pro');
  const [shopPhone, setShopPhone] = useState('');

  const [activeTab, setActiveTab] = useState<'counter' | 'history'>('counter');
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [sales, setSales] = useState<SaleRecord[]>([]);

  // Counter state
  const [searchQuery, setSearchQuery] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [discountInput, setDiscountInput] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [paidInput, setPaidInput] = useState('');
  const [paidTouched, setPaidTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // History & Receipt state
  const [historyFilter, setHistoryFilter] = useState<'today' | 'all' | 'due'>('today');
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const [busySaleId, setBusySaleId] = useState<string | null>(null);

  // Toast
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  function showToast(type: 'success' | 'error', text: string) {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3500);
  }

  const fetchData = useCallback(
    async (tId: string) => {
      const [medsRes, salesRes] = await Promise.all([
        supabase
          .from('medicines')
          .select(
            'id, medicine_name, potency, brand, pack_size, rack_no, shelf_no, box_no, stock_qty, buy_price, sell_price'
          )
          .eq('tenant_id', tId)
          .order('medicine_name', { ascending: true }),
        supabase
          .from('sales')
          .select('*')
          .eq('tenant_id', tId)
          .order('created_at', { ascending: false })
          .limit(200),
      ]);

      if (medsRes.data) setMedicines(medsRes.data as Medicine[]);
      if (salesRes.data) setSales(salesRes.data as SaleRecord[]);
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
        .select('tenant_id, tenants(name, phone)')
        .eq('id', user.id)
        .single();

      if (!prof?.tenant_id) {
        router.replace('/dashboard');
        return;
      }

      const tenant = Array.isArray(prof.tenants) ? prof.tenants[0] : prof.tenants;
      setUserId(user.id);
      setTenantId(prof.tenant_id);
      if (tenant?.name) setShopName(tenant.name);
      if (tenant?.phone) setShopPhone(tenant.phone);

      await fetchData(prof.tenant_id);
      setLoading(false);
    }

    init();
  }, [router, supabase, fetchData]);

  // Calculate previous due for a customer from existing sales
  const getPreviousDueForCustomer = useCallback(
    (name: string, phone: string, excludeSaleId?: string) => {
      const targetKey = normalizeCustomerKey(name, phone);
      if (!targetKey) return 0;

      return sales.reduce((sum, s) => {
        if (excludeSaleId && s.id === excludeSaleId) return sum;
        const due = Number(s.due_amount || 0);
        if (due <= 0) return sum;
        const rowKey = normalizeCustomerKey(s.customer_name, s.customer_phone);
        return rowKey === targetKey ? sum + due : sum;
      }, 0);
    },
    [sales]
  );

  const currentCustomerPreviousDue = useMemo(
    () => getPreviousDueForCustomer(customerName, customerPhone),
    [getPreviousDueForCustomer, customerName, customerPhone]
  );

  // Cart totals
  const subtotal = useMemo(
    () =>
      cart.reduce(
        (sum, item) => sum + Number(item.medicine.sell_price || 0) * item.quantity,
        0
      ),
    [cart]
  );

  const discount = Math.min(subtotal, Math.max(0, Number(discountInput) || 0));
  const totalAmount = Math.max(0, subtotal - discount);

  function handleSelectPaymentMethod(method: string) {
    setPaymentMethod(method);
    if (method === 'Due') {
      setPaidTouched(true);
      setPaidInput('0');
    } else {
      setPaidTouched(false);
      setPaidInput('');
    }
  }

  // Auto-sync paid amount with total unless user manually typed a custom amount or picked Due
  const paidAmount = paidTouched
    ? Math.max(0, Number(paidInput) || 0)
    : totalAmount;
  const dueAmount = Math.max(0, totalAmount - paidAmount);
  const changeAmount = Math.max(0, paidAmount - totalAmount);
  const projectedTotalDueBill = currentCustomerPreviousDue + dueAmount;

  const grossProfit = useMemo(
    () =>
      cart.reduce(
        (sum, item) =>
          sum +
          (Number(item.medicine.sell_price || 0) -
            Number(item.medicine.buy_price || 0)) *
            item.quantity,
        0
      ),
    [cart]
  );
  const netProfit = grossProfit - discount;

  // Today's summary stats
  const todayStats = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);

    let todaySales = 0;
    let todayProfit = 0;
    let todayBills = 0;
    let totalDue = 0;

    sales.forEach((s) => {
      totalDue += Number(s.due_amount || 0);
      if (new Date(s.created_at) >= start) {
        todaySales += Number(s.total_amount || 0);
        todayProfit += Number(s.total_profit || 0);
        todayBills += 1;
      }
    });

    return { todaySales, todayProfit, todayBills, totalDue };
  }, [sales]);

  // Filtered medicines for POS picker
  const filteredMedicines = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return medicines;
    return medicines.filter((m) =>
      [m.medicine_name, m.potency, m.brand, m.rack_no, m.shelf_no, m.box_no]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [medicines, searchQuery]);

  // Filtered sales history
  const filteredSales = useMemo(() => {
    const dhakaFmt = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Dhaka',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const todayDhaka = dhakaFmt.format(new Date());

    return sales.filter((s) => {
      if (historyFilter === 'today') {
        return dhakaFmt.format(new Date(s.created_at)) === todayDhaka;
      }
      if (historyFilter === 'due') return Number(s.due_amount || 0) > 0;
      return true;
    });
  }, [sales, historyFilter]);

  function addToCart(med: Medicine) {
    if (med.stock_qty <= 0) {
      showToast('error', `${med.medicine_name} is out of stock!`);
      return;
    }

    setCart((prev) => {
      const existing = prev.find((i) => i.medicine.id === med.id);
      if (existing) {
        if (existing.quantity >= med.stock_qty) {
          showToast('error', `Only ${med.stock_qty} in stock for ${med.medicine_name}.`);
          return prev;
        }
        return prev.map((i) =>
          i.medicine.id === med.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, { medicine: med, quantity: 1 }];
    });
  }

  function updateCartQty(medId: string, delta: number) {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.medicine.id !== medId) return item;
          const nextQty = item.quantity + delta;
          if (nextQty > item.medicine.stock_qty) {
            showToast('error', `Max stock (${item.medicine.stock_qty}) reached.`);
            return item;
          }
          return { ...item, quantity: nextQty };
        })
        .filter((item) => item.quantity > 0)
    );
  }

  function removeFromCart(medId: string) {
    setCart((prev) => prev.filter((item) => item.medicine.id !== medId));
  }

  function clearCart() {
    setCart([]);
    setCustomerName('');
    setCustomerPhone('');
    setDiscountInput('');
    setPaymentMethod('Cash');
    setPaidInput('');
    setPaidTouched(false);
  }

  async function handleCheckout(e: React.FormEvent) {
    e.preventDefault();
    if (submitting || !tenantId || !userId || cart.length === 0) return;

    setSubmitting(true);

    try {
      const recordedPaid = Math.min(paidAmount, totalAmount);
      const recordedDue = Math.max(0, totalAmount - recordedPaid);
      const prevDue = getPreviousDueForCustomer(customerName, customerPhone);
      const combinedDueBill = prevDue + recordedDue;

      // 1. Create sale record
      const { data: newSale, error: saleError } = await supabase
        .from('sales')
        .insert({
          tenant_id: tenantId,
          sold_by: userId,
          customer_name: customerName.trim() || 'Walk-in Customer',
          customer_phone: customerPhone.trim() || null,
          subtotal,
          discount,
          total_amount: totalAmount,
          paid_amount: recordedPaid,
          due_amount: recordedDue,
          total_profit: netProfit,
          payment_method: paymentMethod,
        })
        .select()
        .single();

      if (saleError || !newSale) {
        showToast('error', saleError?.message || 'Could not save sale.');
        setSubmitting(false);
        return;
      }

      // 2. Insert sale_items
      const itemsPayload = cart.map((item) => {
        const buy = Number(item.medicine.buy_price || 0);
        const sell = Number(item.medicine.sell_price || 0);
        return {
          tenant_id: tenantId,
          sale_id: newSale.id,
          medicine_id: item.medicine.id,
          medicine_name: item.medicine.medicine_name,
          potency: item.medicine.potency,
          quantity: item.quantity,
          buy_price: buy,
          sell_price: sell,
          line_total: sell * item.quantity,
          line_profit: (sell - buy) * item.quantity,
        };
      });

      const { error: itemsError } = await supabase
        .from('sale_items')
        .insert(itemsPayload);

      if (itemsError) {
        showToast('error', `Sale saved, but items failed: ${itemsError.message}`);
      }

      // 3. Auto-deduct stock for each medicine
      await Promise.all(
        cart.map((item) => {
          const nextStock = Math.max(0, item.medicine.stock_qty - item.quantity);
          return supabase
            .from('medicines')
            .update({
              stock_qty: nextStock,
              updated_at: new Date().toISOString(),
            })
            .eq('id', item.medicine.id);
        })
      );

      // 4. Open printable receipt modal with Previous Due & Total Due Bill
      setReceipt({
        sale: newSale as SaleRecord,
        items: itemsPayload.map((i) => ({
          medicine_name: i.medicine_name,
          potency: i.potency,
          quantity: i.quantity,
          sell_price: i.sell_price,
          line_total: i.line_total,
        })),
        previousDue: prevDue,
        totalDueBill: combinedDueBill,
      });

      clearCart();
      await fetchData(tenantId);
      showToast('success', 'Bill saved & stock updated!');
    } catch {
      showToast('error', 'Checkout failed. Please try again.');
    }

    setSubmitting(false);
  }

  async function openSaleReceipt(sale: SaleRecord) {
    setBusySaleId(sale.id);
    const { data, error } = await supabase
      .from('sale_items')
      .select('id, medicine_name, potency, quantity, sell_price, line_total')
      .eq('sale_id', sale.id);

    if (error) {
      showToast('error', error.message);
    } else {
      const prevDue = getPreviousDueForCustomer(
        sale.customer_name || '',
        sale.customer_phone || '',
        sale.id
      );
      const thisDue = Number(sale.due_amount || 0);
      setReceipt({
        sale,
        items: (data as SaleItemRecord[]) || [],
        previousDue: prevDue,
        totalDueBill: prevDue + thisDue,
      });
    }
    setBusySaleId(null);
  }

  async function markDuePaid(sale: SaleRecord) {
    if (!tenantId) return;
    setBusySaleId(sale.id);
    const { error } = await supabase
      .from('sales')
      .update({
        paid_amount: sale.total_amount,
        due_amount: 0,
      })
      .eq('id', sale.id);

    if (error) {
      showToast('error', error.message);
    } else {
      showToast('success', 'Due marked as paid!');
      await fetchData(tenantId);
    }
    setBusySaleId(null);
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex items-center gap-2 text-slate-600 text-sm font-medium">
          <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
          Loading POS Counter...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-12">
      {/* Main UI (hidden during receipt print) */}
      <div className="print:hidden">
        {/* Toast */}
        {toast && (
          <div
            className={`fixed bottom-20 lg:bottom-5 right-5 z-50 flex items-center gap-2 px-4 py-3 rounded-xl shadow-lg text-sm font-semibold border ${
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
          <div className="max-w-7xl mx-auto px-3 sm:px-6 min-h-14 sm:h-16 py-2 sm:py-0 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <Link
                href="/dashboard"
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition shrink-0"
                title="Back to Dashboard"
              >
                <ArrowLeft className="w-4 h-4" />
              </Link>
              <div className="hidden sm:flex w-9 h-9 rounded-xl bg-blue-500/20 border border-blue-400/30 items-center justify-center shrink-0">
                <ShoppingCart className="w-5 h-5 text-blue-400" />
              </div>
              <div className="min-w-0">
                <h1 className="font-bold text-sm sm:text-base leading-tight truncate">
                  <span className="sm:hidden">POS</span>
                  <span className="hidden sm:inline">POS Billing &amp; Profit</span>
                </h1>
                <p className="text-xs text-slate-400 truncate">{shopName}</p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="bg-slate-800 p-1 rounded-xl flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('counter')}
                  className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    activeTab === 'counter'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Counter
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('history')}
                  className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    activeTab === 'history'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <span className="sm:hidden">Sales ({sales.length})</span>
                  <span className="hidden sm:inline">Sales &amp; Profit ({sales.length})</span>
                </button>
              </div>

              <Link
                href="/dashboard/inventory"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition"
              >
                <Package className="w-3.5 h-3.5 text-emerald-400" />
                Inventory
              </Link>
            </div>
          </div>
        </header>

        <main className="max-w-7xl mx-auto px-4 sm:px-6 py-4 sm:py-6 flex flex-col gap-5 sm:gap-6 pb-24 lg:pb-12">
          {/* Today's Live Financial Strip */}
          <div
            className={`grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 ${
              activeTab === 'counter' ? 'order-2 lg:order-1' : 'order-1'
            }`}
          >
            <div className="bg-white rounded-xl p-4 border border-slate-200 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-500 uppercase">
                  Today&apos;s Sales
                </p>
                <p className="text-2xl font-bold text-slate-900 mt-1">
                  ৳{todayStats.todaySales.toLocaleString()}
                </p>
              </div>
              <TrendingUp className="w-6 h-6 text-blue-600" />
            </div>

            <div className="bg-white rounded-xl p-4 border border-slate-200 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-emerald-700 uppercase">
                  Today&apos;s Profit
                </p>
                <p className="text-2xl font-bold text-emerald-600 mt-1">
                  ৳{todayStats.todayProfit.toLocaleString()}
                </p>
              </div>
              <Wallet className="w-6 h-6 text-emerald-600" />
            </div>

            <div className="bg-white rounded-xl p-4 border border-slate-200 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-500 uppercase">
                  Bills Today
                </p>
                <p className="text-2xl font-bold text-slate-900 mt-1">
                  {todayStats.todayBills}
                </p>
              </div>
              <Receipt className="w-6 h-6 text-indigo-600" />
            </div>

            <button
              type="button"
              onClick={() => {
                setActiveTab('history');
                setHistoryFilter('due');
              }}
              className="text-left bg-white hover:border-amber-400 rounded-xl p-4 border border-slate-200 flex items-center justify-between transition cursor-pointer"
            >
              <div>
                <p className="text-xs font-semibold text-amber-700 uppercase">
                  Total Due (Baki)
                </p>
                <p className="text-2xl font-bold text-amber-600 mt-1">
                  ৳{todayStats.totalDue.toLocaleString()}
                </p>
              </div>
              <CreditCard className="w-6 h-6 text-amber-500" />
            </button>
          </div>

          {activeTab === 'counter' ? (
            <div className="order-1 lg:order-2 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* LEFT: Medicine Picker (7 cols) */}
              <div className="lg:col-span-7 space-y-4">
                <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm">
                  <div className="relative">
                    <Search className="w-5 h-5 text-blue-600 absolute left-3.5 top-3" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search medicine to sell (name, potency, brand, rack)..."
                      className="w-full pl-11 pr-10 py-2.5 rounded-xl border-2 border-slate-200 focus:border-blue-500 focus:outline-none text-sm font-medium"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        className="absolute right-3 top-3 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {filteredMedicines.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center">
                    <p className="font-semibold text-slate-800">No medicines found</p>
                    <p className="text-xs text-slate-500 mt-1">
                      Add remedies in Inventory first so you can bill them here.
                    </p>
                    <Link
                      href="/dashboard/inventory"
                      className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
                    >
                      Go to Inventory
                    </Link>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {filteredMedicines.map((med) => {
                      const inCart = cart.find((c) => c.medicine.id === med.id);
                      const outOfStock = med.stock_qty <= 0;

                      return (
                        <div
                          key={med.id}
                          className={`bg-white rounded-2xl p-4 border transition flex flex-col justify-between gap-3 ${
                            inCart
                              ? 'border-blue-500 ring-2 ring-blue-100'
                              : 'border-slate-200 hover:border-blue-300'
                          }`}
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <h3 className="font-bold text-slate-900 text-sm leading-snug">
                                {med.medicine_name}
                              </h3>
                              {med.potency && (
                                <span className="shrink-0 px-2 py-0.5 rounded-md bg-slate-900 text-emerald-400 text-[11px] font-bold">
                                  {med.potency}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {[med.brand, med.pack_size].filter(Boolean).join(' • ')}
                            </p>

                            <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 text-[11px] font-bold">
                              <MapPin className="w-3 h-3 text-emerald-600" />
                              R:{med.rack_no || '—'} • S:{med.shelf_no || '—'} • B:
                              {med.box_no || '—'}
                            </div>
                          </div>

                          <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between">
                            <div>
                              <p className="font-bold text-slate-900 text-base">
                                ৳{Number(med.sell_price || 0).toLocaleString()}
                              </p>
                              <p
                                className={`text-[11px] font-semibold ${
                                  outOfStock ? 'text-red-600' : 'text-slate-500'
                                }`}
                              >
                                {outOfStock ? 'Out of Stock' : `In Stock: ${med.stock_qty}`}
                              </p>
                            </div>

                            <button
                              type="button"
                              disabled={outOfStock}
                              onClick={() => addToCart(med)}
                              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-semibold transition cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              {inCart ? `Add (${inCart.quantity})` : 'Add'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* RIGHT: Cart & Checkout (5 cols) */}
              <form
                id="pos-bill-section"
                onSubmit={handleCheckout}
                className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden sticky top-20 scroll-mt-20"
              >
                <div className="bg-slate-900 text-white px-5 py-3.5 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShoppingCart className="w-4 h-4 text-blue-400" />
                    <h2 className="font-bold text-sm">
                      Current Bill ({cart.reduce((s, i) => s + i.quantity, 0)} items)
                    </h2>
                  </div>
                  {cart.length > 0 && (
                    <button
                      type="button"
                      onClick={clearCart}
                      className="text-xs text-slate-400 hover:text-red-400 cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>

                <div className="p-5 space-y-4">
                  {/* Cart Items */}
                  {cart.length === 0 ? (
                    <div className="py-10 text-center text-slate-400 text-sm border border-dashed border-slate-200 rounded-xl">
                      Click <span className="font-semibold text-blue-600">+ Add</span> on any
                      medicine to start billing
                    </div>
                  ) : (
                    <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                      {cart.map((item) => (
                        <div
                          key={item.medicine.id}
                          className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold text-xs text-slate-900 truncate">
                              {item.medicine.medicine_name}{' '}
                              <span className="text-emerald-700">
                                {item.medicine.potency}
                              </span>
                            </p>
                            <p className="text-[11px] text-slate-500">
                              ৳{Number(item.medicine.sell_price).toLocaleString()} ×{' '}
                              {item.quantity} ={' '}
                              <span className="font-bold text-slate-800">
                                ৳
                                {(
                                  Number(item.medicine.sell_price) * item.quantity
                                ).toLocaleString()}
                              </span>
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.medicine.id, -1)}
                              className="w-6 h-6 rounded-md bg-white border border-slate-300 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-6 text-center text-xs font-bold">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.medicine.id, 1)}
                              className="w-6 h-6 rounded-md bg-white border border-slate-300 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeFromCart(item.medicine.id)}
                              className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Customer Info */}
                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Customer Name (Optional)
                        </label>
                        <input
                          type="text"
                          value={customerName}
                          onChange={(e) => setCustomerName(e.target.value)}
                          placeholder="Walk-in Customer"
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Phone (Optional)
                        </label>
                        <input
                          type="tel"
                          value={customerPhone}
                          onChange={(e) => setCustomerPhone(e.target.value)}
                          placeholder="017XXXXXXXX"
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                    </div>

                    {currentCustomerPreviousDue > 0 && (
                      <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between text-xs">
                        <span className="font-semibold text-amber-800">
                          Previous Due (আগের বকেয়া):
                        </span>
                        <span className="font-bold text-amber-900">
                          ৳{currentCustomerPreviousDue.toLocaleString()}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Payment Method */}
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1.5">
                      Payment Method
                    </label>
                    <div className="grid grid-cols-5 gap-1.5">
                      {PAYMENT_METHODS.map((method) => (
                        <button
                          key={method}
                          type="button"
                          onClick={() => handleSelectPaymentMethod(method)}
                          className={`py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                            paymentMethod === method
                              ? method === 'Due'
                                ? 'bg-amber-600 text-white border-amber-600'
                                : 'bg-slate-900 text-white border-slate-900'
                              : method === 'Due'
                              ? 'bg-amber-50 text-amber-800 border-amber-200 hover:border-amber-400'
                              : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'
                          }`}
                        >
                          {method}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Discount & Paid Inputs */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Discount (৳)
                      </label>
                      <input
                        type="number"
                        min="0"
                        max={subtotal}
                        value={discountInput}
                        onChange={(e) => setDiscountInput(e.target.value)}
                        placeholder="0"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Paid Amount (৳)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={paidTouched ? paidInput : String(totalAmount)}
                        onChange={(e) => {
                          setPaidTouched(true);
                          setPaidInput(e.target.value);
                        }}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>

                  {/* Totals Summary */}
                  <div className="bg-slate-50 rounded-xl p-3.5 space-y-1.5 text-xs border border-slate-200">
                    <div className="flex justify-between text-slate-600">
                      <span>Subtotal</span>
                      <span>৳{subtotal.toLocaleString()}</span>
                    </div>
                    {discount > 0 && (
                      <div className="flex justify-between text-red-600">
                        <span>Discount</span>
                        <span>-৳{discount.toLocaleString()}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-base font-bold text-slate-900 pt-1.5 border-t border-slate-200">
                      <span>Grand Total</span>
                      <span>৳{totalAmount.toLocaleString()}</span>
                    </div>
                    {dueAmount > 0 && (
                      <div className="flex justify-between text-amber-700 font-semibold">
                        <span>This Memo Due (বকেয়া)</span>
                        <span>৳{dueAmount.toLocaleString()}</span>
                      </div>
                    )}
                    {projectedTotalDueBill > 0 && (
                      <div className="flex justify-between text-amber-900 font-bold pt-1 border-t border-dashed border-amber-200">
                        <span>Total Due Bill (মোট বকেয়া)</span>
                        <span>৳{projectedTotalDueBill.toLocaleString()}</span>
                      </div>
                    )}
                    {changeAmount > 0 && (
                      <div className="flex justify-between text-blue-700 font-semibold">
                        <span>Return Change</span>
                        <span>৳{changeAmount.toLocaleString()}</span>
                      </div>
                    )}
                    {cart.length > 0 && (
                      <div className="flex justify-between text-emerald-700 font-semibold pt-1 border-t border-dashed border-slate-200">
                        <span>Your Net Profit (Private)</span>
                        <span>৳{netProfit.toLocaleString()}</span>
                      </div>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={cart.length === 0 || submitting}
                    className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Saving Sale...
                      </>
                    ) : (
                      <>
                        <Receipt className="w-4 h-4" />
                        Complete Sale (৳{totalAmount.toLocaleString()})
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          ) : (
            /* SALES & PROFIT HISTORY TAB */
            <div className="order-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-bold text-slate-900 flex items-center gap-2">
                  <Clock className="w-4 h-4 text-blue-600" />
                  Sales &amp; Profit Ledger
                </h2>

                <div className="flex items-center gap-1.5">
                  {(
                    [
                      { id: 'today', label: 'Today' },
                      { id: 'all', label: 'All Recent' },
                      { id: 'due', label: 'Due / Baki Only' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setHistoryFilter(f.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                        historyFilter === f.id
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredSales.length === 0 ? (
                <div className="p-12 text-center text-sm text-slate-500">
                  No sales recorded for this filter yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="px-5 py-3.5">Date &amp; Time</th>
                        <th className="px-5 py-3.5">Customer</th>
                        <th className="px-5 py-3.5">Method</th>
                        <th className="px-5 py-3.5">Total</th>
                        <th className="px-5 py-3.5">Due</th>
                        <th className="px-5 py-3.5">Profit</th>
                        <th className="px-5 py-3.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredSales.map((s) => (
                        <tr key={s.id} className="hover:bg-slate-50/70">
                          <td className="px-5 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                            {new Date(s.created_at).toLocaleString()}
                          </td>
                          <td className="px-5 py-3.5">
                            <p className="font-semibold text-slate-900 text-xs">
                              {s.customer_name || 'Walk-in Customer'}
                            </p>
                            {s.customer_phone && (
                              <p className="text-[11px] text-slate-500">
                                {s.customer_phone}
                              </p>
                            )}
                          </td>
                          <td className="px-5 py-3.5">
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs font-semibold">
                              {s.payment_method || 'Cash'}
                            </span>
                          </td>
                          <td className="px-5 py-3.5 font-bold text-slate-900">
                            ৳{Number(s.total_amount || 0).toLocaleString()}
                          </td>
                          <td className="px-5 py-3.5">
                            {Number(s.due_amount || 0) > 0 ? (
                              <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-xs font-bold">
                                ৳{Number(s.due_amount).toLocaleString()}
                              </span>
                            ) : (
                              <span className="text-xs text-emerald-600 font-semibold">
                                Paid
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-3.5 font-bold text-emerald-600">
                            ৳{Number(s.total_profit || 0).toLocaleString()}
                          </td>
                          <td className="px-5 py-3.5 text-right whitespace-nowrap space-x-2">
                            {Number(s.due_amount || 0) > 0 && (
                              <button
                                type="button"
                                disabled={busySaleId === s.id}
                                onClick={() => markDuePaid(s)}
                                className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white text-xs font-semibold transition cursor-pointer"
                              >
                                Mark Paid
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={busySaleId === s.id}
                              onClick={() => openSaleReceipt(s)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-600 hover:text-white text-xs font-semibold transition cursor-pointer"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              Receipt
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </main>

        {/* Mobile Floating View Bill Bar */}
        {activeTab === 'counter' && cart.length > 0 && (
          <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-slate-900 text-white border-t border-slate-800 px-4 py-3 shadow-2xl">
            <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] text-slate-300 font-medium">
                  {cart.reduce((s, i) => s + i.quantity, 0)} items in bill
                </p>
                <p className="text-lg font-bold leading-tight">
                  ৳{totalAmount.toLocaleString()}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  document
                    .getElementById('pos-bill-section')
                    ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }
                className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold flex items-center gap-2 shrink-0 cursor-pointer"
              >
                <ShoppingCart className="w-4 h-4" />
                View Bill
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Printable Customer Receipt Modal */}
      {receipt && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0">
          <style>{`
            @media print {
              @page {
                size: 105mm 148mm;
                margin: 0;
              }
            }
          `}</style>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm border border-slate-200 overflow-hidden print:shadow-none print:border print:border-slate-300 print:max-w-[360px] print:mx-auto print:rounded-none">
            {/* Top Modal Bar (hidden on print) */}
            <div className="px-4 py-2.5 bg-slate-800 text-white flex items-center justify-between print:hidden">
              <span className="font-bold text-xs flex items-center gap-1.5">
                <Receipt className="w-3.5 h-3.5 text-amber-400" />
                Compact Cash Memo
              </span>
              <button
                type="button"
                onClick={() => setReceipt(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Compact Modern Memo Header */}
            <div className="bg-slate-900 text-white px-5 py-4 print:bg-slate-900 print:text-white">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-amber-400">
                    Cash Memo
                  </p>
                  <h3 className="font-bold text-base leading-tight mt-0.5 truncate">
                    {shopName}
                  </h3>
                  {shopPhone && (
                    <p className="text-[11px] text-slate-300 mt-0.5">
                      Helpline: {shopPhone}
                    </p>
                  )}
                </div>
                <div className="text-right shrink-0">
                  <span className="inline-block px-2 py-0.5 rounded bg-white/10 font-mono text-[10px] font-bold text-amber-300">
                    #{receipt.sale.id.slice(0, 6).toUpperCase()}
                  </span>
                  <p className="text-[10px] text-slate-300 mt-1">
                    {new Date(receipt.sale.created_at).toLocaleDateString('en-GB', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    {new Date(receipt.sale.created_at).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                </div>
              </div>
            </div>

            {/* Memo Body */}
            <div className="p-4 space-y-3 text-xs">
              {/* Customer & Payment Strip */}
              <div className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
                <div className="min-w-0">
                  <p className="text-[10px] uppercase font-bold text-slate-400">
                    Customer
                  </p>
                  <p className="font-bold text-slate-900 truncate">
                    {receipt.sale.customer_name || 'Walk-in Customer'}
                  </p>
                  {receipt.sale.customer_phone && (
                    <p className="text-[10px] text-slate-500">
                      {receipt.sale.customer_phone}
                    </p>
                  )}
                </div>
                <div className="text-right shrink-0 space-y-1">
                  <span className="inline-block px-2 py-0.5 rounded-md bg-slate-900 text-white text-[10px] font-bold">
                    {receipt.sale.payment_method || 'Cash'}
                  </span>
                  <div>
                    {receipt.totalDueBill > 0 ? (
                      <span className="inline-block px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                        DUE
                      </span>
                    ) : (
                      <span className="inline-block px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 text-[10px] font-bold">
                        PAID
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Compact Itemized Table */}
              <table className="w-full text-[11px]">
                <thead>
                  <tr className="border-y border-slate-200 text-slate-500 uppercase text-[10px]">
                    <th className="py-1.5 text-left font-bold">Item</th>
                    <th className="py-1.5 text-center font-bold">Qty</th>
                    <th className="py-1.5 text-right font-bold">Rate</th>
                    <th className="py-1.5 text-right font-bold">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {receipt.items.map((item, idx) => (
                    <tr key={item.id || idx}>
                      <td className="py-1.5 pr-2 font-semibold text-slate-900">
                        {item.medicine_name}{' '}
                        {item.potency && (
                          <span className="text-emerald-700 font-bold">
                            {item.potency}
                          </span>
                        )}
                      </td>
                      <td className="py-1.5 text-center text-slate-700">
                        {item.quantity}
                      </td>
                      <td className="py-1.5 text-right text-slate-600">
                        ৳{Number(item.sell_price || 0).toLocaleString()}
                      </td>
                      <td className="py-1.5 text-right font-bold text-slate-900">
                        ৳{Number(item.line_total || 0).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Totals Box */}
              <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 space-y-1">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span>৳{Number(receipt.sale.subtotal || 0).toLocaleString()}</span>
                </div>
                {Number(receipt.sale.discount || 0) > 0 && (
                  <div className="flex justify-between text-rose-600">
                    <span>Discount</span>
                    <span>-৳{Number(receipt.sale.discount).toLocaleString()}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-sm text-slate-900 pt-1 border-t border-slate-200">
                  <span>Grand Total</span>
                  <span>৳{Number(receipt.sale.total_amount || 0).toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Paid</span>
                  <span>৳{Number(receipt.sale.paid_amount || 0).toLocaleString()}</span>
                </div>
                <div className="flex justify-between font-bold text-amber-700">
                  <span>This Memo Due</span>
                  <span>৳{Number(receipt.sale.due_amount || 0).toLocaleString()}</span>
                </div>
                {receipt.previousDue > 0 && (
                  <div className="flex justify-between text-slate-700">
                    <span>Previous Due</span>
                    <span>৳{receipt.previousDue.toLocaleString()}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-sm text-amber-900 pt-1 border-t border-dashed border-slate-300">
                  <span>Total Due Bill</span>
                  <span>৳{receipt.totalDueBill.toLocaleString()}</span>
                </div>
              </div>

              {/* Universal Bangla Thank You Message + Corner App Branding */}
              <div className="pt-2 border-t border-dashed border-slate-300 space-y-2">
                <p className="text-center text-[11px] font-medium text-slate-700 leading-relaxed">
                  ধন্যবাদ! মানসম্মত সেবার নিশ্চয়তায় আমরা সবসময় আপনার পাশে আছি।
                </p>
                <div className="flex justify-end">
                  <span className="text-[9px] font-semibold text-slate-400">
                    Powered by{' '}
                    <strong className="text-slate-600">HomeoRack Pro</strong>
                  </span>
                </div>
              </div>

              {/* Action Buttons (hidden on print) */}
              <div className="flex items-center justify-end gap-2 pt-1 print:hidden">
                <button
                  type="button"
                  onClick={() => setReceipt(null)}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print / Save PDF
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}