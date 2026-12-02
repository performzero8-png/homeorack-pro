'use client';

import { useEffect, useState } from 'react';
import {
  Download,
  X,
  Share,
  MoreVertical,
  Smartphone,
  Copy,
  Check,
} from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt: () => Promise<void>;
}

interface NavigatorWithStandalone extends Navigator {
  standalone?: boolean;
}

export default function InstallAppButton() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [visible, setVisible] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isInAppBrowser, setIsInAppBrowser] = useState(false);
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const nav = window.navigator as NavigatorWithStandalone;
    const ua = nav.userAgent.toLowerCase();

    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      nav.standalone === true;

    if (isStandalone) return;

    const dismissed = sessionStorage.getItem('hr_install_dismissed') === '1';
    const iosDevice = /iphone|ipad|ipod/.test(ua);
    const inApp =
      /fban|fbav|instagram|whatsapp|messenger|line|wv/.test(ua) ||
      (ua.includes('android') && ua.includes('; wv)'));
    const isMobile = /android|iphone|ipad|ipod|mobile/.test(ua);

    const timer = window.setTimeout(() => {
      setIsIOS(iosDevice);
      setIsInAppBrowser(inApp);
      if (!dismissed && (isMobile || iosDevice)) {
        setVisible(true);
      }
    }, 0);

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      if (sessionStorage.getItem('hr_install_dismissed') !== '1') {
        setVisible(true);
      }
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setVisible(false);
      setShowGuideModal(false);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  async function handleInstallClick() {
    if (deferredPrompt) {
      setInstalling(true);
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === 'accepted') {
          setVisible(false);
        }
        setDeferredPrompt(null);
      } catch {
        setShowGuideModal(true);
      } finally {
        setInstalling(false);
      }
      return;
    }

    setShowGuideModal(true);
  }

  function handleDismiss() {
    sessionStorage.setItem('hr_install_dismissed', '1');
    setVisible(false);
    setShowGuideModal(false);
  }

  async function handleCopyUrl() {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  if (!visible && !showGuideModal) return null;

  return (
    <>
      {visible && (
        <div className="fixed bottom-4 right-4 z-50 flex items-center gap-1.5 rounded-full bg-slate-900 text-white pl-4 pr-2 py-2 shadow-2xl border border-emerald-500/40">
          <button
            type="button"
            onClick={handleInstallClick}
            disabled={installing}
            className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-white hover:text-emerald-300 transition cursor-pointer"
          >
            <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-emerald-500 text-slate-950">
              <Download className="w-3.5 h-3.5" />
            </span>
            <span>{installing ? 'Installing...' : 'Install App'}</span>
          </button>

          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Hide install button"
            className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {showGuideModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden text-slate-900">
            <div className="bg-slate-900 text-white px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center">
                  <Smartphone className="w-4 h-4 text-emerald-400" />
                </div>
                <div>
                  <h3 className="text-sm font-bold leading-tight">
                    Install HomeoRack Pro
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Full-screen mobile app
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-sm">
              {isInAppBrowser ? (
                <div className="space-y-3">
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Tumi ekhon WhatsApp/Messenger-er bhitore link-ta khulecho.
                    App install korte <strong>Google Chrome</strong>-e open koro:
                  </p>
                  <ol className="space-y-2 text-xs text-slate-800 list-decimal pl-4">
                    <li>
                      Upore danpasher <strong>⋮</strong> menu tap kore{' '}
                      <strong>Open in Chrome</strong> select koro.
                    </li>
                    <li>
                      Chrome-e open hole niche <strong>Install App</strong>{' '}
                      button-e tap korlei install hoye jabe.
                    </li>
                  </ol>
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="w-full py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <Check className="w-4 h-4" />
                        Link Copied! Paste in Chrome
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        Copy App Link
                      </>
                    )}
                  </button>
                </div>
              ) : isIOS ? (
                <ol className="space-y-2.5 text-xs text-slate-700">
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 font-bold flex items-center justify-center shrink-0">
                      1
                    </span>
                    <span>
                      Safari browser-er ekdom niche{' '}
                      <strong className="inline-flex items-center gap-0.5 text-slate-900">
                        Share <Share className="w-3.5 h-3.5" />
                      </strong>{' '}
                      icon-e tap koro.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 font-bold flex items-center justify-center shrink-0">
                      2
                    </span>
                    <span>
                      Ektu scroll kore <strong>Add to Home Screen</strong> tap
                      kore upore <strong>Add</strong> dao.
                    </span>
                  </li>
                </ol>
              ) : (
                <ol className="space-y-2.5 text-xs text-slate-700">
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 font-bold flex items-center justify-center shrink-0">
                      1
                    </span>
                    <span>
                      Chrome-er upore danpasher{' '}
                      <strong className="inline-flex items-center gap-0.5 text-slate-900">
                        Menu <MoreVertical className="w-3.5 h-3.5" />
                      </strong>{' '}
                      icon-e tap koro.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 font-bold flex items-center justify-center shrink-0">
                      2
                    </span>
                    <span>
                      <strong>Add to Home screen</strong> (ba{' '}
                      <strong>Install app</strong>) tap kore{' '}
                      <strong>Install</strong> select koro.
                    </span>
                  </li>
                </ol>
              )}

              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}