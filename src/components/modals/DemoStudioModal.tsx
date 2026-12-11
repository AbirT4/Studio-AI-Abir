import React, { useEffect, useMemo, useState } from 'react';
import {
  Eye,
  Layers,
  Lock,
  LogIn,
  Search,
  X,
} from 'lucide-react';
import { LiveSiteConfig } from '../../types/studio';
import { SERVICE_SECTION_META, ServiceSectionKey } from '../../data/studioDirectoryData';
import {
  getLiveMergedStudioFeatures,
  ServiceCardIcon,
} from '../../utils/studioFeatures';

interface DemoStudioModalProps {
  open: boolean;
  onClose: () => void;
  liveSiteConfig: LiveSiteConfig;
  shopName: string;
  canSignIn?: boolean;
  onSignInClick?: () => void;
}

export const DemoStudioModal: React.FC<DemoStudioModalProps> = ({
  open,
  onClose,
  liveSiteConfig,
  shopName,
  canSignIn = false,
  onSignInClick,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [sectionFilter, setSectionFilter] = useState<'all' | ServiceSectionKey>('all');

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  const allLiveServices = useMemo(
    () => getLiveMergedStudioFeatures(liveSiteConfig),
    [liveSiteConfig]
  );

  const qLower = searchQuery.trim().toLowerCase();

  const filteredServices = useMemo(() => {
    return allLiveServices.filter((item) => {
      const matchesSection = sectionFilter === 'all' || item.card.section === sectionFilter;
      if (!matchesSection) return false;
      if (!qLower) return true;
      return (
        item.card.title.toLowerCase().includes(qLower) ||
        item.card.subtitle.toLowerCase().includes(qLower)
      );
    });
  }, [allLiveServices, sectionFilter, qLower]);

  const sectionCounts = useMemo(() => {
    const map = new Map<ServiceSectionKey, number>();
    for (const item of allLiveServices) {
      map.set(item.card.section, (map.get(item.card.section) || 0) + 1);
    }
    return map;
  }, [allLiveServices]);

  if (!open) return null;

  return (
    <div
      className="studio-overlay-enter fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-3 sm:p-5 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="demo-studio-ai-title"
      onClick={onClose}
    >
      <div
        className="studio-modal-enter flex max-h-[90vh] max-h-[90dvh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Executive Navy Header */}
        <div className="relative overflow-hidden bg-gradient-to-br from-[#0A1F38] via-[#0F4C81] to-[#163D6B] px-4 py-4 sm:px-6 sm:py-5 text-white shrink-0">
          <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-[#F4B400]/15 blur-2xl" />
          <div className="relative flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 rounded-md bg-white/10 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-[#F4B400] uppercase">
                <Eye className="h-3.5 w-3.5" />
                <span>Live Feature Preview · Read-Only</span>
              </div>
              <h2
                id="demo-studio-ai-title"
                className="mt-1.5 font-display text-lg sm:text-xl font-extrabold tracking-tight text-white"
              >
                ABIR STUDIO AI — সকল ফিচারসমূহ
              </h2>
              <p className="mt-0.5 text-xs text-sky-100/90">
                {shopName || 'ABIR STUDIO AI'} · মোট{' '}
                <span className="font-mono font-bold text-[#F4B400] tabular-nums">
                  {allLiveServices.length}
                </span>{' '}
                টি লাইভ টুল ও সার্ভিস
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Demo Studio Ai"
              className="studio-btn shrink-0 rounded-lg border border-white/15 bg-white/10 p-1.5 text-white hover:bg-white/20 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Read-Only Notice + Search & Filter Controls */}
        <div className="space-y-3 border-b border-slate-200 bg-slate-50/90 px-4 py-3 sm:px-6 dark:border-slate-800 dark:bg-slate-900/95 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/90 px-3 py-2 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
            <div className="flex items-center gap-2 min-w-0">
              <Lock className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>টুলস ব্যবহার করতে Sign In ও অ্যাডমিন অনুমোদন প্রয়োজন।</span>
            </div>
            {canSignIn && onSignInClick && (
              <button
                type="button"
                onClick={onSignInClick}
                className="studio-btn inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#0F4C81] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#0c3d68] cursor-pointer"
              >
                <LogIn className="h-3.5 w-3.5 text-[#F4B400]" />
                <span>Sign In with Google</span>
              </button>
            )}
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="সার্ভিস বা কাজের নাম লিখে খুঁজুন (যেমন: পাসপোর্ট, NID, PDF, বিজয়)..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-9 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F4C81] dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="studio-btn absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 studio-scroll">
            <button
              type="button"
              onClick={() => setSectionFilter('all')}
              className={`studio-btn shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                sectionFilter === 'all'
                  ? 'border-[#0F4C81] bg-[#0F4C81] text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              সবগুলো (<span className="tabular-nums">{allLiveServices.length}</span>)
            </button>
            {SERVICE_SECTION_META.map((sec) => {
              const count = sectionCounts.get(sec.key) || 0;
              if (count === 0) return null;
              return (
                <button
                  key={sec.key}
                  type="button"
                  onClick={() => setSectionFilter(sec.key)}
                  className={`studio-btn shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-medium cursor-pointer whitespace-nowrap ${
                    sectionFilter === sec.key
                      ? 'border-[#0F4C81] bg-[#0F4C81] text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {sec.heading.split('(')[0].trim()} (
                  <span className="tabular-nums">{count}</span>)
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Read-Only Showcase List */}
        <div className="studio-scroll flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 bg-slate-50/40 dark:bg-slate-950/40">
          {filteredServices.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
              &quot;{searchQuery}&quot; নামে কোনো সার্ভিস পাওয়া যায়নি। অন্য শব্দ দিয়ে চেষ্টা করুন অথবা ফিল্টার পরিবর্তন করুন।
            </div>
          ) : (
            SERVICE_SECTION_META.map((sec) => {
              if (sectionFilter !== 'all' && sectionFilter !== sec.key) return null;
              const items = filteredServices.filter((s) => s.card.section === sec.key);
              if (items.length === 0) return null;

              return (
                <section key={sec.key} className="space-y-3">
                  <div className="flex items-center gap-2 border-b border-slate-200 pb-2 dark:border-slate-800">
                    <Layers className="h-4 w-4 text-[#0F4C81] dark:text-[#F4B400]" />
                    <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                      {sec.heading}
                    </h3>
                    <span className="font-mono text-xs font-semibold text-[#0F4C81] dark:text-[#F4B400] tabular-nums">
                      ({items.length})
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                    {items.map((entry) => {
                      const { card } = entry;
                      return (
                        <div
                          key={card.id}
                          className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-3.5 py-5 text-center shadow-2xs dark:border-slate-800 dark:bg-slate-900 select-none"
                        >
                          <div
                            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm"
                            style={{ backgroundColor: card.accentHex }}
                          >
                            <ServiceCardIcon iconKey={card.iconKey} className="h-7 w-7" />
                          </div>
                          <h4 className="mt-3 line-clamp-2 text-xs sm:text-sm font-semibold leading-snug text-slate-900 dark:text-white">
                            {card.title}
                          </h4>
                          {entry.type === 'custom' && (
                            <span className="mt-1 text-[10px] font-bold text-amber-600 dark:text-amber-400">
                              নতুন যুক্ত
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end border-t border-slate-200 bg-white px-4 py-3 sm:px-6 text-xs dark:border-slate-800 dark:bg-slate-900 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="studio-btn rounded-lg border border-slate-300 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
          >
            বন্ধ করুন
          </button>
        </div>
      </div>
    </div>
  );
};
