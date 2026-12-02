'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase';
import {
  Pill,
  Mail,
  Lock,
  Store,
  User,
  Phone,
  Loader2,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
} from 'lucide-react';

const OWNER_EMAIL = 'performzero8@gmail.com';

// Normalize & validate all Bangladesh SIM operators (013-019, 11 digits)
function normalizeBDPhone(raw: string): string | null {
  const digits = raw.replace(/[\s\-()]/g, '');
  let normalized = digits;

  if (normalized.startsWith('+880')) {
    normalized = '0' + normalized.slice(4);
  } else if (normalized.startsWith('880')) {
    normalized = '0' + normalized.slice(3);
  }

  if (/^01[3-9]\d{8}$/.test(normalized)) {
    return normalized;
  }
  return null;
}

export default function LoginPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [step, setStep] = useState<'form' | 'otp'>('form');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [shopName, setShopName] = useState('');
  const [phone, setPhone] = useState('');
  const [otpCode, setOtpCode] = useState('');

  async function redirectByRole(userId: string, userEmail?: string | null) {
    if (userEmail?.toLowerCase() === OWNER_EMAIL) {
      router.replace('/admin');
      return;
    }

    const { data: profile, error } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', userId)
      .single();

    if (error || !profile) {
      router.replace('/dashboard');
      return;
    }

    if (profile.role === 'super_admin') {
      router.replace('/admin');
    } else {
      router.replace('/dashboard');
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setLoading(true);

    const cleanEmail = email.trim().toLowerCase();

    try {
      if (mode === 'login') {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });

        if (error) {
          const msg = error.message.toLowerCase();
          if (msg.includes('email not confirmed')) {
            setErrorMsg(
              'Your email is not verified yet. Enter the 6-digit code sent to your email or click Resend.'
            );
            setStep('otp');
          } else if (msg.includes('invalid login credentials')) {
            setErrorMsg(
              'Incorrect email or password. Please check again or click "Forgot password?" to reset with a 6-digit code.'
            );
          } else {
            setErrorMsg(error.message);
          }
          setLoading(false);
          return;
        }

        if (data.user) {
          await redirectByRole(data.user.id, data.user.email);
        }
      } else {
        if (!shopName.trim() || !fullName.trim()) {
          setErrorMsg('Please enter both your Full Name and Pharmacy / Chamber Name.');
          setLoading(false);
          return;
        }

        const validPhone = normalizeBDPhone(phone);
        if (!validPhone) {
          setErrorMsg(
            'Please enter a valid 11-digit Bangladesh mobile number (013, 014, 015, 016, 017, 018, or 019).'
          );
          setLoading(false);
          return;
        }

        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: {
              full_name: fullName.trim(),
              shop_name: shopName.trim(),
              phone: validPhone,
            },
          },
        });

        if (error) {
          setErrorMsg(error.message);
          setLoading(false);
          return;
        }

        if (data.session && data.user) {
          await redirectByRole(data.user.id, data.user.email);
        } else {
          setSuccessMsg(
            `A 6-digit verification code has been sent to ${cleanEmail}. Please enter it below.`
          );
          setStep('otp');
          setOtpCode('');
          setLoading(false);
        }
      }
    } catch {
      setErrorMsg('Something went wrong. Please try again.');
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const cleanCode = otpCode.trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      setErrorMsg('Please enter the 6-digit numeric code from your email.');
      return;
    }

    setLoading(true);
    const cleanEmail = email.trim().toLowerCase();

    try {
      const { data, error } = await supabase.auth.verifyOtp({
        email: cleanEmail,
        token: cleanCode,
        type: 'signup',
      });

      if (error) {
        setErrorMsg(error.message || 'Invalid or expired code. Please try again.');
        setLoading(false);
        return;
      }

      if (data.user) {
        await redirectByRole(data.user.id, data.user.email);
      } else {
        setSuccessMsg('Email verified! You can now sign in.');
        setStep('form');
        setMode('login');
        setLoading(false);
      }
    } catch {
      setErrorMsg('Verification failed. Please try again.');
      setLoading(false);
    }
  }

  async function handleResendCode() {
    setErrorMsg('');
    setSuccessMsg('');
    setResending(true);

    const cleanEmail = email.trim().toLowerCase();
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: cleanEmail,
      });

      if (error) {
        setErrorMsg(error.message);
      } else {
        setSuccessMsg(`A new 6-digit code has been sent to ${cleanEmail}.`);
      }
    } catch {
      setErrorMsg('Could not resend code. Please try again.');
    }

    setResending(false);
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-200">
        <div className="bg-slate-900 px-6 py-7 text-center">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-emerald-500/20 border border-emerald-400/30 mb-3">
            <Pill className="w-6 h-6 text-emerald-400" />
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            HomeoRack <span className="text-emerald-400">Pro</span>
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Smart Homeopathy Rack, POS &amp; Chamber Manager
          </p>
        </div>

        {step === 'form' ? (
          <>
            <div className="grid grid-cols-2 bg-slate-100 p-1.5 m-6 mb-2 rounded-xl">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setErrorMsg('');
                  setSuccessMsg('');
                }}
                className={`py-2.5 text-sm font-semibold rounded-lg transition cursor-pointer ${
                  mode === 'login'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setErrorMsg('');
                  setSuccessMsg('');
                }}
                className={`py-2.5 text-sm font-semibold rounded-lg transition cursor-pointer ${
                  mode === 'signup'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Register Pharmacy
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 pt-4 space-y-4">
              {errorMsg && (
                <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {successMsg && (
                <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
                  <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{successMsg}</span>
                </div>
              )}

              {mode === 'signup' && (
                <>
                  <div>
                    <label
                      htmlFor="shop-name"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Pharmacy / Chamber Name
                    </label>
                    <div className="relative">
                      <Store className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                      <input
                        id="shop-name"
                        type="text"
                        required
                        autoComplete="organization"
                        value={shopName}
                        onChange={(e) => setShopName(e.target.value)}
                        placeholder="e.g., Shifa Homeo Hall"
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="full-name"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Owner / Doctor Name
                      </label>
                      <div className="relative">
                        <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                        <input
                          id="full-name"
                          type="text"
                          required
                          autoComplete="name"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Dr. Nazmul"
                          className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="mobile-number"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Mobile Number (BD)
                      </label>
                      <div className="relative">
                        <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                        <input
                          id="mobile-number"
                          type="tel"
                          required
                          autoComplete="tel"
                          inputMode="numeric"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="017XXXXXXXX"
                          className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                        />
                      </div>
                    </div>
                  </div>
                </>
              )}

              <div>
                <label
                  htmlFor="email-address"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    id="email-address"
                    type="email"
                    required
                    autoComplete="email"
                    autoCapitalize="none"
                    autoCorrect="off"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="password-input"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Password
                  </label>
                  {mode === 'login' && (
                    <Link
                      href="/reset-password"
                      className="text-xs font-semibold text-emerald-600 hover:text-emerald-700"
                    >
                      Forgot password?
                    </Link>
                  )}
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    id="password-input"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-300 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white font-semibold py-3 rounded-xl flex items-center justify-center gap-2 transition shadow-md cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Please wait...
                  </>
                ) : (
                  <>
                    {mode === 'login' ? 'Sign In to Dashboard' : 'Create Pharmacy Account'}
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          </>
        ) : (
          <form onSubmit={handleVerifyOtp} className="p-6 space-y-4">
            <div className="text-center">
              <div className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-emerald-100 text-emerald-700 mb-2">
                <KeyRound className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-bold text-slate-900">Verify Your Email</h2>
              <p className="text-xs text-slate-500 mt-1">
                Enter the 6-digit code sent to{' '}
                <span className="font-semibold text-slate-800">{email}</span>
              </p>
            </div>

            {errorMsg && (
              <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="otp-code"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                6-Digit Verification Code
              </label>
              <input
                id="otp-code"
                type="text"
                required
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
                className="w-full px-4 py-3 text-center text-2xl font-bold tracking-[0.5em] rounded-xl border-2 border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
              />
            </div>

            <button
              type="submit"
              disabled={loading || otpCode.length !== 6}
              className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-300 text-white font-semibold py-3 rounded-xl flex items-center justify-center gap-2 transition shadow-md cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Verifying...
                </>
              ) : (
                <>
                  Verify &amp; Continue
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>

            <div className="flex items-center justify-between pt-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  setStep('form');
                  setErrorMsg('');
                  setSuccessMsg('');
                }}
                className="text-slate-500 hover:text-slate-800 font-medium cursor-pointer"
              >
                &larr; Change email
              </button>

              <button
                type="button"
                disabled={resending}
                onClick={handleResendCode}
                className="inline-flex items-center gap-1 text-emerald-600 hover:text-emerald-700 font-semibold disabled:text-slate-400 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} />
                {resending ? 'Sending...' : 'Resend Code'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}