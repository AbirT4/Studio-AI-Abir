import React, { useMemo, useState } from 'react';
import {
  Check,
  FileEdit,
  LayoutTemplate,
  PenTool,
  Search,
  Sparkles,
} from 'lucide-react';
import {
  getPreviewFontCss,
  LIBRARY_CATEGORIES,
  LIBRARY_TEMPLATES,
  LibraryTemplateMeta,
  TemplateCategoryId,
} from '../../utils/letterheadLibrary';
import { getInitialsCrest } from '../../utils/letterheadPresets';

interface LetterheadTemplateGalleryProps {
  activeOrgName: string;
  onSelectTemplate: (
    tpl: LibraryTemplateMeta,
    targetMode: 'design' | 'fill',
    keepCurrentOrgInfo: boolean
  ) => void;
}

const PAGE_SIZE = 36;

const TemplateMiniaturePreview: React.FC<{
  tpl: LibraryTemplateMeta;
  displayOrg: string;
}> = ({ tpl, displayOrg }) => {
  const accent = tpl.accentColor;
  const crest = getInitialsCrest(displayOrg);
  const headingStyle: React.CSSProperties = {
    fontFamily: getPreviewFontCss(tpl.headingFont),
  };
  const bodyStyle: React.CSSProperties = {
    fontFamily: getPreviewFontCss(tpl.bodyFont),
  };

  const renderHeader = () => {
    switch (tpl.layoutVariant) {
      case 'modern_full_band':
        return (
          <div
            className="flex items-center justify-between gap-1.5 px-2.5 py-2 text-white"
            style={{ backgroundColor: accent }}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <div
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded-xs bg-white text-[7px] font-extrabold"
                style={{ color: accent }}
              >
                {crest}
              </div>
              <div className="min-w-0">
                <div
                  className="truncate text-[8px] font-extrabold leading-tight"
                  style={headingStyle}
                >
                  {displayOrg}
                </div>
                <div className="truncate text-[5.5px] opacity-85" style={bodyStyle}>
                  {tpl.subtitle}
                </div>
              </div>
            </div>
            <div className="shrink-0 text-right text-[4.5px] leading-tight opacity-85">
              <div>Dhaka</div>
              <div>+880 1700</div>
            </div>
          </div>
        );

      case 'executive_left_stripe':
        return (
          <div className="px-3 pt-2.5 pb-1.5 border-b" style={{ borderColor: accent }}>
            <div className="flex items-center gap-1.5">
              <div
                className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-xs border text-[6.5px] font-extrabold"
                style={{ borderColor: accent, color: accent }}
              >
                {crest}
              </div>
              <div className="min-w-0">
                <div
                  className="truncate text-[8px] font-bold leading-tight"
                  style={{ ...headingStyle, color: accent }}
                >
                  {displayOrg}
                </div>
                <div className="truncate text-[5.5px] text-slate-500" style={bodyStyle}>
                  {tpl.subtitle}
                </div>
              </div>
            </div>
          </div>
        );

      case 'official_centered_double':
      case 'framed_double_border':
        return (
          <div
            className="mx-2.5 pt-2 pb-1.5 text-center"
            style={{
              borderBottom: `2px double ${accent}`,
            }}
          >
            <div
              className="mx-auto mb-1 flex h-4.5 w-4.5 items-center justify-center rounded-full border text-[6px] font-extrabold"
              style={{ borderColor: accent, color: accent }}
            >
              {crest}
            </div>
            <div
              className="truncate text-[8px] font-extrabold leading-tight text-slate-900"
              style={headingStyle}
            >
              {displayOrg}
            </div>
            <div className="truncate text-[5px] font-semibold" style={{ ...bodyStyle, color: accent }}>
              {tpl.subtitle}
            </div>
          </div>
        );

      case 'split_two_tone':
        return (
          <div>
            <div className="h-1.5 w-full" style={{ backgroundColor: accent }} />
            <div
              className="flex items-center gap-1.5 px-2.5 py-1.5"
              style={{ backgroundColor: `${accent}14` }}
            >
              <div
                className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-xs text-[6.5px] font-extrabold text-white"
                style={{ backgroundColor: accent }}
              >
                {crest}
              </div>
              <div className="min-w-0">
                <div
                  className="truncate text-[8px] font-extrabold leading-tight"
                  style={{ ...headingStyle, color: accent }}
                >
                  {displayOrg}
                </div>
                <div className="truncate text-[5.5px] text-slate-600" style={bodyStyle}>
                  {tpl.subtitle}
                </div>
              </div>
            </div>
          </div>
        );

      case 'sidebar_contact_left':
        return (
          <div className="pl-[26%] pr-2.5 pt-2.5 pb-1.5 border-b border-slate-200">
            <div
              className="truncate text-[8px] font-extrabold leading-tight"
              style={{ ...headingStyle, color: accent }}
            >
              {displayOrg}
            </div>
            <div className="truncate text-[5.5px] text-slate-500" style={bodyStyle}>
              {tpl.subtitle}
            </div>
          </div>
        );

      case 'rx_clinic_split':
        return (
          <div>
            <div className="h-1 w-full" style={{ backgroundColor: accent }} />
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 border-b" style={{ borderColor: accent }}>
              <div
                className="shrink-0 font-serif text-[13px] font-extrabold leading-none"
                style={{ color: accent }}
              >
                {tpl.badgeText || 'Rx'}
              </div>
              <div className="min-w-0">
                <div
                  className="truncate text-[8px] font-extrabold leading-tight"
                  style={{ ...headingStyle, color: accent }}
                >
                  {displayOrg}
                </div>
                <div className="truncate text-[5.5px] text-slate-600" style={bodyStyle}>
                  {tpl.subtitle}
                </div>
              </div>
            </div>
          </div>
        );

      case 'boxed_header_card':
        return (
          <div className="px-2.5 pt-2">
            <div
              className="flex items-center gap-1.5 rounded-xs border bg-slate-50 px-2 py-1.5"
              style={{ borderColor: accent }}
            >
              <div
                className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-xs text-[6px] font-bold text-white"
                style={{ backgroundColor: accent }}
              >
                {crest}
              </div>
              <div className="min-w-0">
                <div
                  className="truncate text-[7.5px] font-extrabold leading-tight"
                  style={{ ...headingStyle, color: accent }}
                >
                  {displayOrg}
                </div>
                <div className="truncate text-[5px] text-slate-500" style={bodyStyle}>
                  {tpl.subtitle}
                </div>
              </div>
            </div>
          </div>
        );

      case 'top_ribbon_center':
      case 'minimal_editorial':
      case 'corner_badge_modern':
        return (
          <div>
            <div
              className="h-1.5"
              style={{
                backgroundColor: accent,
                width: tpl.layoutVariant === 'corner_badge_modern' ? '34%' : '100%',
              }}
            />
            <div
              className={`px-2.5 pt-2 pb-1.5 border-b ${
                tpl.layoutVariant === 'corner_badge_modern' ? 'text-left' : 'text-center'
              }`}
              style={{ borderColor: accent }}
            >
              <div
                className="truncate text-[8px] font-extrabold leading-tight"
                style={{
                  ...headingStyle,
                  color: tpl.layoutVariant === 'minimal_editorial' ? '#0f172a' : accent,
                }}
              >
                {displayOrg}
              </div>
              <div className="truncate text-[5.5px] text-slate-500" style={bodyStyle}>
                {tpl.subtitle}
              </div>
            </div>
          </div>
        );

      case 'classic_crest_left':
      default:
        return (
          <div className="mx-2.5 pt-2 pb-1.5 border-b-2" style={{ borderColor: accent }}>
            <div className="flex items-center gap-1.5">
              <div
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded-xs text-[7px] font-extrabold text-white"
                style={{ backgroundColor: accent }}
              >
                {crest}
              </div>
              <div className="min-w-0">
                <div
                  className="truncate text-[8px] font-extrabold leading-tight"
                  style={{ ...headingStyle, color: accent }}
                >
                  {displayOrg}
                </div>
                <div className="truncate text-[5.5px] text-slate-500" style={bodyStyle}>
                  {tpl.subtitle}
                </div>
              </div>
            </div>
          </div>
        );
    }
  };

  const isFramed = tpl.layoutVariant === 'framed_double_border';
  const isLeftStripe = tpl.layoutVariant === 'executive_left_stripe';
  const isLeftSidebar = tpl.layoutVariant === 'sidebar_contact_left';
  const isBottomBand = tpl.layoutVariant === 'split_two_tone';

  return (
    <div
      className={`relative mx-auto w-full overflow-hidden rounded border border-slate-200 bg-white shadow-xs transition-transform group-hover:scale-[1.01] ${
        tpl.paperSize === 'A5' ? 'aspect-[148/200] max-w-[165px]' : 'aspect-[210/282]'
      }`}
    >
      {/* Left architectural bar or sidebar */}
      {isLeftStripe && (
        <div
          className="absolute inset-y-0 left-0 w-1.5"
          style={{ backgroundColor: accent }}
        />
      )}
      {isLeftSidebar && (
        <div
          className="absolute inset-y-0 left-0 w-[24%] p-1.5 flex flex-col items-center pt-3 text-white"
          style={{ backgroundColor: accent }}
        >
          <div
            className="flex h-4 w-4 items-center justify-center rounded-xs bg-white text-[5.5px] font-extrabold"
            style={{ color: accent }}
          >
            {crest}
          </div>
          <div className="mt-3 space-y-1 w-full">
            <div className="h-0.5 w-full rounded bg-white/60" />
            <div className="h-0.5 w-4/5 mx-auto rounded bg-white/45" />
            <div className="h-0.5 w-3/4 mx-auto rounded bg-white/45" />
          </div>
        </div>
      )}

      {/* Ornamental double frame */}
      {isFramed && (
        <div
          className="pointer-events-none absolute inset-1.5 border"
          style={{ borderColor: accent }}
        >
          <div
            className="absolute inset-0.5 border opacity-50"
            style={{ borderColor: accent }}
          />
        </div>
      )}

      {/* Header */}
      <div className={isLeftStripe ? 'pl-1.5' : ''}>{renderHeader()}</div>

      {/* Body skeleton lines / Ruled pad lines */}
      <div
        className={`px-3 pt-2 space-y-1.5 ${
          isLeftSidebar ? 'pl-[28%]' : isLeftStripe ? 'pl-4' : ''
        }`}
      >
        <div className="flex justify-between text-[5px] text-slate-400 font-mono">
          <span>Ref: {tpl.refPrefix.slice(0, 12)}</span>
          <span>Date: __/__/2026</span>
        </div>

        {tpl.showRuledLines ? (
          <div className="space-y-1.5 pt-1">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div key={idx} className="h-1 border-b border-slate-200" />
            ))}
          </div>
        ) : (
          <div className="space-y-1.5 pt-1">
            <div className="h-1 w-2/5 rounded bg-slate-200" />
            <div className="h-1 w-3/4 rounded bg-slate-300" />
            <div className="pt-1 space-y-1">
              <div className="h-0.5 w-full rounded bg-slate-200" />
              <div className="h-0.5 w-11/12 rounded bg-slate-200" />
              <div className="h-0.5 w-full rounded bg-slate-200" />
              <div className="h-0.5 w-5/6 rounded bg-slate-200" />
              <div className="h-0.5 w-4/5 rounded bg-slate-200" />
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      {isBottomBand ? (
        <div
          className="absolute inset-x-0 bottom-0 h-3 flex items-center justify-center text-[4.5px] text-white font-medium"
          style={{ backgroundColor: accent }}
        >
          {displayOrg}
        </div>
      ) : (
        <div
          className={`absolute bottom-1.5 ${
            isLeftSidebar ? 'left-[28%] right-2.5' : 'inset-x-3'
          } border-t pt-0.5 text-center text-[4.5px] text-slate-400 truncate`}
          style={{ borderColor: accent }}
        >
          {tpl.footerNote}
        </div>
      )}

      {/* Paper Badge */}
      <span className="absolute right-1.5 top-1.5 rounded bg-slate-900/75 px-1 py-0.5 font-mono text-[7px] font-semibold text-white">
        {tpl.paperSize}
      </span>
    </div>
  );
};

