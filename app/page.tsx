'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase';
import { Loader2, Pill } from 'lucide-react';

export default function HomePage() {
  const router = useRouter();

  useEffect(() => {
    async function checkAuth() {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace('/login');
        return;
      }

      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .single();

      if (profile?.role === 'super_admin') {
        router.replace('/admin');
      } else {
        router.replace('/dashboard');
      }
    }

    checkAuth();
  }, [router]);

  return (
    <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center text-white gap-3">
      <div className="w-12 h-12 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center">
        <Pill className="w-6 h-6 text-emerald-400" />
      </div>
      <div className="flex items-center gap-2 text-slate-300 text-sm">
        <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
        <span>Loading HomeoRack Pro...</span>
      </div>
    </div>
  );
}