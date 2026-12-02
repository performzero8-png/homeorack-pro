'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Shield, Trash2, Lock, X, AlertTriangle } from 'lucide-react';
import { createClient } from '@/lib/supabase';

const OWNER_EMAIL = 'performzero8@gmail.com';

export default function AccountSecurityBar() {
  const router = useRouter();
  const [userEmail, setUserEmail] = useState<string>('');
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      if (data?.user?.email) {
        setUserEmail(data.user.email.toLowerCase());
      }
    });
  }, []);

  const isOwner = userEmail === OWNER_EMAIL;

  async function handleConfirmDelete() {
    if (confirmText.trim().toUpperCase() !== 'DELETE') return;
    setDeleting(true);
    try {
      const supabase = createClient();
      const subject = encodeURIComponent('HomeoRack Pro - Account Deletion Request');
      const body = encodeURIComponent(
        `Please permanently delete my HomeoRack Pro account and all associated pharmacy data.\n\nRegistered Email: ${userEmail}`
      );
      window.location.href = `mailto:${OWNER_EMAIL}?subject=${subject}&body=${body}`;
      await supabase.auth.signOut();
      router.push('/login');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <div className="mt-8 pt-5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          {isOwner && (
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-emerald-400 font-semibold shadow-sm transition"
            >
              <Shield className="w-3.5 h-3.5" />
              Main Owner Panel
            </Link>
          )}

          <Link
            href="/privacy"
            className="inline-flex items-center gap-1.5 text-slate-500 hover:text-slate-900 font-medium transition"
          >
            <Lock className="w-3.5 h-3.5" />
            Privacy & Security
          </Link>
        </div>

        {!isOwner && userEmail && (
          <button
            type="button"
            onClick={() => {
              setConfirmText('');
              setShowDeleteModal(true);
            }}
            className="inline-flex items-center gap-1.5 text-rose-600 hover:text-rose-700 font-semibold transition cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete Account
          </button>
        )}
      </div>

      {showDeleteModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden text-slate-900">
            <div className="bg-rose-600 text-white px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" />
                <h3 className="text-sm font-bold">Delete Account</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                className="p-1 rounded-lg hover:bg-rose-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs text-slate-600">
              <p className="leading-relaxed">
                This will initiate permanent deletion of your account (
                <strong className="text-slate-900">{userEmail}</strong>) and all
                pharmacy records. Type{' '}
                <strong className="text-rose-600">DELETE</strong> below to confirm:
              </p>

              <input
                type="text"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder="Type DELETE"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500"
              />

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowDeleteModal(false)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={confirmText.trim().toUpperCase() !== 'DELETE' || deleting}
                  onClick={handleConfirmDelete}
                  className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white font-semibold cursor-pointer"
                >
                  {deleting ? 'Processing...' : 'Confirm Delete'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}