export const LetterheadTemplateGallery: React.FC<LetterheadTemplateGalleryProps> = ({
  activeOrgName,
  onSelectTemplate,
}) => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | TemplateCategoryId>('all');
  const [paperFilter, setPaperFilter] = useState<'all' | 'A4' | 'A5'>('all');
  const [langFilter, setLangFilter] = useState<'all' | 'en' | 'bn'>('all');
  const [keepCurrentOrgInfo, setKeepCurrentOrgInfo] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [lastSelectedId, setLastSelectedId] = useState<string | null>(null);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: LIBRARY_TEMPLATES.length };
    for (const t of LIBRARY_TEMPLATES) {
      counts[t.category] = (counts[t.category] || 0) + 1;
    }
    return counts;
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return LIBRARY_TEMPLATES.filter((t) => {
      if (selectedCategory !== 'all' && t.category !== selectedCategory) return false;
      if (paperFilter !== 'all' && t.paperSize !== paperFilter) return false;
      if (langFilter !== 'all' && t.language !== langFilter) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.categoryLabel.toLowerCase().includes(q) ||
        t.organizationName.toLowerCase().includes(q) ||
        t.subtitle.toLowerCase().includes(q) ||
        t.layoutVariant.toLowerCase().includes(q)
      );
    });
  }, [langFilter, paperFilter, search, selectedCategory]);

  const visibleItems = useMemo(
    () => filtered.slice(0, visibleCount),
    [filtered, visibleCount]
  );

  const handleChoose = (
    tpl: LibraryTemplateMeta,
    targetMode: 'design' | 'fill'
  ) => {
    setLastSelectedId(tpl.id);
    onSelectTemplate(tpl, targetMode, keepCurrentOrgInfo);
  };

  return (
    <div className="space-y-3">
      {/* Filter & Controls Bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <LayoutTemplate className="h-4.5 w-4.5 text-[#0F4C81] dark:text-[#F4B400]" />
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Free Professional Pad &amp; Letterhead Library ({LIBRARY_TEMPLATES.length} Templates)
              </h3>
              <p className="text-[11.5px] text-slate-500 dark:text-slate-400">
                Click any template to load it immediately for filling &amp; printing, or open it in the Illustrator designer to customize every layer.
              </p>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={keepCurrentOrgInfo}
              onChange={(e) => setKeepCurrentOrgInfo(e.target.checked)}
            />
            Keep my current Shop/Org Name &amp; Contact
          </label>
        </div>

        {/* Search + Paper + Language */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
              placeholder="Search 328 free templates (e.g. Bangla, Studio, Medical, Rx, Law, Madrasa, A5)..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 py-1.5 text-xs text-slate-900 focus:border-[#0F4C81] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
            {(['all', 'A4', 'A5'] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => {
                  setPaperFilter(sz);
                  setVisibleCount(PAGE_SIZE);
                }}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                  paperFilter === sz
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {sz === 'all' ? 'All Sizes' : sz}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
            {(
              [
                { id: 'all', label: 'All Lang' },
                { id: 'en', label: 'English' },
                { id: 'bn', label: 'বাংলা' },
              ] as const
            ).map((lng) => (
              <button
                key={lng.id}
                type="button"
                onClick={() => {
                  setLangFilter(lng.id);
                  setVisibleCount(PAGE_SIZE);
                }}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                  langFilter === lng.id
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {lng.label}
              </button>
            ))}
          </div>
        </div>

        {/* Category Tabs */}
        <div className="flex flex-wrap gap-1.5 pt-1">
          {LIBRARY_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            const count = categoryCounts[cat.id] || 0;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat.id);
                  setVisibleCount(PAGE_SIZE);
                }}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#0F4C81] text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                {cat.label} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Results Count */}
      <div className="flex items-center justify-between px-1 text-xs text-slate-500 dark:text-slate-400">
        <span>
          Showing <strong className="text-slate-900 dark:text-white">{visibleItems.length}</strong> of{' '}
          <strong className="text-slate-900 dark:text-white">{filtered.length}</strong> matching free templates
        </span>
        {filtered.length > visibleItems.length && (
          <button
            type="button"
            onClick={() => setVisibleCount(filtered.length)}
            className="text-xs font-semibold text-[#0F4C81] hover:underline dark:text-[#F4B400] cursor-pointer"
          >
            Show all {filtered.length} templates
          </button>
        )}
      </div>

      {/* Template Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900">
          No templates match your filter. Clear search or switch category to view all 328 templates.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
          {visibleItems.map((tpl) => {
            const isSelected = lastSelectedId === tpl.id;
            const previewOrg = keepCurrentOrgInfo
              ? activeOrgName || tpl.organizationName
              : tpl.organizationName;

            return (
              <div
                key={tpl.id}
                className={`group flex flex-col justify-between rounded-xl border bg-white p-3 transition-shadow hover:shadow-md dark:bg-slate-900 ${
                  isSelected
                    ? 'border-[#0F4C81] ring-1 ring-[#0F4C81] dark:border-[#F4B400] dark:ring-[#F4B400]'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                {/* Clickable Miniature Paper */}
                <button
                  type="button"
                  onClick={() => handleChoose(tpl, 'fill')}
                  className="block w-full text-left cursor-pointer"
                  title="Click to use this template"
                >
                  <div className="rounded-lg bg-slate-100 p-2.5 dark:bg-slate-950/70">
                    <TemplateMiniaturePreview tpl={tpl} displayOrg={previewOrg} />
                  </div>

                  <div className="mt-2.5 space-y-0.5">
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate text-xs font-bold text-slate-900 dark:text-white">
                        {tpl.title}
                      </span>
                      {isSelected && (
                        <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[10.5px] text-slate-500 dark:text-slate-400">
                      <span className="truncate">{tpl.categoryLabel}</span>
                      <span className="shrink-0 font-mono text-[10px]">
                        {tpl.language === 'bn' ? 'বাংলা' : 'EN'} · {tpl.paperSize}
                      </span>
                    </div>
                  </div>
                </button>

                {/* Direct Action Buttons */}
                <div className="mt-2.5 grid grid-cols-2 gap-1.5 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => handleChoose(tpl, 'fill')}
                    className="inline-flex items-center justify-center gap-1 rounded-md bg-[#0F4C81] px-2 py-1.5 text-[11px] font-semibold text-white hover:bg-[#0c3d68] cursor-pointer whitespace-nowrap"
                  >
                    <FileEdit className="h-3 w-3 text-[#F4B400]" />
                    Use &amp; Fill
                  </button>
                  <button
                    type="button"
                    onClick={() => handleChoose(tpl, 'design')}
                    className="inline-flex items-center justify-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer whitespace-nowrap"
                  >
                    <PenTool className="h-3 w-3 text-[#0F4C81] dark:text-[#F4B400]" />
                    Edit Design
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Load More Pagination */}
      {visibleItems.length < filtered.length && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-5 py-2 text-xs font-semibold text-slate-800 shadow-xs hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#0F4C81] dark:text-[#F4B400]" />
            Load More Templates ({filtered.length - visibleItems.length} remaining)
          </button>
        </div>
      )}
    </div>
  );
};
