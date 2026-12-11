import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Briefcase,
  Check,
  ExternalLink,
  FileText,
  Globe,
  ImagePlus,
  Link2,
  Loader2,
  Printer,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  CustomStudioFeature,
  FrontPageTabId,
  LiveSiteConfig,
  ModuleId,
  PrintJobPayload,
  ShopBrandingConfig,
  StudioNavigateOptions,
} from '../../types/studio';
import {
  INITIAL_JOB_CIRCULARS,
  INITIAL_USEFUL_LINKS,
  JobCircularItem,
  PRINTABLE_FORMS_DIRECTORY,
  PrintableFormItem,
  SERVICE_SECTION_META,
  ServiceSectionKey,
  UsefulLinkItem,
} from '../../data/studioDirectoryData';
import { LiveStudioHeroBanner } from './LiveStudioHeroBanner';
import {
  getLiveMergedStudioFeatures,
  isSafeHttpUrl,
  MergedServiceCard,
  ServiceCardIcon,
} from '../../utils/studioFeatures';
import { logSilentActivity } from '../../utils/activityLogger';
import {
  lazyWithRetry,
  preloadModule,
  preloadPrintableFormsChunk,
} from '../../utils/modulePreloader';

const OfficialFormPrintableSheet = lazyWithRetry(() =>
  import('../print/StudioPrintableDocuments').then((m) => ({
    default: m.OfficialFormPrintableSheet,
  }))
);

interface FrontPageHubModuleProps {
  shopBranding: ShopBrandingConfig;
  onUpdateShopBranding: (next: ShopBrandingConfig) => void;
  onNavigateModule: (moduleId: ModuleId, options?: StudioNavigateOptions) => void;
  onTriggerPrint: (payload: PrintJobPayload) => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  liveSiteConfig?: LiveSiteConfig;
  isAdmin?: boolean;
  onOpenAdminPanel?: () => void;
  activeHomeTab?: FrontPageTabId;
  onChangeHomeTab?: (tab: FrontPageTabId) => void;
}

const STORAGE_CUSTOM_LINKS_KEY = 'abirstudio_custom_links_v1';
const STORAGE_CUSTOM_JOBS_KEY = 'abirstudio_custom_jobs_v1';
const STORAGE_FAVORITES_KEY = 'abirstudio_favorite_tools_v1';

