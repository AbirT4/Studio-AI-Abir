import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  CloudUpload,
  Download,
  FileDown,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  Layers,
  Loader2,
  Printer,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  UserAccessRecord,
  UserActivityCategory,
  UserActivityLogRecord,
} from '../../types/studio';
import {
  deleteUserActivityLogsAdmin,
  fetchUserActivityLogsForAdminOnce,
  subscribeUserActivityLogsForAdmin,
} from '../../utils/firebaseClient';
import { formatBytesCompact } from '../../utils/activityLogger';

interface AccountActivityInspectorProps {
  targetUser: UserAccessRecord;
  canClearLogs?: boolean;
}

type CategoryFilter =
  | 'all'
  | 'file_upload'
  | 'tools_sections'
  | 'export_download'
  | 'print'
  | 'ai_saves';

type TimeFilter = 'all' | 'today' | '24h' | '7d';

const CATEGORY_META: Record<
  UserActivityCategory,
  { label: string; bnLabel: string; badgeClass: string }
> = {
  tool_open: {
    label: 'Tool / Section',
    bnLabel: 'টুল ও সেকশন',
    badgeClass:
      'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800/60 dark:bg-sky-950/40 dark:text-sky-300',
  },
  feature_click: {
    label: 'Feature Click',
    bnLabel: 'ফিচার ব্যবহার',
    badgeClass:
      'border-indigo-200 bg-indigo-50 text-indigo-800 dark:border-indigo-800/60 dark:bg-indigo-950/40 dark:text-indigo-300',
  },
  file_upload: {
    label: 'File Upload',
    bnLabel: 'ফাইল আপলোড',
    badgeClass:
      'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300',
  },
  export_download: {
    label: 'Download / Export',
    bnLabel: 'ডাউনলোড',
    badgeClass:
      'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300',
  },
  print: {
    label: 'Print',
    bnLabel: 'প্রিন্ট',
    badgeClass:
      'border-purple-200 bg-purple-50 text-purple-800 dark:border-purple-800/60 dark:bg-purple-950/40 dark:text-purple-300',
  },
  ai_action: {
    label: 'AI Action',
    bnLabel: 'AI কাজ',
    badgeClass:
      'border-fuchsia-200 bg-fuchsia-50 text-fuchsia-800 dark:border-fuchsia-800/60 dark:bg-fuchsia-950/40 dark:text-fuchsia-300',
  },
  cloud_save: {
    label: 'Cloud Save',
    bnLabel: 'ক্লাউড সেভ',
    badgeClass:
      'border-teal-200 bg-teal-50 text-teal-800 dark:border-teal-800/60 dark:bg-teal-950/40 dark:text-teal-300',
  },
};

function getLogTimeMs(log: UserActivityLogRecord): number {
  const raw = log.createdAt || log.clientTimeIso;
  if (!raw) return 0;
  const parsed = Date.parse(raw);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatLogTimestamp(log: UserActivityLogRecord): string {
  const ms = getLogTimeMs(log);
  if (!ms) return '—';
  try {
    return new Date(ms).toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    });
  } catch {
    return log.createdAt || log.clientTimeIso || '—';
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function csvEscape(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2
): string[] {
  if (!text) return ['—'];
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (ctx.measureText(word).width > maxWidth) {
        let clipped = word;
        while (clipped.length > 3 && ctx.measureText(`${clipped}…`).width > maxWidth) {
          clipped = clipped.slice(0, -1);
        }
        current = `${clipped}…`;
      } else {
        current = word;
      }
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
    const last = lines[maxLines - 1];
    lines[maxLines - 1] = last.endsWith('…') ? last : `${last.slice(0, Math.max(0, last.length - 1))}…`;
  }
  return lines.length > 0 ? lines : ['—'];
}

