import React, { Suspense, useMemo, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  ChevronRight,
  Clock,
  LayoutGrid,
  Loader2,
  LogIn,
  LogOut,
  Mail,
  MessageCircle,
  Moon,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { CloudUserInfo, LiveSiteConfig, UserAccessRecord } from '../../types/studio';
import { getLiveMergedStudioFeatures } from '../../utils/studioFeatures';
import { lazyWithRetry } from '../../utils/modulePreloader';

const DemoStudioModal = lazyWithRetry(() =>
  import('../modals/DemoStudioModal').then((m) => ({ default: m.DemoStudioModal }))
);

interface StudioAccessGateProps {
  authLoading: boolean;
  accessLoading: boolean;
  cloudUser: CloudUserInfo | null;
  userAccess: UserAccessRecord | null;
  registrationError?: string | null;
  shopName: string;
  tagline: string;
  liveSiteConfig: LiveSiteConfig;
  hasActiveAnnouncement: boolean;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onOpenAnnouncement: () => void;
  onGoogleSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onRefreshStatus: () => Promise<void>;
}

export const StudioAccessGate: React.FC<StudioAccessGateProps> = ({
  authLoading,
  accessLoading,
  cloudUser,
  userAccess,
  registrationError = null,
  shopName,
  tagline,
  liveSiteConfig,
  hasActiveAnnouncement,
  darkMode,
  onToggleDarkMode,
  onOpenAnnouncement,
  onGoogleSignIn,
  onSignOut,
  onRefreshStatus,
}) => {
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [demoOpen, setDemoOpen] = useState(false);

  const liveDemoCount = useMemo(
    () => getLiveMergedStudioFeatures(liveSiteConfig).length,
    [liveSiteConfig]
  );

  const handleSignIn = async () => {
    setError(null);
    setBusy(true);
    try {
      await onGoogleSignIn();
    } catch (err: any) {
      setError(
        err?.message ||
          'Google Sign-In সম্পন্ন হয়নি। পপআপ ব্লক করা থাকলে অনুগ্রহ করে অনুমতি দিন এবং আবার চেষ্টা করুন।'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRefresh = async () => {
    setError(null);
    setRefreshing(true);
    try {
      await onRefreshStatus();
    } catch (err: any) {
      setError(err?.message || 'অ্যাকাউন্ট স্ট্যাটাস রিফ্রেশ করা যায়নি।');
    } finally {
      setRefreshing(false);
    }
  };

  const handleSignOut = async () => {
    setError(null);
    setBusy(true);
    try {
      await onSignOut();
    } catch (err: any) {
      setError(err?.message || 'Sign out করা যায়নি।');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen min-h-dvh flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Clean Top Bar */}
      <header className="flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0F4C81] text-sm font-bold text-[#F4B400]">
            AS
          </div>
          <span className="truncate font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
            {shopName || 'ABIR STUDIO AI'}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {hasActiveAnnouncement && (
            <button
              type="button"
              onClick={onOpenAnnouncement}
              className="studio-btn inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-700/60 dark:bg-amber-950/50 dark:text-amber-200 cursor-pointer whitespace-nowrap"
            >
              <BellRing className="h-3.5 w-3.5" />
              <span>নতুন আপডেট</span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label="Toggle color theme"
            className="studio-btn inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-amber-300 cursor-pointer"
          >
            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Main Centered Gate Viewport */}
      <main className="flex flex-1 items-center justify-center p-4 sm:p-6">
        {(authLoading || (cloudUser && accessLoading)) && (
          <div className="studio-modal-enter w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <Loader2 className="mx-auto h-8 w-8 animate-spin text-[#0F4C81] dark:text-[#F4B400]" />
            <h2 className="mt-4 font-display text-base font-bold text-slate-900 dark:text-white">
              স্টুডিও অ্যাকাউন্ট যাচাই হচ্ছে...
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Checking saved sign-in and approval status
            </p>
          </div>
        )}

        {!authLoading && !cloudUser && (
          <div className="studio-modal-enter w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg dark:border-slate-800 dark:bg-slate-900">
            <div className="relative overflow-hidden bg-gradient-to-br from-[#0A1F38] via-[#0F4C81] to-[#163D6B] px-6 py-6 text-white">
              <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-[#F4B400]/15 blur-2xl" />
              <div className="relative flex items-center gap-2 text-xs font-bold tracking-wider text-[#F4B400] uppercase">
                <ShieldCheck className="h-4 w-4" />
                <span>Verified Member Access</span>
              </div>
              <h1 className="relative mt-2 font-display text-xl font-extrabold tracking-tight text-white">
                {shopName || 'ABIR STUDIO AI'}
              </h1>
              <p className="relative mt-1 text-xs leading-relaxed text-sky-100">
                {tagline ||
                  'All-in-One Digital Shop Assistant · Batch Photo Studio, NID, Ready Docs, CV & Handwriting OCR'}
              </p>
            </div>

            <div className="space-y-4 p-6">
              <p className="text-center text-xs text-slate-600 dark:text-slate-300">
                টুলস ব্যবহার করতে Google দিয়ে Sign In করুন (অ্যাডমিন অনুমোদন সাপেক্ষে)।
              </p>

              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-300">
                  {error}
                </div>
              )}

              <button
                type="button"
                disabled={busy}
                onClick={handleSignIn}
                className="studio-btn flex w-full items-center justify-center gap-2.5 rounded-xl bg-[#0F4C81] px-4 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#0c3d68] disabled:opacity-60 cursor-pointer"
              >
                {busy ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[#F4B400]" />
                ) : (
                  <LogIn className="h-4 w-4 text-[#F4B400]" />
                )}
                <span>{busy ? 'Signing In...' : 'Sign In with Google'}</span>
              </button>

              {/* Demo Studio Ai — Live Read-Only Feature Showcase */}
              <button
                type="button"
                onClick={() => setDemoOpen(true)}
                className="studio-btn group flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left hover:border-[#0F4C81]/50 hover:bg-sky-50/60 dark:border-slate-700 dark:bg-slate-800/80 dark:hover:border-[#F4B400]/50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0F4C81]/10 text-[#0F4C81] dark:bg-[#F4B400]/15 dark:text-[#F4B400]">
                    <LayoutGrid className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-display text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                      ABIR STUDIO AI Demo
                    </div>
                    <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                      কী কী কাজ করা যায় দেখুন (
                      <span className="font-semibold text-[#0F4C81] dark:text-[#F4B400] tabular-nums">
                        {liveDemoCount}
                      </span>{' '}
                      টি লাইভ সার্ভিস)
                    </div>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[#0F4C81] dark:group-hover:text-[#F4B400]" />
              </button>

              {hasActiveAnnouncement && (
                <button
                  type="button"
                  onClick={onOpenAnnouncement}
                  className="studio-btn flex w-full items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200 cursor-pointer"
                >
                  <BellRing className="h-3.5 w-3.5" />
                  <span>সর্বশেষ আপডেট ও নোটিশ দেখুন</span>
                </button>
              )}
            </div>
          </div>
        )}

        {!authLoading && cloudUser && !accessLoading && userAccess && (
          <div className="studio-modal-enter w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg dark:border-slate-800 dark:bg-slate-900">
            <div
              className={`px-6 py-5 text-white ${
                userAccess.approvalStatus === 'rejected'
                  ? 'bg-gradient-to-br from-red-900 to-red-800'
                  : 'bg-gradient-to-br from-[#0A1F38] via-[#0F4C81] to-[#163D6B]'
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-[#F4B400] uppercase">
                {userAccess.approvalStatus === 'rejected' ? (
                  <ShieldAlert className="h-4 w-4" />
                ) : (
                  <Clock className="h-4 w-4" />
                )}
                <span>
                  {userAccess.approvalStatus === 'rejected'
                    ? 'Access Suspended'
                    : 'Admin Approval Waiting List'}
                </span>
              </div>
              <h2 className="mt-1.5 font-display text-lg sm:text-xl font-bold text-white">
                {userAccess.approvalStatus === 'rejected'
                  ? 'আপনার অ্যাক্সেস অনুমোদিত নয়'
                  : 'অ্যাকাউন্ট অ্যাডমিন অনুমোদনের অপেক্ষায়'}
              </h2>
            </div>

            <div className="space-y-4 p-6">
              {/* Signed-In User Card */}
              <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-800/70">
                {cloudUser.photoURL ? (
                  <img
                    src={cloudUser.photoURL}
                    alt={cloudUser.displayName || 'User'}
                    className="h-10 w-10 rounded-full border border-slate-200 object-cover dark:border-slate-700"
                  />
                ) : (
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0F4C81] text-sm font-bold text-white">
                    {(cloudUser.displayName || cloudUser.email || 'U').charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-bold text-slate-900 dark:text-white">
                    {cloudUser.displayName || 'Studio User'}
                  </div>
                  <div className="truncate font-mono text-xs text-slate-500 dark:text-slate-400">
                    {cloudUser.email}
                  </div>
                </div>
                <span
                  className={`rounded-md px-2 py-1 text-[11px] font-bold uppercase ${
                    userAccess.approvalStatus === 'rejected'
                      ? 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                      : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                  }`}
                >
                  {userAccess.approvalStatus}
                </span>
              </div>

              <div className="space-y-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {userAccess.approvalStatus === 'rejected' ? (
                  <p>
                    দুঃখিত, এই অ্যাকাউন্টের জন্য স্টুডিও অ্যাক্সেস স্থগিত বা বাতিল করা হয়েছে। পুনরায় অনুমোদনের জন্য অ্যাডমিনের সাথে যোগাযোগ করুন।
                  </p>
                ) : userAccess.docExists === false ? (
                  <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                    আপনার রিকোয়েস্ট এখনো অ্যাডমিন প্যানেলে সেভ হয়নি। নিচের <strong>Send Request &amp; Check</strong> বাটনে ক্লিক করে রিকোয়েস্ট পাঠান।
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      <span>অ্যাডমিন প্যানেলে (rarobiulalom@gmail.com) রিকোয়েস্ট পৌঁছে গেছে</span>
                    </div>
                    <p>
                      আপনার অ্যাকাউন্টটি অ্যাডমিন অনুমোদনের ওয়েটিং লিস্টে যুক্ত হয়েছে। অ্যাডমিন অ্যাপ্রুভ করার সাথে সাথেই এই পেজটি স্বয়ংক্রিয়ভাবে আনলক হয়ে যাবে — আপনাকে বারবার লগইন করতে হবে না।
                    </p>
                  </div>
                )}
                {userAccess.note && (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    <span className="font-semibold">Admin Note: </span>
                    {userAccess.note}
                  </div>
                )}
              </div>

              {(error || registrationError) && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-300">
                  {error || registrationError}
                </div>
              )}

              {/* Direct Contact for Quick Approval via Admin Gmail & WhatsApp */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/50 space-y-2">
                <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  সরাসরি অ্যাডমিন Gmail (rarobiulalom@gmail.com) বা WhatsApp-এ জানাতে চাইলে:
                </div>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={`https://mail.google.com/mail/?view=cm&fs=1&to=rarobiulalom@gmail.com&su=${encodeURIComponent(
                      `ABIR STUDIO AI Approval Request: ${cloudUser.email || ''}`
                    )}&body=${encodeURIComponent(
                      `Hello Admin,\n\nI just signed in to ABIR STUDIO AI and requested account approval.\nName: ${
                        cloudUser.displayName || 'Studio User'
                      }\nEmail: ${cloudUser.email || ''}\n\nPlease approve my account from the Admin Panel.`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="studio-btn inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#0F4C81] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0c3d68] whitespace-nowrap"
                  >
                    <Mail className="h-3.5 w-3.5 text-[#F4B400]" />
                    <span>Notify Admin Gmail</span>
                  </a>
                  <a
                    href={`https://wa.me/8801824221511?text=${encodeURIComponent(
                      `Hello ABIR STUDIO AI Admin, please approve my account: ${cloudUser.email || ''}`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="studio-btn inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>WhatsApp: 01824221511</span>
                  </a>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={refreshing || busy}
                  onClick={handleRefresh}
                  className="studio-btn flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F4C81] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0c3d68] disabled:opacity-60 cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                  <span>
                    {refreshing
                      ? 'Syncing...'
                      : userAccess.docExists === false
                      ? 'Send Request & Check'
                      : 'Check Approval Status'}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSignOut}
                  className="studio-btn inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setDemoOpen(true)}
                className="studio-btn group flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-left hover:border-[#0F4C81]/50 hover:bg-sky-50/60 dark:border-slate-800 dark:bg-slate-800/60 dark:hover:border-[#F4B400]/50 cursor-pointer"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <LayoutGrid className="h-4 w-4 shrink-0 text-[#0F4C81] dark:text-[#F4B400]" />
                  <span className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                    ABIR STUDIO AI — ওয়েবসাইটের সকল কাজের তালিকা ({liveDemoCount})
                  </span>
                </div>
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform duration-150 group-hover:translate-x-0.5" />
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Global Copyright Footer */}
      <footer className="border-t border-slate-200 bg-white/90 px-4 py-3.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900/90 dark:text-slate-300">
        <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-2 text-center sm:flex-row sm:text-left">
          <div className="font-semibold tracking-wide text-slate-800 dark:text-slate-100">
            ALL RIGHTS RESERVED &ldquo;ABIR STUDIO AI&rdquo; 2027
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
            <a
              href="https://wa.me/8801824221511"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-medium text-emerald-700 hover:underline dark:text-emerald-400"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>WhatsApp: 01824221511</span>
            </a>
            <span className="hidden text-slate-300 sm:inline dark:text-slate-700">|</span>
            <a
              href="mailto:gfx.rabiul@gmail.com"
              className="inline-flex items-center gap-1.5 font-medium text-[#0F4C81] hover:underline dark:text-[#F4B400]"
            >
              <Mail className="h-3.5 w-3.5" />
              <span>Mail: gfx.rabiul@gmail.com</span>
            </a>
          </div>
        </div>
      </footer>

      {demoOpen && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
              <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-5 py-3.5 text-xs font-semibold text-slate-800 shadow-lg dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
                <Loader2 className="h-4 w-4 animate-spin text-[#0F4C81] dark:text-[#F4B400]" />
                <span>ABIR STUDIO AI ডেমো লোড হচ্ছে...</span>
              </div>
            </div>
          }
        >
          <DemoStudioModal
            open={demoOpen}
            onClose={() => setDemoOpen(false)}
            liveSiteConfig={liveSiteConfig}
            shopName={shopName}
            canSignIn={!cloudUser}
            onSignInClick={() => {
              setDemoOpen(false);
              void handleSignIn();
            }}
          />
        </Suspense>
      )}
    </div>
  );
};