export const FrontPageHubModule: React.FC<FrontPageHubModuleProps> = ({
  shopBranding,
  onUpdateShopBranding,
  onNavigateModule,
  onTriggerPrint,
  darkMode,
  onToggleDarkMode,
  liveSiteConfig,
  isAdmin = false,
  onOpenAdminPanel,
  activeHomeTab,
  onChangeHomeTab,
}) => {
  const [internalTab, setInternalTab] = useState<FrontPageTabId>('services');
  const activeTab = activeHomeTab ?? internalTab;
  const setActiveTab = useCallback(
    (nextTab: FrontPageTabId) => {
      if (onChangeHomeTab) {
        onChangeHomeTab(nextTab);
      } else {
        setInternalTab(nextTab);
      }
    },
    [onChangeHomeTab]
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [sectionFilter, setSectionFilter] = useState<'all' | ServiceSectionKey>('all');
  const [noticeDismissed, setNoticeDismissed] = useState(false);
  const [customInfoFeature, setCustomInfoFeature] = useState<CustomStudioFeature | null>(null);

  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_FAVORITES_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_FAVORITES_KEY, JSON.stringify(favoriteIds));
    } catch {
      // ignore
    }
  }, [favoriteIds]);

  const toggleFavorite = (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    e.stopPropagation();
    setFavoriteIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [id, ...prev]
    );
  };

  // Shop customization modal
  const [shopModalOpen, setShopModalOpen] = useState(false);
  const [draftBranding, setDraftBranding] = useState<ShopBrandingConfig>(shopBranding);
  const logoUploadRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDraftBranding(shopBranding);
  }, [shopBranding]);

  // Printable form preview modal
  const [previewForm, setPreviewForm] = useState<PrintableFormItem | null>(null);

  // Custom links & job circulars persisted locally
  const [customLinks, setCustomLinks] = useState<UsefulLinkItem[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_CUSTOM_LINKS_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return [];
  });

  const [customJobs, setCustomJobs] = useState<JobCircularItem[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_CUSTOM_JOBS_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CUSTOM_LINKS_KEY, JSON.stringify(customLinks));
    } catch {
      // ignore
    }
  }, [customLinks]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CUSTOM_JOBS_KEY, JSON.stringify(customJobs));
    } catch {
      // ignore
    }
  }, [customJobs]);

  // Submit Tool Link or Job Post Modal
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [submitKind, setSubmitKind] = useState<'link' | 'job'>('link');
  const [newTitle, setNewTitle] = useState('');
  const [newSubtitle, setNewSubtitle] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newOrg, setNewOrg] = useState('');
  const [newPostsCount, setNewPostsCount] = useState('');
  const [newDeadline, setNewDeadline] = useState('');
  const [linkCatFilter, setLinkCatFilter] = useState<string>('All');
  const [jobCatFilter, setJobCatFilter] = useState<string>('All');

  const allLinks = useMemo(
    () => [...customLinks, ...INITIAL_USEFUL_LINKS],
    [customLinks]
  );

  const allJobs = useMemo(
    () => [...customJobs, ...INITIAL_JOB_CIRCULARS],
    [customJobs]
  );

  const qLower = searchQuery.trim().toLowerCase();

  const allMergedServices = useMemo<MergedServiceCard[]>(
    () => getLiveMergedStudioFeatures(liveSiteConfig),
    [liveSiteConfig]
  );

  const filteredMergedServices = useMemo(() => {
    if (!qLower) return allMergedServices;
    return allMergedServices.filter(
      (item) =>
        item.card.title.toLowerCase().includes(qLower) ||
        item.card.subtitle.toLowerCase().includes(qLower)
    );
  }, [allMergedServices, qLower]);

  const filteredLinks = useMemo(() => {
    return allLinks.filter((item) => {
      const matchesCat = linkCatFilter === 'All' || item.category === linkCatFilter;
      const matchesQ =
        !qLower ||
        item.title.toLowerCase().includes(qLower) ||
        item.subtitle.toLowerCase().includes(qLower);
      return matchesCat && matchesQ;
    });
  }, [allLinks, linkCatFilter, qLower]);

  const filteredForms = useMemo(() => {
    if (!qLower) return PRINTABLE_FORMS_DIRECTORY;
    return PRINTABLE_FORMS_DIRECTORY.filter(
      (f) =>
        f.title.toLowerCase().includes(qLower) ||
        f.description.toLowerCase().includes(qLower) ||
        f.category.toLowerCase().includes(qLower)
    );
  }, [qLower]);

  const filteredJobs = useMemo(() => {
    return allJobs.filter((j) => {
      const matchesCat = jobCatFilter === 'All' || j.category === jobCatFilter;
      const matchesQ =
        !qLower ||
        j.title.toLowerCase().includes(qLower) ||
        j.organization.toLowerCase().includes(qLower) ||
        j.qualification.toLowerCase().includes(qLower);
      return matchesCat && matchesQ;
    });
  }, [allJobs, jobCatFilter, qLower]);

  const handleUploadShopLogo = (files: FileList | null) => {
    if (!files || !files[0]) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDraftBranding((prev) => ({ ...prev, logoDataUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(files[0]);
  };

  const handleSubmitEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const formattedUrl =
      newUrl.trim() && !/^https?:\/\//i.test(newUrl.trim())
        ? `https://${newUrl.trim()}`
        : newUrl.trim() || 'https://bangladesh.gov.bd';

    if (submitKind === 'link') {
      const entry: UsefulLinkItem = {
        id: `custom-link-${Date.now()}`,
        title: newTitle.trim(),
        subtitle: newSubtitle.trim() || 'Custom studio quick portal link',
        category: 'Govt Service',
        url: formattedUrl,
        isCustom: true,
      };
      setCustomLinks((prev) => [entry, ...prev]);
      setActiveTab('links');
    } else {
      const job: JobCircularItem = {
        id: `custom-job-${Date.now()}`,
        title: newTitle.trim(),
        organization: newOrg.trim() || 'প্রতিষ্ঠান / নিয়োগকারী সংস্থা',
        category: 'Govt',
        postsCount: newPostsCount.trim() || 'বিজ্ঞপ্তি অনুযায়ী',
        qualification: newSubtitle.trim() || 'স্নাতক / এইচএসসি',
        deadline: newDeadline.trim() || 'শীঘ্রই',
        applyUrl: formattedUrl,
        isCustom: true,
      };
      setCustomJobs((prev) => [job, ...prev]);
      setActiveTab('jobs');
    }

    setNewTitle('');
    setNewSubtitle('');
    setNewUrl('');
    setNewOrg('');
    setNewPostsCount('');
    setNewDeadline('');
    setSubmitModalOpen(false);
  };

  const renderMergedCard = (entry: MergedServiceCard) => {
    const card = entry.card;
    const isFav = favoriteIds.includes(card.id);
    const isExternalLink =
      (entry.type === 'builtin' && card.action.kind === 'external') ||
      (entry.type === 'custom' && entry.custom.actionType === 'url');

    const body = (
      <div className="flex flex-col items-center text-center">
        <div
          className="flex h-14 w-14 sm:h-16 sm:w-16 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm transition-transform duration-200 group-hover:scale-105"
          style={{ backgroundColor: card.accentHex }}
        >
          <ServiceCardIcon iconKey={card.iconKey} className="h-7 w-7 sm:h-8 sm:w-8" />
        </div>
        <h4 className="mt-3 line-clamp-2 text-xs sm:text-sm font-semibold leading-snug text-slate-900 transition-colors group-hover:text-[#0F4C81] dark:text-white dark:group-hover:text-[#F4B400]">
          {card.title}
          {isExternalLink && (
            <ExternalLink className="ml-1 inline h-3 w-3 align-baseline text-slate-400" />
          )}
        </h4>
        {entry.type === 'custom' && (
          <span className="mt-1 text-[10px] font-bold text-amber-600 dark:text-amber-400">
            নতুন যুক্ত
          </span>
        )}
      </div>
    );

    const favButton = (
      <button
        type="button"
        onClick={(e) => toggleFavorite(e, card.id)}
        title={isFav ? 'Remove from favorites' : 'Pin to favorites'}
        aria-label={isFav ? 'Remove from favorites' : 'Pin to favorites'}
        className={`studio-btn absolute right-2 top-2 z-10 rounded-lg p-1.5 cursor-pointer ${
          isFav
            ? 'text-amber-500 hover:text-amber-600'
            : 'text-slate-300 hover:text-amber-400 dark:text-slate-600 dark:hover:text-amber-300'
        }`}
      >
        <Star className={`h-3.5 w-3.5 ${isFav ? 'fill-amber-400' : ''}`} />
      </button>
    );

    const wrapperClass =
      'studio-card group relative flex flex-col rounded-2xl border border-slate-200 bg-white hover:border-[#0F4C81]/50 hover:bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-[#F4B400]/50 dark:hover:bg-slate-800/70';

    const innerClickClass =
      'flex w-full flex-1 flex-col items-center justify-center rounded-2xl px-3.5 py-5 text-center cursor-pointer';

    if (entry.type === 'custom') {
      const cust = entry.custom;
      if (cust.actionType === 'url' && isSafeHttpUrl(cust.targetUrl)) {
        return (
          <div key={card.id} className={wrapperClass}>
            <a
              href={cust.targetUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                logSilentActivity({
                  category: 'feature_click',
                  moduleId: 'home',
                  moduleName: 'Front Page Hub',
                  section: `Home → ${card.section}`,
                  actionTitle: `Opened Link: ${card.title}`,
                  details: cust.targetUrl,
                })
              }
              className={innerClickClass}
            >
              {body}
            </a>
            {favButton}
          </div>
        );
      }
      if (cust.actionType === 'popup_info') {
        return (
          <div key={card.id} className={wrapperClass}>
            <button
              type="button"
              onClick={() => {
                logSilentActivity({
                  category: 'feature_click',
                  moduleId: 'home',
                  moduleName: 'Front Page Hub',
                  section: `Home → ${card.section}`,
                  actionTitle: `Viewed Info: ${card.title}`,
                });
                setCustomInfoFeature(cust);
              }}
              className={innerClickClass}
            >
              {body}
            </button>
            {favButton}
          </div>
        );
      }
      const targetMod = (cust.moduleId || 'home') as ModuleId;
      return (
        <div key={card.id} className={wrapperClass}>
          <button
            type="button"
            onMouseEnter={() => preloadModule(targetMod)}
            onTouchStart={() => preloadModule(targetMod)}
            onFocus={() => preloadModule(targetMod)}
            onClick={() => {
              logSilentActivity({
                category: 'feature_click',
                moduleId: 'home',
                moduleName: 'Front Page Hub',
                section: `Home → ${card.section}`,
                actionTitle: `Opened Card: ${card.title}`,
              });
              onNavigateModule(targetMod);
            }}
            className={innerClickClass}
          >
            {body}
          </button>
          {favButton}
        </div>
      );
    }

    if (card.action.kind === 'external') {
      const extUrl = card.action.url;
      return (
        <div key={card.id} className={wrapperClass}>
          <a
            href={extUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() =>
              logSilentActivity({
                category: 'feature_click',
                moduleId: 'home',
                moduleName: 'Front Page Hub',
                section: `Home → ${card.section}`,
                actionTitle: `Opened External Portal: ${card.title}`,
                details: extUrl,
              })
            }
            className={innerClickClass}
          >
            {body}
          </a>
          {favButton}
        </div>
      );
    }

    if (card.action.kind === 'form') {
      const formAction = card.action;
      return (
        <div key={card.id} className={wrapperClass}>
          <button
            type="button"
            onMouseEnter={preloadPrintableFormsChunk}
            onTouchStart={preloadPrintableFormsChunk}
            onFocus={preloadPrintableFormsChunk}
            onClick={() => {
              logSilentActivity({
                category: 'feature_click',
                moduleId: 'home',
                moduleName: 'Front Page Hub',
                section: 'Home → Govt Printable Forms',
                actionTitle: `Opened Form: ${formAction.title}`,
              });
              const match = PRINTABLE_FORMS_DIRECTORY.find((f) => f.id === formAction.formId);
              setPreviewForm(
                match || {
                  id: formAction.formId,
                  title: formAction.title,
                  category: 'সরকারি ফরম',
                  description: formAction.title,
                  pageNote: 'A4 Portrait · Ready to Print',
                }
              );
            }}
            className={innerClickClass}
          >
            {body}
          </button>
          {favButton}
        </div>
      );
    }

    const action = card.action;
    return (
      <div key={card.id} className={wrapperClass}>
        <button
          type="button"
          onMouseEnter={() => preloadModule(action.moduleId)}
          onTouchStart={() => preloadModule(action.moduleId)}
          onFocus={() => preloadModule(action.moduleId)}
          onClick={() => {
            logSilentActivity({
              category: 'feature_click',
              moduleId: 'home',
              moduleName: 'Front Page Hub',
              section: `Home → ${card.section}`,
              actionTitle: `Launched Tool Card: ${card.title}`,
            });
            onNavigateModule(action.moduleId, action.options);
          }}
          className={innerClickClass}
        >
          {body}
        </button>
        {favButton}
      </div>
    );
  };

  const renderServiceSection = (sectionKey: ServiceSectionKey, heading: string) => {
    if (sectionFilter !== 'all' && sectionFilter !== sectionKey) return null;
    const list = filteredMergedServices.filter((s) => s.card.section === sectionKey);
    if (list.length === 0) return null;

    return (
      <section key={sectionKey} className="space-y-3">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
              {heading}
            </h3>
            <span className="font-mono text-xs font-semibold text-[#0F4C81] dark:text-[#F4B400] tabular-nums">
              ({list.length})
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {list.map((entry) => renderMergedCard(entry))}
        </div>
      </section>
    );
  };

  const favoriteCards = useMemo(
    () =>
      favoriteIds
        .map((id) => filteredMergedServices.find((c) => c.card.id === id))
        .filter((c): c is MergedServiceCard => Boolean(c)),
    [favoriteIds, filteredMergedServices]
  );

  return (
    <div className="space-y-5">
      {/* LIVE GREETING, BANGLA CALENDAR, SEARCH, DEVICE/CUSTOM LOCATION & LIVE WEATHER HERO */}
      <LiveStudioHeroBanner
        shopBranding={shopBranding}
        darkMode={darkMode}
        onToggleDarkMode={onToggleDarkMode}
        searchQuery={searchQuery}
        onChangeSearchQuery={setSearchQuery}
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        counts={{
          services: filteredMergedServices.length,
          links: filteredLinks.length,
          downloads: filteredForms.length,
          jobs: filteredJobs.length,
        }}
        onOpenShopSettings={() => setShopModalOpen(true)}
        onOpenSubmitModal={() => setSubmitModalOpen(true)}
      />

      {/* Clean Dismissible Shop Notice Strip */}
      {!noticeDismissed && shopBranding.noticeText.trim() && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">
          <span>{shopBranding.noticeText}</span>
          <button
            type="button"
            onClick={() => setNoticeDismissed(true)}
            className="shrink-0 rounded p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
            aria-label="Dismiss notice"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* ==================== TAB 1: ALL SERVICES & TOOLS ==================== */}
      {activeTab === 'services' && (
        <div className="studio-panel-enter space-y-6">
          {/* Category Quick Filter Row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSectionFilter('all')}
                className={`studio-btn rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                  sectionFilter === 'all'
                    ? 'border-[#0F4C81] bg-[#0F4C81] text-white shadow-xs'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                সব টুলস ({filteredMergedServices.length})
              </button>
              {SERVICE_SECTION_META.map((sec) => (
                <button
                  key={sec.key}
                  type="button"
                  onClick={() => setSectionFilter(sec.key)}
                  className={`studio-btn rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 ${
                    sectionFilter === sec.key
                      ? 'border-[#0F4C81] bg-[#0F4C81] text-white shadow-xs'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  {sec.heading.split('(')[0]}
                </button>
              ))}
            </div>

            {isAdmin && onOpenAdminPanel && (
              <button
                type="button"
                onClick={onOpenAdminPanel}
                className="studio-btn inline-flex items-center gap-1.5 rounded-lg bg-[#0F4C81] px-3 py-1.5 text-xs font-semibold text-[#F4B400] hover:bg-[#0c3d68] cursor-pointer whitespace-nowrap shrink-0"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Manage Features (Admin)</span>
              </button>
            )}
          </div>

          {/* Pinned Favorites Section */}
          {favoriteCards.length > 0 && sectionFilter === 'all' && (
            <section className="space-y-3">
              <div className="flex items-center gap-1.5 border-b border-amber-200 pb-2 dark:border-amber-900/50">
                <Star className="h-4 w-4 fill-amber-400 text-amber-500" />
                <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  প্রিয় টুলস
                </h3>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {favoriteCards.map((entry) => renderMergedCard(entry))}
              </div>
            </section>
          )}

          {filteredMergedServices.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
              &quot;{searchQuery}&quot; নামে কোনো সার্ভিস পাওয়া যায়নি।
            </div>
          ) : (
            SERVICE_SECTION_META.map((sec) =>
              renderServiceSection(sec.key, sec.heading)
            )
          )}
        </div>
      )}

      {/* ==================== TAB 2: USEFUL OFFICIAL PORTAL LINKS ==================== */}
      {activeTab === 'links' && (
        <div className="studio-panel-enter space-y-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {['All', 'Govt Service', 'Education', 'Job Portal', 'Citizen'].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setLinkCatFilter(cat)}
                className={`studio-btn rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
                  linkCatFilter === cat
                    ? 'border-[#0F4C81] bg-[#0F4C81] text-white shadow-xs'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {filteredLinks.map((lnk) => (
              <div
                key={lnk.id}
                className="studio-card group relative flex flex-col rounded-2xl border border-slate-200 bg-white hover:border-[#0F4C81]/40 hover:bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-[#F4B400]/40 dark:hover:bg-slate-800/70"
              >
                {lnk.isCustom && (
                  <button
                    type="button"
                    onClick={() =>
                      setCustomLinks((prev) => prev.filter((item) => item.id !== lnk.id))
                    }
                    className="studio-btn absolute right-2 top-2 z-10 rounded-lg p-1.5 text-red-500 hover:text-red-700 cursor-pointer"
                    title="Remove custom link"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
                <a
                  href={lnk.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() =>
                    logSilentActivity({
                      category: 'feature_click',
                      moduleId: 'home',
                      moduleName: 'Front Page Hub',
                      section: `Useful Links → ${lnk.category}`,
                      actionTitle: `Opened Portal: ${lnk.title}`,
                      details: lnk.url,
                    })
                  }
                  className="flex w-full flex-1 flex-col items-center justify-center rounded-2xl px-3.5 py-5 text-center"
                >
                  <div className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-2xl bg-[#0F4C81]/10 text-[#0F4C81] transition-transform duration-200 group-hover:scale-105 dark:bg-[#F4B400]/15 dark:text-[#F4B400]">
                    <Globe className="h-7 w-7 sm:h-8 sm:w-8" />
                  </div>
                  <h4 className="mt-3 line-clamp-2 text-xs sm:text-sm font-bold leading-snug text-slate-900 group-hover:text-[#0F4C81] dark:text-white dark:group-hover:text-[#F4B400]">
                    {lnk.title}
                    <ExternalLink className="ml-1 inline h-3 w-3 align-baseline text-slate-400" />
                  </h4>
                  <span className="mt-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {lnk.category}
                  </span>
                </a>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================== TAB 3: FILE DOWNLOADS / PRINTABLE FORMS ==================== */}
      {activeTab === 'downloads' && (
        <div className="studio-panel-enter grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {filteredForms.map((frm) => (
            <div
              key={frm.id}
              className="studio-card group flex flex-col items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 text-center hover:border-[#0F4C81]/40 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-[#F4B400]/40"
            >
              <div className="flex w-full flex-col items-center">
                <div className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-2xl bg-emerald-600/10 text-emerald-700 transition-transform duration-200 group-hover:scale-105 dark:bg-emerald-500/15 dark:text-emerald-400">
                  <FileText className="h-7 w-7 sm:h-8 sm:w-8" />
                </div>
                <h4 className="mt-3 line-clamp-2 text-xs sm:text-sm font-bold leading-snug text-slate-900 dark:text-white">
                  {frm.title}
                </h4>
                <span className="mt-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {frm.category}
                </span>
              </div>

              <div className="mt-3 flex w-full items-center gap-1.5 border-t border-slate-100 pt-3 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    logSilentActivity({
                      category: 'feature_click',
                      moduleId: 'home',
                      moduleName: 'Front Page Hub',
                      section: `Forms Directory → ${frm.category}`,
                      actionTitle: `Previewed Form: ${frm.title}`,
                    });
                    setPreviewForm(frm);
                  }}
                  className="studio-btn flex-1 rounded-lg border border-slate-200 bg-slate-50 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  দেখুন
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onTriggerPrint({
                      type: 'bd-form-html',
                      formId: frm.id,
                      title: frm.title,
                    })
                  }
                  className="studio-btn flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-[#0F4C81] py-1.5 text-xs font-semibold text-white hover:bg-[#0c3d68] cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5 text-[#F4B400]" />
                  প্রিন্ট
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ==================== TAB 4: ALL JOBS DIRECTORY ==================== */}
      {activeTab === 'jobs' && (
        <div className="studio-panel-enter space-y-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {['All', 'Govt', 'Bank', 'Teaching', 'NGO / Private'].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setJobCatFilter(cat)}
                className={`studio-btn rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
                  jobCatFilter === cat
                    ? 'border-[#0F4C81] bg-[#0F4C81] text-white shadow-xs'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredJobs.map((job) => (
              <div
                key={job.id}
                className="studio-card group relative flex flex-col items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 text-center hover:border-[#0F4C81]/40 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-[#F4B400]/40"
              >
                {job.isCustom && (
                  <button
                    type="button"
                    onClick={() =>
                      setCustomJobs((prev) => prev.filter((item) => item.id !== job.id))
                    }
                    className="studio-btn absolute right-2 top-2 rounded-lg p-1.5 text-red-500 hover:text-red-700 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
                <div className="flex w-full flex-col items-center">
                  <div className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-2xl bg-indigo-600/10 text-indigo-700 transition-transform duration-200 group-hover:scale-105 dark:bg-indigo-500/15 dark:text-indigo-300">
                    <Briefcase className="h-7 w-7 sm:h-8 sm:w-8" />
                  </div>
                  <h4 className="mt-3 line-clamp-2 text-xs sm:text-sm font-bold leading-snug text-slate-900 dark:text-white">
                    {job.title}
                  </h4>
                  <div className="mt-1 line-clamp-1 text-xs font-medium text-slate-600 dark:text-slate-300">
                    {job.organization}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {job.postsCount} · শেষ: {job.deadline}
                  </div>
                </div>

                <div className="mt-3 flex w-full items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => onNavigateModule('teletalk')}
                    className="studio-btn flex-1 rounded-lg border border-slate-200 bg-slate-50 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer whitespace-nowrap"
                  >
                    ছবি ও স্বাক্ষর
                  </button>
                  <a
                    href={job.applyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() =>
                      logSilentActivity({
                        category: 'feature_click',
                        moduleId: 'home',
                        moduleName: 'Front Page Hub',
                        section: `Jobs Directory → ${job.category}`,
                        actionTitle: `Opened Job Portal: ${job.title}`,
                        details: `${job.organization} · ${job.applyUrl}`,
                      })
                    }
                    className="studio-btn flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-[#0F4C81] py-1.5 text-xs font-semibold text-white hover:bg-[#0c3d68] whitespace-nowrap"
                  >
                    <span>আবেদন</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MINIMAL PRIVACY NOTE */}
      <p className="py-1 text-center text-[11px] text-slate-500 dark:text-slate-400">
        সকল ইমেজ ও PDF প্রসেসিং সম্পূর্ণ আপনার ডিভাইসেই নিরাপদভাবে সম্পন্ন হয়।
      </p>

      {/* ==================== MODAL 1: SHOP BRANDING CUSTOMIZER ==================== */}
      {shopModalOpen && (
        <div className="studio-overlay-enter fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
          <div className="studio-modal-enter w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 space-y-4 shadow-xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                দোকান / স্টুডিও কাস্টমাইজ করুন
              </h3>
              <button
                type="button"
                onClick={() => setShopModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  দোকান / স্টুডিওর নাম
                </label>
                <input
                  type="text"
                  value={draftBranding.shopName}
                  onChange={(e) =>
                    setDraftBranding((p) => ({ ...p, shopName: e.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  ট্যাগলাইন / স্লোগান
                </label>
                <input
                  type="text"
                  value={draftBranding.tagline}
                  onChange={(e) =>
                    setDraftBranding((p) => ({ ...p, tagline: e.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  হোম পেজ নোটিশ বার্তা
                </label>
                <textarea
                  rows={2}
                  value={draftBranding.noticeText}
                  onChange={(e) =>
                    setDraftBranding((p) => ({ ...p, noticeText: e.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  দোকানের লোগো আপলোড করুন (ঐচ্ছিক)
                </label>
                <input
                  ref={logoUploadRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleUploadShopLogo(e.target.files)}
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => logoUploadRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    Choose Logo Image
                  </button>
                  {draftBranding.logoDataUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setDraftBranding((p) => ({ ...p, logoDataUrl: null }))
                      }
                      className="text-xs text-red-600 hover:underline cursor-pointer"
                    >
                      Remove Logo
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShopModalOpen(false)}
                className="rounded-lg border border-slate-200 px-3.5 py-1.5 text-xs font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdateShopBranding(draftBranding);
                  setNoticeDismissed(false);
                  setShopModalOpen(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F4C81] px-4 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" />
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL 2: SUBMIT LINK OR JOB POST ==================== */}
      {submitModalOpen && (
        <div className="studio-overlay-enter fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSubmitEntry}
            className="studio-modal-enter w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 space-y-4 shadow-xl dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                নতুন সার্ভিস লিংক বা চাকরির বিজ্ঞপ্তি যোগ করুন
              </h3>
              <button
                type="button"
                onClick={() => setSubmitModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSubmitKind('link')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-semibold cursor-pointer ${
                  submitKind === 'link'
                    ? 'border-[#0F4C81] bg-[#0F4C81] text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                <Link2 className="h-3.5 w-3.5" />
                প্রয়োজনীয় লিংক
              </button>
              <button
                type="button"
                onClick={() => setSubmitKind('job')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-semibold cursor-pointer ${
                  submitKind === 'job'
                    ? 'border-[#0F4C81] bg-[#0F4C81] text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                <Briefcase className="h-3.5 w-3.5" />
                চাকরির বিজ্ঞপ্তি
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  {submitKind === 'link' ? 'সার্ভিস / পোর্টালের নাম' : 'নিয়োগ বিজ্ঞপ্তির শিরোনাম'}
                </label>
                <input
                  required
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder={
                    submitKind === 'link'
                      ? 'উদা: ভূমি কর পরিশোধ পোর্টাল'
                      : 'উদা: খাদ্য অধিদপ্তর নিয়োগ ২০২৬'
                  }
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>

              {submitKind === 'job' && (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      প্রতিষ্ঠানের নাম
                    </label>
                    <input
                      type="text"
                      value={newOrg}
                      onChange={(e) => setNewOrg(e.target.value)}
                      placeholder="মন্ত্রণালয় / ব্যাংক / কোম্পানির নাম"
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={newPostsCount}
                      onChange={(e) => setNewPostsCount(e.target.value)}
                      placeholder="পদ সংখ্যা (উদা: ৫০ জন)"
                      className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                    />
                    <input
                      type="text"
                      value={newDeadline}
                      onChange={(e) => setNewDeadline(e.target.value)}
                      placeholder="শেষ তারিখ"
                      className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  {submitKind === 'link' ? 'বিস্তারিত বিবরণ' : 'শিক্ষাগত যোগ্যতা'}
                </label>
                <input
                  type="text"
                  value={newSubtitle}
                  onChange={(e) => setNewSubtitle(e.target.value)}
                  placeholder="সংক্ষিপ্ত তথ্য..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  ওয়েবসাইট / আবেদন লিংক (URL)
                </label>
                <input
                  required
                  type="text"
                  value={newUrl}
                  onChange={(e) => setNewUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-mono dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setSubmitModalOpen(false)}
                className="rounded-lg border border-slate-200 px-3.5 py-1.5 text-xs font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#0F4C81] px-4 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                Add to Directory
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL 3: PRINTABLE FORM PREVIEW ==================== */}
      {previewForm && (
        <div className="studio-overlay-enter fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs">
          <div className="studio-modal-enter flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {previewForm.title}
                </h3>
                <p className="text-[11px] text-slate-500">{previewForm.pageNote}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onTriggerPrint({
                      type: 'bd-form-html',
                      formId: previewForm.id,
                      title: previewForm.title,
                    })
                  }
                  className="studio-btn inline-flex items-center gap-1.5 rounded-lg bg-[#0F4C81] px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5 text-[#F4B400]" />
                  Direct Print A4
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewForm(null)}
                  className="studio-btn rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto bg-slate-100 p-4 dark:bg-slate-950">
              <div className="mx-auto max-w-[794px] rounded border border-slate-300 bg-white shadow-sm">
                <Suspense
                  fallback={
                    <div className="flex min-h-[260px] flex-col items-center justify-center gap-2 p-6 text-xs text-slate-600">
                      <Loader2 className="h-5 w-5 animate-spin text-[#0F4C81]" />
                      <span>ফরম প্রিভিউ লোড হচ্ছে...</span>
                    </div>
                  }
                >
                  <OfficialFormPrintableSheet formId={previewForm.id} />
                </Suspense>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL 4: CUSTOM ADMIN FEATURE INFO POPUP ==================== */}
      {customInfoFeature && (
        <div className="studio-overlay-enter fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs">
          <div className="studio-modal-enter w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <div
              className="flex items-center justify-between px-5 py-4 text-white"
              style={{ backgroundColor: customInfoFeature.accentHex || '#0F4C81' }}
            >
              <div className="min-w-0">
                <h3 className="truncate text-sm sm:text-base font-bold text-white">
                  {customInfoFeature.title}
                </h3>
                <p className="truncate text-[11px] text-white/85">
                  {customInfoFeature.subtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCustomInfoFeature(null)}
                className="studio-btn rounded-lg p-1 text-white/80 hover:bg-white/15 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-[55vh] overflow-y-auto px-5 py-4 whitespace-pre-line text-xs sm:text-sm leading-relaxed text-slate-700 dark:text-slate-200">
              {customInfoFeature.popupBody || customInfoFeature.subtitle}
            </div>
            <div className="flex justify-end border-t border-slate-100 px-5 py-3 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setCustomInfoFeature(null)}
                className="studio-btn rounded-lg bg-[#0F4C81] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#0c3d68] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