export const AccountActivityInspector: React.FC<AccountActivityInspectorProps> = ({
  targetUser,
  canClearLogs = true,
}) => {
  const [logs, setLogs] = useState<UserActivityLogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('all');
  const [sectionFilter, setSectionFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [exportingPdf, setExportingPdf] = useState(false);
  const [printingReport, setPrintingReport] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearingLogs, setClearingLogs] = useState(false);

  useEffect(() => {
    setLoading(true);
    setErrorText(null);
    setConfirmClear(false);
    setSectionFilter('all');
    const unsubscribe = subscribeUserActivityLogsForAdmin(
      targetUser.uid,
      (list) => {
        setLogs(list);
        setLoading(false);
      },
      (err) => {
        setErrorText(err.message || 'Activity log load failed.');
        setLoading(false);
      },
      300
    );
    return unsubscribe;
  }, [targetUser.uid]);

  const handleRefresh = async () => {
    setRefreshing(true);
    setErrorText(null);
    try {
      const fresh = await fetchUserActivityLogsForAdminOnce(targetUser.uid, 300);
      setLogs(fresh);
    } catch (err: any) {
      setErrorText(err?.message || 'Refresh failed.');
    } finally {
      setRefreshing(false);
    }
  };

  const summary = useMemo(() => {
    let uploads = 0;
    let tools = 0;
    let downloads = 0;
    let prints = 0;
    let aiAndSaves = 0;
    let totalUploadBytes = 0;

    const sectionCounts = new Map<string, number>();
    const uploadedFilesList: UserActivityLogRecord[] = [];

    for (const l of logs) {
      const sec = l.section || l.moduleName || 'Studio';
      sectionCounts.set(sec, (sectionCounts.get(sec) || 0) + 1);

      if (l.category === 'file_upload') {
        uploads++;
        totalUploadBytes += l.fileSizeBytes || 0;
        uploadedFilesList.push(l);
      } else if (l.category === 'tool_open' || l.category === 'feature_click') {
        tools++;
      } else if (l.category === 'export_download') {
        downloads++;
      } else if (l.category === 'print') {
        prints++;
      } else if (l.category === 'ai_action' || l.category === 'cloud_save') {
        aiAndSaves++;
      }
    }

    const sectionsSorted = Array.from(sectionCounts.entries()).sort((a, b) => b[1] - a[1]);

    return {
      total: logs.length,
      uploads,
      tools,
      downloads,
      prints,
      aiAndSaves,
      totalUploadBytes,
      sectionsSorted,
      uploadedFilesList,
    };
  }, [logs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const now = Date.now();
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);
    const todayMs = startOfToday.getTime();

    return logs.filter((l) => {
      if (categoryFilter === 'file_upload' && l.category !== 'file_upload') return false;
      if (
        categoryFilter === 'tools_sections' &&
        l.category !== 'tool_open' &&
        l.category !== 'feature_click'
      ) {
        return false;
      }
      if (categoryFilter === 'export_download' && l.category !== 'export_download') return false;
      if (categoryFilter === 'print' && l.category !== 'print') return false;
      if (
        categoryFilter === 'ai_saves' &&
        l.category !== 'ai_action' &&
        l.category !== 'cloud_save'
      ) {
        return false;
      }

      const sec = l.section || l.moduleName || 'Studio';
      if (sectionFilter !== 'all' && sec !== sectionFilter) return false;

      if (timeFilter !== 'all') {
        const ms = getLogTimeMs(l);
        if (timeFilter === 'today' && ms < todayMs) return false;
        if (timeFilter === '24h' && ms < now - 24 * 3600 * 1000) return false;
        if (timeFilter === '7d' && ms < now - 7 * 24 * 3600 * 1000) return false;
      }

      if (q) {
        const hay = `${l.actionTitle} ${l.moduleName} ${l.section} ${l.fileName} ${l.fileType} ${l.details}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [logs, categoryFilter, sectionFilter, timeFilter, searchQuery]);

  const safeFileSlug = useMemo(() => {
    const base = (targetUser.email || targetUser.displayName || targetUser.uid)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    return base.slice(0, 40) || 'user';
  }, [targetUser.email, targetUser.displayName, targetUser.uid]);

  const todayDateTag = new Date().toISOString().slice(0, 10);

  const handleDownloadCsv = () => {
    const headers = [
      'Timestamp',
      'Account Email',
      'Account Name',
      'Category',
      'Module',
      'Section',
      'Action',
      'File Name',
      'File Type',
      'File Size',
      'Details',
    ];
    const rows = filteredLogs.map((l) => [
      csvEscape(formatLogTimestamp(l)),
      csvEscape(targetUser.email),
      csvEscape(targetUser.displayName),
      csvEscape(CATEGORY_META[l.category]?.label || l.category),
      csvEscape(l.moduleName),
      csvEscape(l.section),
      csvEscape(l.actionTitle),
      csvEscape(l.fileName),
      csvEscape(l.fileType),
      csvEscape(l.fileSizeBytes > 0 ? formatBytesCompact(l.fileSizeBytes) : ''),
      csvEscape(l.details),
    ]);
    const csvContent = `\uFEFF${[headers.map(csvEscape).join(','), ...rows.map((r) => r.join(','))].join('\r\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `activity-${safeFileSlug}-${todayDateTag}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    setActionNotice(`CSV রিপোর্ট ডাউনলোড হয়েছে (${filteredLogs.length}টি রেকর্ড)।`);
  };

  const handleDownloadJson = () => {
    const payload = {
      generatedAt: new Date().toISOString(),
      account: {
        uid: targetUser.uid,
        email: targetUser.email,
        displayName: targetUser.displayName,
        approvalStatus: targetUser.approvalStatus,
        role: targetUser.role,
      },
      summary: {
        totalShown: filteredLogs.length,
        totalLoaded: logs.length,
        uploads: summary.uploads,
        downloads: summary.downloads,
        prints: summary.prints,
        aiAndSaves: summary.aiAndSaves,
        sectionsUsed: summary.sectionsSorted.map(([section, count]) => ({ section, count })),
      },
      logs: filteredLogs,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `activity-${safeFileSlug}-${todayDateTag}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    setActionNotice(`JSON রিপোর্ট ডাউনলোড হয়েছে (${filteredLogs.length}টি রেকর্ড)।`);
  };

  const handleDownloadPdf = async () => {
    setExportingPdf(true);
    setActionNotice(null);
    try {
      const { jsPDF } = await import('jspdf');
      const W = 1240;
      const H = 1754;
      const marginX = 56;
      const contentW = W - marginX * 2;
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

      const createPageCanvas = (pageNum: number) => {
        const canvas = document.createElement('canvas');
        canvas.width = W;
        canvas.height = H;
        const ctx = canvas.getContext('2d')!;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, W, H);

        // Top navy bar
        ctx.fillStyle = '#0F4C81';
        ctx.fillRect(0, 0, W, 16);

        // Footer
        ctx.fillStyle = '#64748b';
        ctx.font = '500 18px "Segoe UI", Arial, sans-serif';
        ctx.fillText(
          `ABIR STUDIO AI · Admin Account Activity Audit · ${targetUser.email}`,
          marginX,
          H - 32
        );
        ctx.textAlign = 'right';
        ctx.fillText(`Page ${pageNum}`, W - marginX, H - 32);
        ctx.textAlign = 'left';

        return { canvas, ctx };
      };

      let pageNum = 1;
      let { canvas, ctx } = createPageCanvas(pageNum);
      let y = 58;

      // Page 1 Header
      ctx.fillStyle = '#0F4C81';
      ctx.font = '700 32px "Segoe UI", Arial, sans-serif';
      ctx.fillText('Account Activity & File Audit Report', marginX, y);
      y += 32;

      ctx.fillStyle = '#334155';
      ctx.font = '600 21px "Segoe UI", Arial, sans-serif';
      ctx.fillText(
        `${targetUser.displayName || 'User'}  (${targetUser.email})  ·  Status: ${targetUser.approvalStatus.toUpperCase()}`,
        marginX,
        y
      );
      y += 26;

      ctx.fillStyle = '#64748b';
      ctx.font = '400 18px "Segoe UI", Arial, sans-serif';
      ctx.fillText(
        `Generated: ${new Date().toLocaleString('en-GB')}  ·  Showing ${filteredLogs.length} of ${logs.length} records`,
        marginX,
        y
      );
      y += 26;

      // Summary Boxes Row
      const boxes = [
        { label: 'Total Actions', val: String(filteredLogs.length), bg: '#eff6ff', fg: '#1e3a8a' },
        {
          label: 'Files Uploaded',
          val: String(filteredLogs.filter((x) => x.category === 'file_upload').length),
          bg: '#fffbeb',
          fg: '#92400e',
        },
        {
          label: 'Downloads',
          val: String(filteredLogs.filter((x) => x.category === 'export_download').length),
          bg: '#ecfdf5',
          fg: '#065f46',
        },
        {
          label: 'Prints',
          val: String(filteredLogs.filter((x) => x.category === 'print').length),
          bg: '#f5f3ff',
          fg: '#5b21b6',
        },
        {
          label: 'AI / Cloud Saves',
          val: String(
            filteredLogs.filter((x) => x.category === 'ai_action' || x.category === 'cloud_save')
              .length
          ),
          bg: '#f0fdfa',
          fg: '#115e59',
        },
      ];
      const boxGap = 12;
      const boxW = (contentW - boxGap * (boxes.length - 1)) / boxes.length;
      boxes.forEach((b, idx) => {
        const bx = marginX + idx * (boxW + boxGap);
        ctx.fillStyle = b.bg;
        ctx.fillRect(bx, y, boxW, 68);
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1;
        ctx.strokeRect(bx, y, boxW, 68);
        ctx.fillStyle = b.fg;
        ctx.font = '700 28px "Segoe UI", Arial, sans-serif';
        ctx.fillText(b.val, bx + 14, y + 34);
        ctx.font = '600 15px "Segoe UI", Arial, sans-serif';
        ctx.fillText(b.label, bx + 14, y + 56);
      });
      y += 88;

      // Sections used summary line
      const sectionsLine =
        summary.sectionsSorted
          .slice(0, 8)
          .map(([sec, cnt]) => `${sec} (${cnt})`)
          .join('  ·  ') || 'No sections recorded yet';
      ctx.fillStyle = '#0f172a';
      ctx.font = '700 18px "Segoe UI", Arial, sans-serif';
      ctx.fillText('Tools & Sections Used:', marginX, y);
      y += 22;
      ctx.fillStyle = '#334155';
      ctx.font = '400 17px "Segoe UI", Arial, sans-serif';
      const secWrapped = wrapCanvasText(ctx, sectionsLine, contentW, 2);
      for (const line of secWrapped) {
        ctx.fillText(line, marginX, y);
        y += 22;
      }
      y += 12;

      const drawTableHeader = () => {
        ctx.fillStyle = '#0F4C81';
        ctx.fillRect(marginX, y, contentW, 38);
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 16px "Segoe UI", Arial, sans-serif';
        ctx.fillText('Date & Time', marginX + 10, y + 24);
        ctx.fillText('Category', marginX + 215, y + 24);
        ctx.fillText('Section & Tool', marginX + 355, y + 24);
        ctx.fillText('Action & Uploaded File Details', marginX + 645, y + 24);
        y += 42;
      };

      drawTableHeader();

      if (filteredLogs.length === 0) {
        ctx.fillStyle = '#64748b';
        ctx.font = '500 20px "Segoe UI", Arial, sans-serif';
        ctx.fillText('No activity records match the selected filters.', marginX + 12, y + 34);
      } else {
        filteredLogs.forEach((log, idx) => {
          const rowH = 64;
          if (y + rowH > H - 64) {
            pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297);
            pdf.addPage();
            pageNum++;
            const next = createPageCanvas(pageNum);
            canvas = next.canvas;
            ctx = next.ctx;
            y = 48;
            drawTableHeader();
          }

          ctx.fillStyle = idx % 2 === 0 ? '#f8fafc' : '#ffffff';
          ctx.fillRect(marginX, y, contentW, rowH);
          ctx.strokeStyle = '#e2e8f0';
          ctx.lineWidth = 1;
          ctx.strokeRect(marginX, y, contentW, rowH);

          // Col 1: Date & Time
          ctx.fillStyle = '#334155';
          ctx.font = '500 15px "Segoe UI", Arial, sans-serif';
          const tsLines = wrapCanvasText(ctx, formatLogTimestamp(log), 195, 2);
          ctx.fillText(tsLines[0] || '', marginX + 10, y + 24);
          if (tsLines[1]) ctx.fillText(tsLines[1], marginX + 10, y + 45);

          // Col 2: Category
          ctx.fillStyle = '#0F4C81';
          ctx.font = '700 15px "Segoe UI", Arial, sans-serif';
          ctx.fillText(
            CATEGORY_META[log.category]?.label || log.category,
            marginX + 215,
            y + 30
          );

          // Col 3: Section & Tool
          ctx.fillStyle = '#0f172a';
          ctx.font = '600 15px "Segoe UI", Arial, sans-serif';
          const secLines = wrapCanvasText(ctx, log.section || log.moduleName, 275, 2);
          ctx.fillText(secLines[0] || '', marginX + 355, y + 24);
          if (secLines[1]) {
            ctx.fillStyle = '#475569';
            ctx.font = '400 14px "Segoe UI", Arial, sans-serif';
            ctx.fillText(secLines[1], marginX + 355, y + 45);
          } else if (log.moduleName && log.moduleName !== log.section) {
            ctx.fillStyle = '#64748b';
            ctx.font = '400 14px "Segoe UI", Arial, sans-serif';
            ctx.fillText(
              wrapCanvasText(ctx, log.moduleName, 275, 1)[0] || '',
              marginX + 355,
              y + 45
            );
          }

          // Col 4: Action + File + Details
          ctx.fillStyle = '#0f172a';
          ctx.font = '600 15px "Segoe UI", Arial, sans-serif';
          const line1 = wrapCanvasText(ctx, log.actionTitle, 465, 1)[0] || '';
          ctx.fillText(line1, marginX + 645, y + 24);

          const subParts: string[] = [];
          if (log.fileName) {
            const sizeTxt = log.fileSizeBytes > 0 ? ` (${formatBytesCompact(log.fileSizeBytes)})` : '';
            subParts.push(`File: ${log.fileName}${sizeTxt}`);
          }
          if (log.details) subParts.push(log.details);
          ctx.fillStyle = '#475569';
          ctx.font = '400 14px "Segoe UI", Arial, sans-serif';
          const line2 = wrapCanvasText(ctx, subParts.join(' · ') || '—', 465, 1)[0] || '';
          ctx.fillText(line2, marginX + 645, y + 45);

          y += rowH;
        });
      }

      pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297);
      pdf.save(`activity-report-${safeFileSlug}-${todayDateTag}.pdf`);
      setActionNotice(`PDF রিপোর্ট ডাউনলোড হয়েছে (${filteredLogs.length}টি রেকর্ড)।`);
    } catch (err: any) {
      setErrorText(err?.message || 'PDF export failed.');
    } finally {
      setExportingPdf(false);
    }
  };

  const handlePrintReport = async () => {
    setPrintingReport(true);
    setActionNotice(null);
    try {
      const uploadedRowsHtml = summary.uploadedFilesList
        .slice(0, 60)
        .map(
          (f) => `
          <tr>
            <td style="padding:5px 8px;border:1px solid #cbd5e1;">${escapeHtml(formatLogTimestamp(f))}</td>
            <td style="padding:5px 8px;border:1px solid #cbd5e1;font-weight:600;">${escapeHtml(f.fileName || f.actionTitle)}</td>
            <td style="padding:5px 8px;border:1px solid #cbd5e1;">${escapeHtml(f.fileType || 'FILE')}</td>
            <td style="padding:5px 8px;border:1px solid #cbd5e1;">${escapeHtml(formatBytesCompact(f.fileSizeBytes))}</td>
            <td style="padding:5px 8px;border:1px solid #cbd5e1;">${escapeHtml(f.section || f.moduleName)}</td>
          </tr>`
        )
        .join('');

      const logRowsHtml = filteredLogs
        .map((l) => {
          const fileMeta = l.fileName
            ? `<div style="margin-top:2px;font-size:10px;color:#0F4C81;font-weight:600;">File: ${escapeHtml(l.fileName)}${
                l.fileSizeBytes > 0 ? ` (${escapeHtml(formatBytesCompact(l.fileSizeBytes))})` : ''
              }</div>`
            : '';
          const detailsMeta = l.details
            ? `<div style="margin-top:2px;font-size:10px;color:#475569;">${escapeHtml(l.details)}</div>`
            : '';
          return `
          <tr>
            <td style="padding:6px 8px;border:1px solid #cbd5e1;white-space:nowrap;font-size:10px;">${escapeHtml(
              formatLogTimestamp(l)
            )}</td>
            <td style="padding:6px 8px;border:1px solid #cbd5e1;font-size:10px;font-weight:700;">${escapeHtml(
              CATEGORY_META[l.category]?.label || l.category
            )}</td>
            <td style="padding:6px 8px;border:1px solid #cbd5e1;font-size:10px;">
              <div style="font-weight:700;color:#0f172a;">${escapeHtml(l.section || l.moduleName)}</div>
              <div style="color:#64748b;">${escapeHtml(l.moduleName)}</div>
            </td>
            <td style="padding:6px 8px;border:1px solid #cbd5e1;font-size:10.5px;">
              <div style="font-weight:600;color:#0f172a;">${escapeHtml(l.actionTitle)}</div>
              ${fileMeta}
              ${detailsMeta}
            </td>
          </tr>`;
        })
        .join('');

      const reportHtml = `
        <div style="font-family:'Segoe UI',Arial,sans-serif;color:#0f172a;padding:6px 4px;">
          <div style="border-bottom:3px solid #0F4C81;padding-bottom:10px;margin-bottom:14px;display:flex;justify-content:space-between;align-items:flex-end;">
            <div>
              <div style="font-size:18px;font-weight:800;color:#0F4C81;">Account Activity & Uploaded Files Report</div>
              <div style="font-size:12px;font-weight:600;margin-top:4px;">${escapeHtml(
                targetUser.displayName || 'User'
              )} &lt;${escapeHtml(targetUser.email)}&gt; · Status: ${escapeHtml(
                targetUser.approvalStatus.toUpperCase()
              )}</div>
            </div>
            <div style="text-align:right;font-size:10px;color:#475569;">
              <div>Generated: ${escapeHtml(new Date().toLocaleString('en-GB'))}</div>
              <div>Total Records: ${filteredLogs.length} / ${logs.length}</div>
            </div>
          </div>

          <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin-bottom:14px;">
            <div style="border:1px solid #cbd5e1;border-radius:6px;padding:8px;background:#f8fafc;">
              <div style="font-size:16px;font-weight:800;color:#0F4C81;">${filteredLogs.length}</div>
              <div style="font-size:10px;color:#475569;">Total Actions</div>
            </div>
            <div style="border:1px solid #fde68a;border-radius:6px;padding:8px;background:#fffbeb;">
              <div style="font-size:16px;font-weight:800;color:#92400e;">${summary.uploads}</div>
              <div style="font-size:10px;color:#92400e;">Files Uploaded</div>
            </div>
            <div style="border:1px solid #a7f3d0;border-radius:6px;padding:8px;background:#ecfdf5;">
              <div style="font-size:16px;font-weight:800;color:#065f46;">${summary.downloads}</div>
              <div style="font-size:10px;color:#065f46;">Downloads</div>
            </div>
            <div style="border:1px solid #ddd6fe;border-radius:6px;padding:8px;background:#f5f3ff;">
              <div style="font-size:16px;font-weight:800;color:#5b21b6;">${summary.prints}</div>
              <div style="font-size:10px;color:#5b21b6;">Prints</div>
            </div>
            <div style="border:1px solid #99f6e4;border-radius:6px;padding:8px;background:#f0fdfa;">
              <div style="font-size:16px;font-weight:800;color:#115e59;">${summary.aiAndSaves}</div>
              <div style="font-size:10px;color:#115e59;">AI & Cloud Saves</div>
            </div>
          </div>

          <div style="margin-bottom:12px;font-size:11px;">
            <strong>Tools & Sections Used:</strong>
            ${
              summary.sectionsSorted.length > 0
                ? summary.sectionsSorted
                    .map(([sec, cnt]) => `${escapeHtml(sec)} (${cnt})`)
                    .join(', ')
                : 'None'
            }
          </div>

          ${
            uploadedRowsHtml
              ? `<div style="margin-bottom:14px;">
                  <div style="font-size:12px;font-weight:700;margin-bottom:6px;color:#92400e;">Uploaded Files History</div>
                  <table style="width:100%;border-collapse:collapse;font-size:10px;">
                    <thead>
                      <tr style="background:#fef3c7;">
                        <th style="padding:5px 8px;border:1px solid #cbd5e1;text-align:left;">Time</th>
                        <th style="padding:5px 8px;border:1px solid #cbd5e1;text-align:left;">File Name</th>
                        <th style="padding:5px 8px;border:1px solid #cbd5e1;text-align:left;">Type</th>
                        <th style="padding:5px 8px;border:1px solid #cbd5e1;text-align:left;">Size</th>
                        <th style="padding:5px 8px;border:1px solid #cbd5e1;text-align:left;">Uploaded In Section</th>
                      </tr>
                    </thead>
                    <tbody>${uploadedRowsHtml}</tbody>
                  </table>
                </div>`
              : ''
          }

          <div style="font-size:12px;font-weight:700;margin-bottom:6px;color:#0F4C81;">Chronological Work Log</div>
          <table style="width:100%;border-collapse:collapse;font-size:10.5px;">
            <thead>
              <tr style="background:#0F4C81;color:#ffffff;">
                <th style="padding:6px 8px;border:1px solid #0F4C81;text-align:left;">Date & Time</th>
                <th style="padding:6px 8px;border:1px solid #0F4C81;text-align:left;">Category</th>
                <th style="padding:6px 8px;border:1px solid #0F4C81;text-align:left;">Section / Tool</th>
                <th style="padding:6px 8px;border:1px solid #0F4C81;text-align:left;">Action / File / Details</th>
              </tr>
            </thead>
            <tbody>
              ${
                logRowsHtml ||
                '<tr><td colspan="4" style="padding:12px;text-align:center;border:1px solid #cbd5e1;color:#64748b;">No records found</td></tr>'
              }
            </tbody>
          </table>
        </div>
      `;

      const { printHtmlContentDirect } = await import('../../utils/directPrint');
      const res = await printHtmlContentDirect(
        reportHtml,
        `Activity Report - ${targetUser.email}`,
        10
      );
      if (!res.openedNativeDialog) {
        try {
          window.print();
        } catch {
          // ignore if iframe sandbox blocks print; user can also download PDF
        }
      }
      setActionNotice('প্রিন্ট ডায়ালগ ওপেন করা হয়েছে (প্রিন্টার না থাকলে Download PDF ব্যবহার করুন)।');
    } catch (err: any) {
      setErrorText(err?.message || 'Print failed.');
    } finally {
      setPrintingReport(false);
    }
  };

  const handleConfirmClearLogs = async () => {
    if (logs.length === 0) return;
    setClearingLogs(true);
    setErrorText(null);
    try {
      await deleteUserActivityLogsAdmin(
        targetUser.uid,
        logs.map((l) => l.id)
      );
      setLogs([]);
      setConfirmClear(false);
      setActionNotice('এই অ্যাকাউন্টের সেভ করা অ্যাক্টিভিটি লগ ক্লিয়ার করা হয়েছে।');
    } catch (err: any) {
      setErrorText(err?.message || 'Could not clear logs.');
    } finally {
      setClearingLogs(false);
    }
  };

  return (
    <div className="mt-3 rounded-xl border border-[#0F4C81]/25 bg-white p-4 space-y-4 shadow-xs dark:border-slate-700 dark:bg-slate-900/95">
      {/* Top Bar: Identity + Action Buttons (Print / PDF / CSV / JSON / Refresh / Clear) */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Activity className="h-4 w-4 text-[#0F4C81] dark:text-[#F4B400]" />
            <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
              Account Activity & File Audit — {targetUser.email}
            </h4>
            <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              Admin Only · Silent Track
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            এই অ্যাকাউন্ট থেকে কোন কোন টুল ও সেকশন ব্যবহার হয়েছে, কী কী ফাইল আপলোড, ডাউনলোড, প্রিন্ট বা AI কাজ করা হয়েছে তা এখানে দেখা যাবে।
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={loading || refreshing}
            onClick={() => void handleRefresh()}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            disabled={loading || printingReport || filteredLogs.length === 0}
            onClick={() => void handlePrintReport()}
            className="inline-flex items-center gap-1 rounded-lg bg-[#0F4C81] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#0c3d68] disabled:opacity-50 cursor-pointer"
          >
            {printingReport ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Printer className="h-3.5 w-3.5" />
            )}
            <span>Print Report</span>
          </button>

          <button
            type="button"
            disabled={loading || exportingPdf || filteredLogs.length === 0}
            onClick={() => void handleDownloadPdf()}
            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300 cursor-pointer"
          >
            {exportingPdf ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FileDown className="h-3.5 w-3.5" />
            )}
            <span>PDF</span>
          </button>

          <button
            type="button"
            disabled={loading || filteredLogs.length === 0}
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300 cursor-pointer"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>CSV (Excel)</span>
          </button>

          <button
            type="button"
            disabled={loading || filteredLogs.length === 0}
            onClick={handleDownloadJson}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>JSON</span>
          </button>

          {canClearLogs &&
            logs.length > 0 &&
            (!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-500 hover:border-red-200 hover:text-red-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Clear</span>
              </button>
            ) : (
              <div className="inline-flex items-center gap-1 rounded-lg border border-red-300 bg-red-50 px-2 py-1 dark:border-red-800 dark:bg-red-950/40">
                <button
                  type="button"
                  disabled={clearingLogs}
                  onClick={() => void handleConfirmClearLogs()}
                  className="text-[11px] font-bold text-red-700 hover:underline dark:text-red-300 cursor-pointer"
                >
                  {clearingLogs ? 'Deleting...' : 'Confirm Clear'}
                </button>
                <span className="text-slate-400">|</span>
                <button
                  type="button"
                  disabled={clearingLogs}
                  onClick={() => setConfirmClear(false)}
                  className="text-[11px] font-medium text-slate-600 hover:underline dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ))}
        </div>
      </div>

      {errorText && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          {errorText}
        </div>
      )}

      {actionNotice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
          {actionNotice}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-8 text-xs text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin text-[#0F4C81]" />
          <span>অ্যাক্টিভিটি লগ লোড হচ্ছে...</span>
        </div>
      ) : (
        <>
          {/* KPI Summary Strip */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2 dark:border-slate-800 dark:bg-slate-800/50">
              <div className="font-mono text-base font-extrabold text-slate-900 dark:text-white tabular-nums">
                {summary.total}
              </div>
              <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                মোট কাজ (Actions)
              </div>
            </div>

            <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 dark:border-amber-900/40 dark:bg-amber-950/25">
              <div className="flex items-center justify-between">
                <span className="font-mono text-base font-extrabold text-amber-800 dark:text-amber-300 tabular-nums">
                  {summary.uploads}
                </span>
                <Upload className="h-3.5 w-3.5 text-amber-600" />
              </div>
              <div className="text-[10px] font-semibold text-amber-900/80 dark:text-amber-200">
                ফাইল আপলোড ({formatBytesCompact(summary.totalUploadBytes)})
              </div>
            </div>

            <div className="rounded-lg border border-sky-200 bg-sky-50/70 px-3 py-2 dark:border-sky-900/40 dark:bg-sky-950/25">
              <div className="flex items-center justify-between">
                <span className="font-mono text-base font-extrabold text-sky-800 dark:text-sky-300 tabular-nums">
                  {summary.sectionsSorted.length}
                </span>
                <Layers className="h-3.5 w-3.5 text-sky-600" />
              </div>
              <div className="text-[10px] font-semibold text-sky-900/80 dark:text-sky-200">
                ব্যবহৃত সেকশন ({summary.tools} বার)
              </div>
            </div>

            <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 dark:border-emerald-900/40 dark:bg-emerald-950/25">
              <div className="flex items-center justify-between">
                <span className="font-mono text-base font-extrabold text-emerald-800 dark:text-emerald-300 tabular-nums">
                  {summary.downloads}
                </span>
                <Download className="h-3.5 w-3.5 text-emerald-600" />
              </div>
              <div className="text-[10px] font-semibold text-emerald-900/80 dark:text-emerald-200">
                ফাইল ডাউনলোড
              </div>
            </div>

            <div className="rounded-lg border border-purple-200 bg-purple-50/70 px-3 py-2 dark:border-purple-900/40 dark:bg-purple-950/25">
              <div className="flex items-center justify-between">
                <span className="font-mono text-base font-extrabold text-purple-800 dark:text-purple-300 tabular-nums">
                  {summary.prints}
                </span>
                <Printer className="h-3.5 w-3.5 text-purple-600" />
              </div>
              <div className="text-[10px] font-semibold text-purple-900/80 dark:text-purple-200">
                প্রিন্ট কমান্ড
              </div>
            </div>

            <div className="rounded-lg border border-teal-200 bg-teal-50/70 px-3 py-2 dark:border-teal-900/40 dark:bg-teal-950/25">
              <div className="flex items-center justify-between">
                <span className="font-mono text-base font-extrabold text-teal-800 dark:text-teal-300 tabular-nums">
                  {summary.aiAndSaves}
                </span>
                <Sparkles className="h-3.5 w-3.5 text-teal-600" />
              </div>
              <div className="text-[10px] font-semibold text-teal-900/80 dark:text-teal-200">
                AI ও ক্লাউড সেভ
              </div>
            </div>
          </div>

          {/* Interactive Tools / Sections Used Breakdown */}
          {summary.sectionsSorted.length > 0 && (
            <div className="rounded-lg border border-slate-200/80 bg-slate-50/60 p-3 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200">
                  <FolderKanban className="h-3.5 w-3.5 text-[#0F4C81] dark:text-[#F4B400]" />
                  <span>কোন কোন সেকশন / টুল ব্যবহার করেছে (ক্লিক করে ফিল্টার করুন):</span>
                </span>
                {sectionFilter !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setSectionFilter('all')}
                    className="text-[11px] font-semibold text-[#0F4C81] hover:underline dark:text-[#F4B400] cursor-pointer"
                  >
                    সব সেকশন দেখুন
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {summary.sectionsSorted.map(([sec, count]) => {
                  const active = sectionFilter === sec;
                  return (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => setSectionFilter(active ? 'all' : sec)}
                      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-semibold cursor-pointer transition-colors ${
                        active
                          ? 'border-[#0F4C81] bg-[#0F4C81] text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                      }`}
                    >
                      <span>{sec}</span>
                      <span
                        className={`rounded px-1 font-mono text-[10px] tabular-nums ${
                          active
                            ? 'bg-white/20 text-white'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Uploaded Files Quick Summary Strip */}
          {summary.uploadedFilesList.length > 0 && (
            <div className="rounded-lg border border-amber-200/80 bg-amber-50/40 p-3 dark:border-amber-900/40 dark:bg-amber-950/15">
              <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold text-amber-900 dark:text-amber-300">
                <CloudUpload className="h-3.5 w-3.5" />
                <span>আপলোড করা ফাইলসমূহ ({summary.uploadedFilesList.length}টি):</span>
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                {summary.uploadedFilesList.slice(0, 24).map((f) => (
                  <div
                    key={f.id}
                    className="inline-flex items-center gap-1.5 rounded-md border border-amber-200 bg-white px-2 py-1 text-[11px] text-slate-700 dark:border-amber-800/50 dark:bg-slate-900 dark:text-slate-200"
                    title={`${f.fileName} — Section: ${f.section || f.moduleName} — ${formatLogTimestamp(f)}`}
                  >
                    <span className="font-semibold text-amber-800 dark:text-amber-300 max-w-[180px] truncate">
                      {f.fileName || f.actionTitle}
                    </span>
                    {f.fileSizeBytes > 0 && (
                      <span className="font-mono text-[10px] text-slate-500">
                        ({formatBytesCompact(f.fileSizeBytes)})
                      </span>
                    )}
                    <span className="rounded bg-slate-100 px-1 text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {f.section || f.moduleName}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Filter & Search Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              {(
                [
                  { id: 'all', label: `সব (${logs.length})` },
                  { id: 'file_upload', label: `আপলোড (${summary.uploads})` },
                  { id: 'tools_sections', label: `টুল/সেকশন (${summary.tools})` },
                  { id: 'export_download', label: `ডাউনলোড (${summary.downloads})` },
                  { id: 'print', label: `প্রিন্ট (${summary.prints})` },
                  { id: 'ai_saves', label: `AI ও সেভ (${summary.aiAndSaves})` },
                ] as ReadonlyArray<{ id: CategoryFilter; label: string }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategoryFilter(tab.id)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                    categoryFilter === tab.id
                      ? 'border-[#0F4C81] bg-[#0F4C81] text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <select
                value={timeFilter}
                onChange={(e) => setTimeFilter(e.target.value as TimeFilter)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="all">সব সময় (All)</option>
                <option value="today">আজকে (Today)</option>
                <option value="24h">গত ২৪ ঘণ্টা</option>
                <option value="7d">গত ৭ দিন</option>
              </select>

              <div className="relative flex-1 sm:w-56">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ফাইল, সেকশন বা কাজের নাম খুঁজুন..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 py-1 text-[11px] dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>
          </div>

          {/* Detailed Chronological Activity Table */}
          {filteredLogs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-500 dark:border-slate-700">
              {logs.length === 0
                ? 'এই অ্যাকাউন্ট থেকে এখনো কোনো কাজের বা ফাইল আপলোডের রেকর্ড জমা হয়নি।'
                : 'নির্বাচিত ফিল্টারে কোনো অ্যাক্টিভিটি পাওয়া যায়নি।'}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 max-h-[420px] overflow-y-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="sticky top-0 z-10 bg-slate-100 text-[11px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  <tr>
                    <th className="px-3 py-2.5 border-b border-slate-200 dark:border-slate-700 whitespace-nowrap">
                      সময় (Date & Time)
                    </th>
                    <th className="px-3 py-2.5 border-b border-slate-200 dark:border-slate-700 whitespace-nowrap">
                      ধরন (Type)
                    </th>
                    <th className="px-3 py-2.5 border-b border-slate-200 dark:border-slate-700">
                      সেকশন ও টুল (Section / Tool)
                    </th>
                    <th className="px-3 py-2.5 border-b border-slate-200 dark:border-slate-700">
                      কাজ, ফাইল ও বিস্তারিত (Work & Files)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredLogs.map((log) => {
                    const meta = CATEGORY_META[log.category] || CATEGORY_META.tool_open;
                    return (
                      <tr
                        key={log.id}
                        className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 align-top"
                      >
                        <td className="px-3 py-2.5 font-mono text-[11px] text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {formatLogTimestamp(log)}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-bold ${meta.badgeClass}`}
                          >
                            {meta.bnLabel}
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-slate-900 dark:text-white text-[11px]">
                            {log.section || log.moduleName}
                          </div>
                          {log.moduleName && log.moduleName !== log.section && (
                            <div className="text-[10px] text-slate-500 dark:text-slate-400">
                              {log.moduleName}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-slate-900 dark:text-slate-100 text-[11px]">
                            {log.actionTitle}
                          </div>
                          {log.fileName && (
                            <div className="mt-1 inline-flex flex-wrap items-center gap-1.5 rounded border border-amber-200 bg-amber-50/80 px-2 py-0.5 text-[10px] font-medium text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200">
                              <span>ফাইল: {log.fileName}</span>
                              {log.fileType && (
                                <span className="font-mono opacity-80">[{log.fileType}]</span>
                              )}
                              {log.fileSizeBytes > 0 && (
                                <span className="font-mono font-bold">
                                  {formatBytesCompact(log.fileSizeBytes)}
                                </span>
                              )}
                            </div>
                          )}
                          {log.details && (
                            <div className="mt-1 text-[10px] text-slate-500 dark:text-slate-400 break-words">
                              {log.details}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
};
