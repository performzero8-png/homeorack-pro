'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase';
import { Lock, LogOut, PhoneCall, Loader2 } from 'lucide-react';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [checking, setChecking] = useState(true);
  const [locked, setLocked] = useState(false);
  const [pharmacyName, setPharmacyName] = useState('');

  useEffect(() => {
    async function checkLockStatus() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace('/login');
        return;
      }

      const { data: prof } = await supabase
        .from('profiles')
        .select('role, tenants(name, status)')
        .eq('id', user.id)
        .single();

      const tenant = Array.isArray(prof?.tenants)
        ? prof?.tenants[0]
        : prof?.tenants;

      if (prof?.role !== 'super_admin' && tenant?.status === 'suspended') {
        setPharmacyName(tenant?.name || 'Your Pharmacy');
        setLocked(true);
      }

      setChecking(false);
    }

    checkLockStatus();
  }, [router, supabase]);

  async function handleLogout() {
    await supabase.auth.signOut();
    router.replace('/login');
  }

  if (checking) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex items-center gap-2 text-slate-600 text-sm font-medium">
          <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
          Checking workspace access...
        </div>
      </div>
    );
  }

  if (locked) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl p-8 text-center shadow-2xl space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
            <Lock className="w-8 h-8" />
          </div>

          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Account Temporarily Locked
            </h1>
            <p className="text-sm text-slate-600 mt-2">
              <span className="font-semibold text-slate-800">{pharmacyName}</span>{' '}
              has been paused by the administrator. Please contact support to reactivate your access.
            </p>
          </div>

          <div className="pt-2 space-y-3">
            <a
              href="https://wa.me/8801895662254?text=Hello%20Admin,%20please%20reactivate%20my%20HomeoRack%20Pro%20account."
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition"
            >
              <PhoneCall className="w-4 h-4" />
              Contact Admin on WhatsApp
            </a>

            <button
              onClick={handleLogout}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Logout
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}