import Link from 'next/link';
import { ShieldCheck, ArrowLeft, Lock, Database, Trash2 } from 'lucide-react';

export const metadata = {
  title: 'Privacy Policy | HomeoRack Pro',
  description: 'Data security, privacy, and account deletion policy for HomeoRack Pro.',
};

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 py-10 px-4">
      <div className="max-w-3xl mx-auto bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="bg-slate-900 text-white px-6 py-8">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs text-emerald-400 hover:text-emerald-300 font-semibold mb-4"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to HomeoRack Pro
          </Link>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">Privacy & Security Policy</h1>
              <p className="text-xs text-slate-400 mt-0.5">
                Last Updated: November 2026 • HomeoRack Pro
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-6 text-sm text-slate-700 leading-relaxed">
          <section className="space-y-2">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Database className="w-4 h-4 text-emerald-600" />
              1. Information We Collect
            </h2>
            <p>
              HomeoRack Pro collects only the information required to operate your
              homeopathic pharmacy and chamber management system: account details
              (name, email, phone, pharmacy name), medicine inventory, rack
              locations, POS sales records, and optional patient/visit notes
              entered by authorized practitioners.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Lock className="w-4 h-4 text-emerald-600" />
              2. Data Security & Tenant Isolation
            </h2>
            <p>
              All data is transmitted over encrypted HTTPS/TLS connections and
              stored in a secured cloud database with strict Row Level Security
              (RLS). Every pharmacy&apos;s inventory, sales, and patient records
              are strictly isolated so no other pharmacy or unauthorized user can
              access your data. We never sell or rent your data to third parties.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Trash2 className="w-4 h-4 text-emerald-600" />
              3. Account & Data Deletion
            </h2>
            <p>
              Pharmacy owners may request complete deletion of their account and
              associated pharmacy records at any time by contacting our support
              team at{' '}
              <a
                href="mailto:performzero8@gmail.com"
                className="text-emerald-700 font-semibold hover:underline"
              >
                performzero8@gmail.com
              </a>
              . Verified deletion requests are processed within 7 business days.
            </p>
          </section>

          <section className="space-y-2 pt-2 border-t border-slate-200">
            <h2 className="text-base font-bold text-slate-900">4. Contact Us</h2>
            <p>
              For any security concerns, privacy questions, or support requests,
              email us at{' '}
              <a
                href="mailto:performzero8@gmail.com"
                className="text-emerald-700 font-semibold hover:underline"
              >
                performzero8@gmail.com
              </a>
              .
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}