import React from 'react';
import { BellRing, ExternalLink, Sparkles, X } from 'lucide-react';
import { LiveAnnouncementConfig } from '../../types/studio';

interface LiveUpdatePopupModalProps {
  open: boolean;
  announcement: LiveAnnouncementConfig;
  onClose: () => void;
}

function isSafeHttpUrl(raw: string): boolean {
  const trimmed = (raw || '').trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const LiveUpdatePopupModal: React.FC<LiveUpdatePopupModalProps> = ({
  open,
  announcement,
  onClose,
}) => {
  if (!open) return null;

  const hasValidUrl = isSafeHttpUrl(announcement.ctaUrl);
  const formattedDate = announcement.updatedAtIso
    ? (() => {
        try {
          return new Date(announcement.updatedAtIso).toLocaleDateString('en-GB', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          });
        } catch {
          return '';
        }
      })()
    : '';

  return (
    <div
      className="studio-overlay-enter fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="live-update-popup-title"
    >
      <div className="studio-modal-enter w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        {/* Top Official Studio Header */}
        <div className="flex items-start justify-between gap-3 bg-gradient-to-br from-[#0A1F38] via-[#0F4C81] to-[#163D6B] px-5 py-4 text-white">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold tracking-wider text-[#F4B400] uppercase">
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>{announcement.badge || 'STUDIO UPDATE'}</span>
              {formattedDate && (
                <span className="font-mono font-normal text-sky-200 normal-case">
                  · {formattedDate}
                </span>
              )}
            </div>
            <h3
              id="live-update-popup-title"
              className="mt-1 font-display text-base sm:text-lg font-bold tracking-tight text-white"
            >
              {announcement.title || 'নতুন আপডেট ও ফিচার নোটিশ'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close update announcement"
            className="rounded-lg p-1.5 text-sky-100 hover:bg-white/15 hover:text-white cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Message Body */}
        <div className="max-h-[60vh] overflow-y-auto px-5 py-4 space-y-3">
          {announcement.message ? (
            <div className="whitespace-pre-line text-xs sm:text-sm leading-relaxed text-slate-700 dark:text-slate-200">
              {announcement.message}
            </div>
          ) : (
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <BellRing className="h-4 w-4 text-[#0F4C81] dark:text-[#F4B400]" />
              <span>স্টুডিওর সর্বশেষ আপডেট ও ফিচার এখন লাইভ।</span>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50 px-5 py-3.5 dark:border-slate-800 dark:bg-slate-950/60">
          {hasValidUrl && (
            <a
              href={announcement.ctaUrl.trim()}
              target="_blank"
              rel="noopener noreferrer"
              className="studio-btn inline-flex items-center gap-1.5 rounded-lg border border-[#0F4C81]/30 bg-white px-4 py-2 text-xs font-semibold text-[#0F4C81] hover:bg-slate-50 dark:border-[#F4B400]/40 dark:bg-slate-800 dark:text-[#F4B400] whitespace-nowrap"
            >
              <span>{announcement.ctaLabel.trim() || 'বিস্তারিত দেখুন'}</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
          <button
            type="button"
            onClick={onClose}
            className="studio-btn rounded-lg bg-[#0F4C81] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0c3d68] cursor-pointer whitespace-nowrap"
          >
            ঠিক আছে (Close)
          </button>
        </div>
      </div>
    </div>
  );
};
