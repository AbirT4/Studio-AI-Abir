import React, { useState } from 'react';
import { CheckCircle2, Cloud, LogIn, LogOut, X } from 'lucide-react';
import { CloudUserInfo, FirebaseConfigData } from '../../types/studio';

interface FirebaseSettingsModalProps {
  open: boolean;
  onClose: () => void;
  config: FirebaseConfigData | null;
  cloudUser: CloudUserInfo | null;
  isAdmin?: boolean;
  onGoogleSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export const FirebaseSettingsModal: React.FC<FirebaseSettingsModalProps> = ({
  open,
  onClose,
  cloudUser,
  isAdmin = false,
  onGoogleSignIn,
  onSignOut,
}) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!open) return null;

  const handleSignIn = async () => {
    setError(null);
    setSuccessMsg(null);
    setBusy(true);
    try {
      await onGoogleSignIn();
      setSuccessMsg('Signed in with Google. Your studio records & invoices now sync across devices.');
    } catch (err: any) {
      setError(err?.message || 'Google Sign-In failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    setError(null);
    setSuccessMsg(null);
    setBusy(true);
    try {
      await onSignOut();
      setSuccessMsg('Signed out cleanly. Your session has been closed.');
    } catch (err: any) {
      setError(err?.message || 'Sign out failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="studio-overlay-enter fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs">
      <div className="studio-modal-enter w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Cloud className="h-4 w-4 text-[#0F4C81] dark:text-[#F4B400]" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Cloud Account &amp; Access
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          Your Google Sign-In stays saved automatically across visits. Sign out anytime to switch accounts.
        </p>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/60">
          {cloudUser ? (
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {cloudUser.photoURL ? (
                  <img
                    src={cloudUser.photoURL}
                    alt={cloudUser.displayName || 'User'}
                    className="h-9 w-9 rounded-full object-cover border border-slate-200 dark:border-slate-700"
                  />
                ) : (
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0F4C81] text-xs font-bold text-white">
                    {(cloudUser.displayName || cloudUser.email || 'U').charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{cloudUser.displayName || 'Studio Owner'}</span>
                    <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold text-slate-800 dark:bg-slate-700 dark:text-amber-300 shrink-0">
                      {isAdmin ? 'ADMIN' : 'MEMBER'}
                    </span>
                  </div>
                  <div className="truncate text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    {cloudUser.email}
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={handleSignOut}
                className="studio-btn inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 cursor-pointer shrink-0"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <div className="text-xs text-slate-600 dark:text-slate-300">
                Not signed in — currently saving locally in browser.
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={handleSignIn}
                className="studio-btn inline-flex items-center gap-1.5 rounded-lg bg-[#0F4C81] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0c3d68] disabled:opacity-50 cursor-pointer shrink-0"
              >
                <LogIn className="h-3.5 w-3.5" />
                {busy ? 'Signing in...' : 'Sign In with Google'}
              </button>
            </div>
          )}
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-300">
            {error}
          </div>
        )}
        {successMsg && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:border-emerald-900/40 dark:bg-emerald-950/30 dark:text-emerald-300">
            {successMsg}
          </div>
        )}

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={onClose}
            className="studio-btn rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
