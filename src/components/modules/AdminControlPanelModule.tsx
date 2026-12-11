import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BellRing,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Clock,
  Crown,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Layers,
  Loader2,
  Lock,
  Mail,
  Megaphone,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  UserCheck,
  UserCog,
  UserPlus,
  Users,
  UserX,
} from 'lucide-react';
import {
  AdminPermissionKey,
  AdminPermissions,
  CustomFeatureSectionKey,
  CustomStudioFeature,
  LiveAnnouncementConfig,
  LiveSiteConfig,
  MemberInviteRecord,
  ModuleId,
  PresenceSessionInterval,
  UserAccessRecord,
  UserApprovalStatus,
  UserPresenceRecord,
  UserRole,
} from '../../types/studio';
import {
  SERVICE_SECTION_META,
  STUDIO_SERVICE_CARDS,
} from '../../data/studioDirectoryData';
import {
  createMemberInviteStaff,
  DEFAULT_ADMIN_PERMISSIONS,
  DEFAULT_MODERATOR_PERMISSIONS,
  deleteMemberInviteStaff,
  deleteUserRecordAdmin,
  EMPTY_STAFF_PERMISSIONS,
  isAdminEmail,
  normalizeAdminPermissions,
  saveLiveSiteConfigAdmin,
  updateMemberInviteStatusStaff,
  updateStaffRoleAndPermissionsOwner,
  updateUserApprovalAdmin,
} from '../../utils/firebaseClient';
import { AccountActivityInspector } from './AccountActivityInspector';

interface AdminControlPanelModuleProps {
  adminUid: string;
  adminEmail: string;
  isOwner: boolean;
  staffRole: 'owner' | 'admin' | 'moderator';
  staffPermissions: AdminPermissions;
  users: UserAccessRecord[];
  memberInvites?: MemberInviteRecord[];
  usersError: string | null;
  presenceByUid: Record<string, UserPresenceRecord>;
  presenceError?: string | null;
  liveConfig: LiveSiteConfig;
  onPreviewAnnouncement: (announcement: LiveAnnouncementConfig) => void;
  onRefreshUsers?: () => Promise<void>;
}

type AdminPanelTab = 'users' | 'team' | 'activity' | 'features' | 'popup' | 'branding';

const STAFF_PERMISSION_META: Array<{
  key: AdminPermissionKey;
  label: string;
  bnDesc: string;
}> = [
  {
    key: 'approveUsers',
    label: 'Approve / Waitlist Users',
    bnDesc: 'নতুন ইউজার Approve ও Waitlist করা',
  },
  {
    key: 'rejectBlockUsers',
    label: 'Reject / Block / Delete Users',
    bnDesc: 'সাধারণ ইউজার Block বা Remove করা (অ্যাডমিন/ওনারকে নয়)',
  },
  {
    key: 'viewLivePresence',
    label: 'Live Online & 24h Activity',
    bnDesc: 'সবুজ/সাদা ডট ও ২৪ ঘণ্টার Active সময় দেখা',
  },
  {
    key: 'viewActivityLogs',
    label: 'View Account Activity & Files',
    bnDesc: 'কোন মেম্বার কী কাজ ও ফাইল আপলোড করেছে দেখা',
  },
  {
    key: 'clearActivityLogs',
    label: 'Clear / Delete Activity Logs',
    bnDesc: 'অ্যাকাউন্টের সেভ করা অ্যাক্টিভিটি লগ ডিলিট করা',
  },
  {
    key: 'manageFeatures',
    label: 'Manage Live Features & Sidebar',
    bnDesc: 'হোম পেজের সার্ভিস ও সাইডবার অপশন যোগ/হাইড করা',
  },
  {
    key: 'managePopup',
    label: 'Publish Live Update Popup',
    bnDesc: 'নতুন আপডেট পপআপ পাবলিশ ও এডিট করা',
  },
  {
    key: 'manageBranding',
    label: 'Global Name & Notice',
    bnDesc: 'ওয়েবসাইটের নাম, ট্যাগলাইন ও নোটিশ পরিবর্তন করা',
  },
];

const READ_ONLY_STAFF_PERMISSIONS: AdminPermissions = {
  approveUsers: false,
  rejectBlockUsers: false,
  viewLivePresence: true,
  viewActivityLogs: true,
  clearActivityLogs: false,
  manageFeatures: false,
  managePopup: false,
  manageBranding: false,
};

const ONLINE_STALE_THRESHOLD_MS = 75_000;

function isUserCurrentlyOnline(
  presence: UserPresenceRecord | undefined,
  nowMs: number
): boolean {
  return Boolean(
    presence &&
      presence.isOnline &&
      presence.lastSeenMs > 0 &&
      nowMs - presence.lastSeenMs <= ONLINE_STALE_THRESHOLD_MS
  );
}

function formatRelativeLastActive(lastSeenMs: number, nowMs: number): string {
  if (!lastSeenMs || lastSeenMs <= 0) {
    return 'এখনো সক্রিয় হয়নি';
  }
  const diffSec = Math.max(0, Math.floor((nowMs - lastSeenMs) / 1000));
  if (diffSec < 60) {
    return 'এইমাত্র (১ মি. কম আগে)';
  }
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) {
    return `${diffMin} মিনিট আগে (${diffMin}m ago)`;
  }
  const hours = Math.floor(diffMin / 60);
  const remMin = diffMin % 60;
  if (hours < 24) {
    return remMin > 0
      ? `${hours} ঘণ্টা ${remMin} মি. আগে`
      : `${hours} ঘণ্টা আগে`;
  }
  const days = Math.floor(hours / 24);
  const remHr = hours % 24;
  return remHr > 0 ? `${days} দিন ${remHr} ঘণ্টা আগে` : `${days} দিন আগে`;
}

function formatClockTime(ms: number): string {
  try {
    return new Date(ms).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return '';
  }
}

function formatDurationBn(ms: number, hasSession: boolean): string {
  if (ms <= 0) {
    return hasSession ? '১ মিনিটের কম' : '০ মিনিট';
  }
  if (ms < 60_000) {
    return hasSession ? '১ মিনিটের কম' : '০ মিনিট';
  }
  const totalMins = Math.floor(ms / 60_000);
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hrs === 0) return `${mins} মিনিট`;
  if (mins === 0) return `${hrs} ঘণ্টা`;
  return `${hrs} ঘণ্টা ${mins} মি.`;
}

interface ComputedActivityInterval extends PresenceSessionInterval {
  durationMs: number;
  isLive: boolean;
}

function computeActivityWindow(
  presence: UserPresenceRecord | undefined,
  windowStartMs: number,
  windowEndMs: number,
  nowMs: number
): {
  intervals: ComputedActivityInterval[];
  totalActiveMs: number;
} {
  if (!presence) {
    return { intervals: [], totalActiveMs: 0 };
  }
  const online = isUserCurrentlyOnline(presence, nowMs);
  const rawList: PresenceSessionInterval[] = [...(presence.sessions || [])];

  if (online) {
    const liveStart = presence.currentSessionStartMs || presence.lastSeenMs || nowMs;
    rawList.push({
      startMs: liveStart,
      endMs: Math.max(liveStart, nowMs),
    });
  }

  const clipped: PresenceSessionInterval[] = [];
  for (const item of rawList) {
    const startMs = Math.max(item.startMs, windowStartMs);
    const endMs = Math.min(item.endMs, windowEndMs);
    if (endMs >= startMs) {
      clipped.push({ startMs, endMs });
    }
  }

  if (clipped.length === 0) {
    return { intervals: [], totalActiveMs: 0 };
  }

  clipped.sort((a, b) => a.startMs - b.startMs);

  const merged: PresenceSessionInterval[] = [];
  for (const seg of clipped) {
    const prev = merged[merged.length - 1];
    if (prev && seg.startMs - prev.endMs <= 20_000) {
      prev.endMs = Math.max(prev.endMs, seg.endMs);
    } else {
      merged.push({ startMs: seg.startMs, endMs: seg.endMs });
    }
  }

  let totalActiveMs = 0;
  const intervals: ComputedActivityInterval[] = merged.map((seg, idx) => {
    const durationMs = Math.max(0, seg.endMs - seg.startMs);
    totalActiveMs += durationMs;
    const isLast = idx === merged.length - 1;
    return {
      startMs: seg.startMs,
      endMs: seg.endMs,
      durationMs,
      isLive: Boolean(online && isLast && seg.endMs >= windowEndMs - 15_000),
    };
  });

  // Sort newest first for quick reading in UI
  intervals.reverse();
  return { intervals, totalActiveMs };
}

const MODULE_CONTROLS: Array<{ id: Exclude<ModuleId, 'home' | 'admin'>; label: string }> = [
  { id: 'passport', label: 'Passport & Stamp AI' },
  { id: 'batchphoto', label: 'Batch & Joint Photo' },
  { id: 'idscanner', label: 'Smart ID Scanner Pro' },
  { id: 'a4scanner', label: 'A4 Page Scanner' },
  { id: 'teletalk', label: 'Govt Job Resizer' },
  { id: 'doctemplates', label: 'Ready Docs & Forms' },
  { id: 'handwritingocr', label: 'Handwriting to Word' },
  { id: 'letterhead', label: 'Pad & Letterhead' },
  { id: 'pdftools', label: 'PDF Studio (Img↔PDF)' },
  { id: 'bdtoolkit', label: 'Bangla & BD Toolkit' },
  { id: 'utilities', label: 'CV, POS Memo & QR' },
  { id: 'aistudio', label: 'AI Creative & Voice' },
  { id: 'extratools', label: 'Office, Calc & Daily Hub' },
  { id: 'showcase3d', label: '3D Studio Showcase' },
];

const FEATURE_ICON_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'sparkles', label: 'Sparkles / New' },
  { value: 'globe', label: 'Web Portal' },
  { value: 'camera', label: 'Photo Camera' },
  { value: 'idcard', label: 'ID / Smart Card' },
  { value: 'scan', label: 'Document Scan' },
  { value: 'letterhead', label: 'Pad / Letter' },
  { value: 'pdf_up', label: 'PDF Document' },
  { value: 'qr', label: 'QR / Code' },
  { value: 'calc', label: 'Calculator' },
  { value: 'wand', label: 'AI Tool' },
  { value: 'phone', label: 'Contact / Help' },
];

const FEATURE_COLOR_PRESETS = [
  '#0F4C81',
  '#047857',
  '#4F46E5',
  '#DC2626',
  '#D97706',
  '#7C3AED',
  '#0D9488',
  '#E11D48',
];

export const AdminControlPanelModule: React.FC<AdminControlPanelModuleProps> = ({
  adminUid,
  adminEmail,
  isOwner,
  staffRole,
  staffPermissions,
  users,
  memberInvites = [],
  usersError,
  presenceByUid,
  presenceError,
  liveConfig,
  onPreviewAnnouncement,
  onRefreshUsers,
}) => {
  const canApproveUsers = isOwner || staffPermissions.approveUsers;
  const canRejectBlockUsers = isOwner || staffPermissions.rejectBlockUsers;
  const canViewLivePresence = isOwner || staffPermissions.viewLivePresence;
  const canViewActivityLogs = isOwner || staffPermissions.viewActivityLogs;
  const canClearActivityLogs = isOwner || staffPermissions.clearActivityLogs;
  const canManageFeatures = isOwner || staffPermissions.manageFeatures;
  const canManagePopup = isOwner || staffPermissions.managePopup;
  const canManageBranding = isOwner || staffPermissions.manageBranding;

  const canAccessUsersTab =
    canApproveUsers || canRejectBlockUsers || canViewActivityLogs || canViewLivePresence;

  const allowedTabsList = useMemo<AdminPanelTab[]>(() => {
    const list: AdminPanelTab[] = [];
    if (canAccessUsersTab) list.push('users');
    if (isOwner) list.push('team');
    if (canViewLivePresence) list.push('activity');
    if (canManageFeatures) list.push('features');
    if (canManagePopup) list.push('popup');
    if (canManageBranding) list.push('branding');
    return list;
  }, [
    canAccessUsersTab,
    isOwner,
    canViewLivePresence,
    canManageFeatures,
    canManagePopup,
    canManageBranding,
  ]);

  const [activeTab, setActiveTab] = useState<AdminPanelTab>(() =>
    canAccessUsersTab
      ? 'users'
      : isOwner
      ? 'team'
      : canViewLivePresence
      ? 'activity'
      : canManageFeatures
      ? 'features'
      : canManagePopup
      ? 'popup'
      : 'branding'
  );

  useEffect(() => {
    if (allowedTabsList.length > 0 && !allowedTabsList.includes(activeTab)) {
      setActiveTab(allowedTabsList[0]);
    }
  }, [allowedTabsList, activeTab]);

  const [statusMessage, setStatusMessage] = useState<{ kind: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [savingConfig, setSavingConfig] = useState(false);
  const [refreshingUsers, setRefreshingUsers] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 15_000);
    return () => window.clearInterval(timer);
  }, []);

  // --- Tab 1: Users & Scoped Add Member ---
  const [userStatusFilter, setUserStatusFilter] = useState<'all' | UserApprovalStatus>('all');
  const [userSearch, setUserSearch] = useState('');
  const [busyUserUid, setBusyUserUid] = useState<string | null>(null);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [expandedUsersLogUid, setExpandedUsersLogUid] = useState<string | null>(null);
  const [expandedRoleEditorUid, setExpandedRoleEditorUid] = useState<string | null>(null);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteDisplayName, setInviteDisplayName] = useState('');
  const [inviteNote, setInviteNote] = useState('');
  const [addingInvite, setAddingInvite] = useState(false);

  // --- Tab Team: Promote & Manage Admin/Moderator Permissions (Owner-Only) ---
  const [teamTargetUid, setTeamTargetUid] = useState<string>('');
  const [teamTargetRole, setTeamTargetRole] = useState<'admin' | 'moderator'>('moderator');
  const [teamDraftPerms, setTeamDraftPerms] = useState<AdminPermissions>(() => ({
    ...DEFAULT_MODERATOR_PERMISSIONS,
  }));
  const [teamSearch, setTeamSearch] = useState('');

  // --- Tab 1B: Permitted User Live Presence & 24h Activity ---
  const [activityStatusFilter, setActivityStatusFilter] = useState<'all' | 'online' | 'offline'>(
    'all'
  );
  const [activityWindowMode, setActivityWindowMode] = useState<'24h' | 'today'>('24h');
  const [activitySearch, setActivitySearch] = useState('');
  const [activitySelectedUid, setActivitySelectedUid] = useState<string | null>(null);
  const [expandedLiveLogUid, setExpandedLiveLogUid] = useState<string | null>(null);

  const handleManualRefreshUsers = async () => {
    if (!onRefreshUsers) return;
    setRefreshingUsers(true);
    setStatusMessage(null);
    try {
      await onRefreshUsers();
    } catch (err: any) {
      setStatusMessage({ kind: 'err', text: err?.message || 'Refresh failed.' });
    } finally {
      setRefreshingUsers(false);
    }
  };

  // Strict defense-in-depth scope filter:
  // Main Owner sees all accounts; Delegated Admin/Moderator sees ONLY self + new members they personally added.
  const visibleUsers = useMemo(() => {
    if (isOwner) return users;
    return users.filter(
      (u) =>
        !isAdminEmail(u.email) &&
        (u.uid === adminUid || (u.role === 'user' && u.managedByUid === adminUid))
    );
  }, [users, isOwner, adminUid]);

  const visibleInvites = useMemo(() => {
    const filtered = isOwner
      ? memberInvites
      : memberInvites.filter(
          (inv) => inv.addedByUid === adminUid && !isAdminEmail(inv.emailLower)
        );
    return filtered.filter((inv) => inv.status !== 'claimed');
  }, [memberInvites, isOwner, adminUid]);

  const userCounts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    for (const u of visibleUsers) {
      if (u.approvalStatus === 'pending') pending++;
      else if (u.approvalStatus === 'approved') approved++;
      else rejected++;
    }
    return { pending, approved, rejected, total: visibleUsers.length };
  }, [visibleUsers]);

  const approvedUsers = useMemo(
    () =>
      visibleUsers.filter((u) =>
        isOwner ? u.approvalStatus === 'approved' || isAdminEmail(u.email) : !isAdminEmail(u.email) && u.approvalStatus === 'approved'
      ),
    [visibleUsers, isOwner]
  );

  const onlinePermittedCount = useMemo(
    () =>
      approvedUsers.filter((u) => isUserCurrentlyOnline(presenceByUid[u.uid], nowMs)).length,
    [approvedUsers, presenceByUid, nowMs]
  );

  const activityWindowBounds = useMemo(() => {
    if (activityWindowMode === 'today') {
      const start = new Date(nowMs);
      start.setHours(0, 0, 0, 0);
      return {
        startMs: start.getTime(),
        endMs: nowMs,
        label: 'আজকের দিন (Today)',
      };
    }
    return {
      startMs: nowMs - 24 * 3600 * 1000,
      endMs: nowMs,
      label: 'গত ২৪ ঘণ্টা (24 Hours)',
    };
  }, [activityWindowMode, nowMs]);

  const filteredActivityUsers = useMemo(() => {
    const q = activitySearch.trim().toLowerCase();
    return approvedUsers
      .map((u) => {
        const presence = presenceByUid[u.uid];
        const online = isUserCurrentlyOnline(presence, nowMs);
        const lastSeenMs = presence?.lastSeenMs || 0;
        const stats = computeActivityWindow(
          presence,
          activityWindowBounds.startMs,
          activityWindowBounds.endMs,
          nowMs
        );
        return { user: u, presence, online, lastSeenMs, stats };
      })
      .filter((entry) => {
        if (activitySelectedUid && entry.user.uid !== activitySelectedUid) {
          return false;
        }
        if (activityStatusFilter === 'online' && !entry.online) return false;
        if (activityStatusFilter === 'offline' && entry.online) return false;
        if (
          q &&
          !entry.user.email.toLowerCase().includes(q) &&
          !entry.user.displayName.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.online !== b.online) return a.online ? -1 : 1;
        return b.lastSeenMs - a.lastSeenMs;
      });
  }, [
    approvedUsers,
    presenceByUid,
    nowMs,
    activityWindowBounds.startMs,
    activityWindowBounds.endMs,
    activitySelectedUid,
    activityStatusFilter,
    activitySearch,
  ]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return visibleUsers.filter((u) => {
      const matchesStatus = userStatusFilter === 'all' || u.approvalStatus === userStatusFilter;
      const matchesQ =
        !q ||
        u.email.toLowerCase().includes(q) ||
        u.displayName.toLowerCase().includes(q);
      return matchesStatus && matchesQ;
    });
  }, [visibleUsers, userStatusFilter, userSearch]);

  const filteredInvites = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return visibleInvites;
    return visibleInvites.filter(
      (inv) =>
        inv.email.toLowerCase().includes(q) ||
        inv.displayName.toLowerCase().includes(q)
    );
  }, [visibleInvites, userSearch]);

  const promotableUsers = useMemo(
    () =>
      isOwner
        ? visibleUsers.filter((u) => !isAdminEmail(u.email) && u.uid !== adminUid)
        : [],
    [visibleUsers, adminUid, isOwner]
  );

  const staffMembers = useMemo(
    () =>
      isOwner
        ? visibleUsers.filter(
            (u) => !isAdminEmail(u.email) && (u.role === 'admin' || u.role === 'moderator')
          )
        : [],
    [visibleUsers, isOwner]
  );

  const filteredStaffMembers = useMemo(() => {
    const q = teamSearch.trim().toLowerCase();
    if (!q) return staffMembers;
    return staffMembers.filter(
      (u) =>
        u.email.toLowerCase().includes(q) ||
        u.displayName.toLowerCase().includes(q)
    );
  }, [staffMembers, teamSearch]);

  const handleSelectPromoteRole = (nextRole: 'admin' | 'moderator') => {
    setTeamTargetRole(nextRole);
    setTeamDraftPerms(
      nextRole === 'admin'
        ? { ...DEFAULT_ADMIN_PERMISSIONS }
        : { ...DEFAULT_MODERATOR_PERMISSIONS }
    );
  };

  const handlePromoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner || !teamTargetUid) return;
    const target = users.find((u) => u.uid === teamTargetUid);
    if (!target || isAdminEmail(target.email)) return;

    setBusyUserUid(target.uid);
    setStatusMessage(null);
    try {
      await updateStaffRoleAndPermissionsOwner(
        target.uid,
        teamTargetRole,
        teamDraftPerms,
        'approved',
        target.note
      );
      setStatusMessage({
        kind: 'ok',
        text: `${target.email}-কে ${teamTargetRole.toUpperCase()} হিসেবে সেট করা হয়েছে! চাইলে নিচ থেকে যেকোনো সময় পারমিশন অন/অফ করতে পারবেন।`,
      });
      setTeamTargetUid('');
    } catch (err: any) {
      setStatusMessage({ kind: 'err', text: err?.message || 'Role update failed.' });
    } finally {
      setBusyUserUid(null);
    }
  };

  const handleChangeMemberRole = async (
    u: UserAccessRecord,
    nextRole: UserRole,
    customPerms?: AdminPermissions
  ) => {
    if (!isOwner || isAdminEmail(u.email) || u.uid === adminUid) return;
    setBusyUserUid(u.uid);
    setStatusMessage(null);
    try {
      const existingPerms = normalizeAdminPermissions(u.adminPermissions, u.role, false);
      const nextPerms: AdminPermissions =
        customPerms ??
        (nextRole === 'user'
          ? { ...EMPTY_STAFF_PERMISSIONS }
          : u.role === 'user'
          ? nextRole === 'admin'
            ? { ...DEFAULT_ADMIN_PERMISSIONS }
            : { ...DEFAULT_MODERATOR_PERMISSIONS }
          : existingPerms);

      await updateStaffRoleAndPermissionsOwner(
        u.uid,
        nextRole,
        nextPerms,
        nextRole === 'user' ? u.approvalStatus : 'approved'
      );
      setStatusMessage({
        kind: 'ok',
        text:
          nextRole === 'user'
            ? `${u.email}-কে সাধারণ User হিসেবে পরিবর্তন করা হয়েছে।`
            : `${u.email} এখন ${nextRole.toUpperCase()} — পারমিশন সেভ হয়েছে।`,
      });
    } catch (err: any) {
      setStatusMessage({ kind: 'err', text: err?.message || 'Role change failed.' });
    } finally {
      setBusyUserUid(null);
    }
  };

  const handleToggleMemberPermission = async (
    u: UserAccessRecord,
    permKey: AdminPermissionKey
  ) => {
    if (!isOwner || isAdminEmail(u.email) || u.uid === adminUid) return;
    if (u.role === 'user') return;
    setBusyUserUid(u.uid);
    setStatusMessage(null);
    try {
      const currentPerms = normalizeAdminPermissions(u.adminPermissions, u.role, false);
      const nextPerms: AdminPermissions = {
        ...currentPerms,
        [permKey]: !currentPerms[permKey],
      };
      await updateStaffRoleAndPermissionsOwner(u.uid, u.role, nextPerms, 'approved');
      const meta = STAFF_PERMISSION_META.find((p) => p.key === permKey);
      setStatusMessage({
        kind: 'ok',
        text: `${u.email}: "${meta?.label || permKey}" এখন ${
          nextPerms[permKey] ? 'ON (চালু)' : 'OFF (বন্ধ)'
        } করা হয়েছে।`,
      });
    } catch (err: any) {
      setStatusMessage({ kind: 'err', text: err?.message || 'Permission toggle failed.' });
    } finally {
      setBusyUserUid(null);
    }
  };

  const handleApplyMemberPreset = async (
    u: UserAccessRecord,
    preset: AdminPermissions,
    label: string
  ) => {
    if (!isOwner || isAdminEmail(u.email) || u.uid === adminUid || u.role === 'user') return;
    setBusyUserUid(u.uid);
    setStatusMessage(null);
    try {
      await updateStaffRoleAndPermissionsOwner(u.uid, u.role, preset, 'approved');
      setStatusMessage({
        kind: 'ok',
        text: `${u.email}-এর জন্য "${label}" প্রিসেট সেভ হয়েছে।`,
      });
    } catch (err: any) {
      setStatusMessage({ kind: 'err', text: err?.message || 'Preset update failed.' });
    } finally {
      setBusyUserUid(null);
    }
  };

  const handleAddNewMemberInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canApproveUsers || !adminUid) return;
    setAddingInvite(true);
    setStatusMessage(null);
    try {
      const created = await createMemberInviteStaff({
        addedByUid: adminUid,
        addedByEmail: adminEmail,
        email: inviteEmail,
        displayName: inviteDisplayName,
        note: inviteNote,
      });
      setInviteEmail('');
      setInviteDisplayName('');
      setInviteNote('');
      setStatusMessage({
        kind: 'ok',
        text: `${created.email} আপনার তালিকায় যুক্ত হয়েছে! এই মেম্বার Google দিয়ে Sign In করলেই স্বয়ংক্রিয়ভাবে অ্যাক্সেস পাবে এবং শুধু আপনার প্যানেলে দৃশ্যমান হবে।`,
      });
    } catch (err: any) {
      setStatusMessage({
        kind: 'err',
        text: err?.message || 'মেম্বার যোগ করা যায়নি।',
      });
    } finally {
      setAddingInvite(false);
    }
  };

  const handleToggleInviteStatus = async (
    inv: MemberInviteRecord,
    nextStatus: 'active' | 'revoked'
  ) => {
    if (!isOwner && inv.addedByUid !== adminUid) return;
    if (nextStatus === 'active' && !canApproveUsers) return;
    if (nextStatus === 'revoked' && !canRejectBlockUsers) return;
    setBusyUserUid(inv.id);
    setStatusMessage(null);
    try {
      await updateMemberInviteStatusStaff(inv.id, nextStatus);
      setStatusMessage({
        kind: 'ok',
        text: `${inv.email} ইনভাইট এখন ${nextStatus === 'active' ? 'ACTIVE' : 'REVOKED'} করা হয়েছে।`,
      });
    } catch (err: any) {
      setStatusMessage({ kind: 'err', text: err?.message || 'Invite update failed.' });
    } finally {
      setBusyUserUid(null);
    }
  };

  const handleDeleteInvite = async (inv: MemberInviteRecord) => {
    if (!isOwner && inv.addedByUid !== adminUid) return;
    if (!canApproveUsers && !canRejectBlockUsers) return;
    setBusyUserUid(inv.id);
    setStatusMessage(null);
    try {
      await deleteMemberInviteStaff(inv.id);
      setStatusMessage({
        kind: 'ok',
        text: `${inv.email} ইনভাইটটি রিমুভ করা হয়েছে।`,
      });
    } catch (err: any) {
      setStatusMessage({ kind: 'err', text: err?.message || 'Delete invite failed.' });
    } finally {
      setBusyUserUid(null);
    }
  };

  const handleSetApproval = async (u: UserAccessRecord, nextStatus: UserApprovalStatus) => {
    if (isAdminEmail(u.email) && nextStatus !== 'approved') return;
    if (!isOwner && (u.uid === adminUid || u.role !== 'user' || u.managedByUid !== adminUid)) {
      return;
    }
    if (nextStatus === 'rejected' && !canRejectBlockUsers) return;
    if (nextStatus !== 'rejected' && !canApproveUsers) return;

    setBusyUserUid(u.uid);
    setStatusMessage(null);
    try {
      const noteText = noteDrafts[u.uid] !== undefined ? noteDrafts[u.uid] : u.note;
      await updateUserApprovalAdmin(u.uid, nextStatus, noteText);
      setStatusMessage({
        kind: 'ok',
        text: `${u.email} — স্ট্যাটাস "${nextStatus.toUpperCase()}" হিসেবে সেভ হয়েছে।`,
      });
    } catch (err: any) {
      setStatusMessage({ kind: 'err', text: err?.message || 'Update failed.' });
    } finally {
      setBusyUserUid(null);
    }
  };

  const handleDeleteUser = async (u: UserAccessRecord) => {
    if (u.uid === adminUid || isAdminEmail(u.email)) return;
    if (!isOwner && (u.role !== 'user' || u.managedByUid !== adminUid)) return;
    if (!canRejectBlockUsers) return;
    setBusyUserUid(u.uid);
    setStatusMessage(null);
    try {
      await deleteUserRecordAdmin(u.uid);
      setStatusMessage({
        kind: 'ok',
        text: `${u.email} রেকর্ডটি ডিলিট করা হয়েছে।`,
      });
    } catch (err: any) {
      setStatusMessage({ kind: 'err', text: err?.message || 'Delete failed.' });
    } finally {
      setBusyUserUid(null);
    }
  };

  // --- Helpers for saving /siteConfig/main ---
  const commitSiteConfig = async (next: LiveSiteConfig, okText: string) => {
    setSavingConfig(true);
    setStatusMessage(null);
    try {
      await saveLiveSiteConfigAdmin(next, adminEmail);
      setStatusMessage({ kind: 'ok', text: okText });
    } catch (err: any) {
      setStatusMessage({
        kind: 'err',
        text: err?.message || 'Failed to save live site configuration.',
      });
    } finally {
      setSavingConfig(false);
    }
  };

  // --- Tab 2: Live Features & Modules ---
  const [featureSearch, setFeatureSearch] = useState('');
  const [newFeatTitle, setNewFeatTitle] = useState('');
  const [newFeatSubtitle, setNewFeatSubtitle] = useState('');
  const [newFeatSection, setNewFeatSection] = useState<CustomFeatureSectionKey>('trending');
  const [newFeatAccent, setNewFeatAccent] = useState('#0F4C81');
  const [newFeatIcon, setNewFeatIcon] = useState('sparkles');
  const [newFeatActionType, setNewFeatActionType] = useState<'url' | 'module' | 'popup_info'>('url');
  const [newFeatUrl, setNewFeatUrl] = useState('');
  const [newFeatModuleId, setNewFeatModuleId] = useState<string>('passport');
  const [newFeatPopupBody, setNewFeatPopupBody] = useState('');

  const handleAddCustomFeature = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFeatTitle.trim()) return;

    const cleanUrl =
      newFeatActionType === 'url' &&
      newFeatUrl.trim() &&
      !/^https?:\/\//i.test(newFeatUrl.trim())
        ? `https://${newFeatUrl.trim()}`
        : newFeatUrl.trim();

    const entry: CustomStudioFeature = {
      id: `custom_feat_${Date.now()}`,
      section: newFeatSection,
      title: newFeatTitle.trim().slice(0, 120),
      subtitle: newFeatSubtitle.trim().slice(0, 220) || 'নতুন অ্যাডমিন ফিচার',
      accentHex: newFeatAccent,
      iconKey: newFeatIcon,
      actionType: newFeatActionType,
      targetUrl: cleanUrl,
      moduleId: newFeatActionType === 'module' ? newFeatModuleId : '',
      popupBody: newFeatActionType === 'popup_info' ? newFeatPopupBody.trim() : '',
      enabled: true,
    };

    const next: LiveSiteConfig = {
      ...liveConfig,
      customFeatures: [entry, ...(liveConfig.customFeatures || [])],
    };

    await commitSiteConfig(
      next,
      `"${entry.title}" লাইভ ওয়েবসাইটে সফলভাবে যোগ হয়েছে! এখন সবাই দেখতে পাবে।`
    );
    setNewFeatTitle('');
    setNewFeatSubtitle('');
    setNewFeatUrl('');
    setNewFeatPopupBody('');
  };

  const handleToggleCustomFeature = async (featId: string) => {
    const nextFeatures = (liveConfig.customFeatures || []).map((f) =>
      f.id === featId ? { ...f, enabled: !f.enabled } : f
    );
    await commitSiteConfig(
      { ...liveConfig, customFeatures: nextFeatures },
      'কাস্টম ফিচার ভিজিবিলিটি আপডেট হয়েছে।'
    );
  };

  const handleDeleteCustomFeature = async (featId: string) => {
    const nextFeatures = (liveConfig.customFeatures || []).filter((f) => f.id !== featId);
    await commitSiteConfig(
      { ...liveConfig, customFeatures: nextFeatures },
      'কাস্টম ফিচারটি রিমুভ করা হয়েছে।'
    );
  };

  const handleToggleBuiltInCard = async (cardId: string) => {
    const exists = liveConfig.disabledFeatureIds.includes(cardId);
    const nextDisabled = exists
      ? liveConfig.disabledFeatureIds.filter((id) => id !== cardId)
      : [...liveConfig.disabledFeatureIds, cardId];
    await commitSiteConfig(
      { ...liveConfig, disabledFeatureIds: nextDisabled },
      exists ? 'ফিচারটি ওয়েবসাইটে চালু করা হয়েছে।' : 'ফিচারটি সাধারণ ইউজারদের জন্য হাইড/রিমুভ করা হয়েছে।'
    );
  };

  const handleToggleSidebarModule = async (modId: string) => {
    const exists = liveConfig.disabledModuleIds.includes(modId);
    const nextDisabled = exists
      ? liveConfig.disabledModuleIds.filter((id) => id !== modId)
      : [...liveConfig.disabledModuleIds, modId];
    await commitSiteConfig(
      { ...liveConfig, disabledModuleIds: nextDisabled },
      exists ? 'সাইডবার অপশনটি চালু হয়েছে।' : 'সাইডবার অপশনটি রিমুভ/হাইড করা হয়েছে।'
    );
  };

  const handleRestoreAllBuiltIns = async () => {
    await commitSiteConfig(
      { ...liveConfig, disabledFeatureIds: [], disabledModuleIds: [] },
      'সব বিল্ট-ইন ফিচার ও মডিউল পুনরায় চালু করা হয়েছে।'
    );
  };

  const filteredBuiltInCards = useMemo(() => {
    const q = featureSearch.trim().toLowerCase();
    if (!q) return STUDIO_SERVICE_CARDS;
    return STUDIO_SERVICE_CARDS.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.subtitle.toLowerCase().includes(q) ||
        c.section.toLowerCase().includes(q)
    );
  }, [featureSearch]);

  // --- Tab 3: Live Update Popup Publisher ---
  const [popEnabled, setPopEnabled] = useState(liveConfig.announcement.enabled);
  const [popAlwaysShow, setPopAlwaysShow] = useState(liveConfig.announcement.alwaysShow);
  const [popBadge, setPopBadge] = useState(liveConfig.announcement.badge || 'STUDIO UPDATE');
  const [popTitle, setPopTitle] = useState(liveConfig.announcement.title);
  const [popMessage, setPopMessage] = useState(liveConfig.announcement.message);
  const [popCtaLabel, setPopCtaLabel] = useState(liveConfig.announcement.ctaLabel);
  const [popCtaUrl, setPopCtaUrl] = useState(liveConfig.announcement.ctaUrl);

  const buildDraftAnnouncement = (bumpVersion: boolean): LiveAnnouncementConfig => ({
    enabled: popEnabled,
    alwaysShow: popAlwaysShow,
    versionId: bumpVersion ? `upd_${Date.now()}` : liveConfig.announcement.versionId || `upd_${Date.now()}`,
    badge: popBadge.trim() || 'STUDIO UPDATE',
    title: popTitle.trim() || 'নতুন আপডেট নোটিশ',
    message: popMessage.trim(),
    ctaLabel: popCtaLabel.trim(),
    ctaUrl:
      popCtaUrl.trim() && !/^https?:\/\//i.test(popCtaUrl.trim())
        ? `https://${popCtaUrl.trim()}`
        : popCtaUrl.trim(),
    updatedAtIso: new Date().toISOString(),
  });

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    const draft = buildDraftAnnouncement(true);
    await commitSiteConfig(
      { ...liveConfig, announcement: draft },
      draft.enabled
        ? 'লাইভ আপডেট পপআপ পাবলিশ হয়েছে! নতুন কেউ ওয়েবসাইটে ঢুকলেই এটি দেখতে পাবে।'
        : 'আপডেট পপআপ বন্ধ করা হয়েছে।'
    );
  };

  // --- Tab 4: Global Branding ---
  const [globalShopName, setGlobalShopName] = useState(liveConfig.shopBranding.shopName);
  const [globalTagline, setGlobalTagline] = useState(liveConfig.shopBranding.tagline);
  const [globalNotice, setGlobalNotice] = useState(liveConfig.shopBranding.noticeText);

  useEffect(() => {
    setPopEnabled(liveConfig.announcement.enabled);
    setPopAlwaysShow(liveConfig.announcement.alwaysShow);
    setPopBadge(liveConfig.announcement.badge || 'STUDIO UPDATE');
    setPopTitle(liveConfig.announcement.title);
    setPopMessage(liveConfig.announcement.message);
    setPopCtaLabel(liveConfig.announcement.ctaLabel);
    setPopCtaUrl(liveConfig.announcement.ctaUrl);
    setGlobalShopName(liveConfig.shopBranding.shopName);
    setGlobalTagline(liveConfig.shopBranding.tagline);
    setGlobalNotice(liveConfig.shopBranding.noticeText);
  }, [liveConfig]);

  const handleSaveGlobalBranding = async (e: React.FormEvent) => {
    e.preventDefault();
    await commitSiteConfig(
      {
        ...liveConfig,
        shopBranding: {
          shopName: globalShopName.trim() || 'ABIR STUDIO AI',
          tagline: globalTagline.trim(),
          noticeText: globalNotice.trim(),
        },
      },
      'গ্লোবাল ব্র্যান্ডিং ও নোটিশ সবার জন্য লাইভ সেভ হয়েছে!'
    );
  };

  return (
    <div className="space-y-5">
      {/* Top Admin Header Banner */}
      <div className="rounded-2xl border border-[#0F4C81]/20 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0F4C81] text-[#F4B400]">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
                  {staffRole === 'moderator' ? 'Moderator Control Panel' : 'Admin Control Panel'}
                </h1>
                <span
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-[11px] font-bold ${
                    isOwner
                      ? 'bg-[#0F4C81] text-[#F4B400]'
                      : staffRole === 'admin'
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'
                  }`}
                >
                  {isOwner && <Crown className="h-3 w-3" />}
                  <span>
                    {isOwner ? 'MAIN OWNER' : staffRole.toUpperCase()}: {adminEmail}
                  </span>
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {isOwner
                  ? 'ইউজার অ্যাপ্রুভাল, নতুন Admin/Moderator নিয়োগ ও পারমিশন কন্ট্রোল, লাইভ ফিচার ও পপআপ আপডেট এখান থেকে সরাসরি নিয়ন্ত্রণ করুন।'
                  : 'এখানে আপনি শুধুমাত্র আপনার নিজের ও আপনার অ্যাড করা নতুন মেম্বারদের তথ্য এবং অনুমোদিত অপশনগুলো দেখতে পারবেন।'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 dark:border-amber-900/40 dark:bg-amber-950/30">
              <div className="font-mono text-base font-extrabold text-amber-700 dark:text-amber-300 tabular-nums">
                {isOwner ? userCounts.pending : visibleInvites.filter((i) => i.status === 'active').length}
              </div>
              <div className="text-[10px] font-semibold text-amber-800 dark:text-amber-200">
                {isOwner ? 'অপেক্ষমাণ (Pending)' : 'অপেক্ষমাণ ইনভাইট'}
              </div>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 dark:border-emerald-900/40 dark:bg-emerald-950/30">
              <div className="font-mono text-base font-extrabold text-emerald-700 dark:text-emerald-300 tabular-nums">
                {userCounts.approved}
              </div>
              <div className="text-[10px] font-semibold text-emerald-800 dark:text-emerald-200">
                অনুমোদিত (Approved)
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800">
              <div className="font-mono text-base font-extrabold text-[#0F4C81] dark:text-[#F4B400] tabular-nums">
                {isOwner ? staffMembers.length : visibleUsers.filter((u) => u.uid !== adminUid).length}
              </div>
              <div className="text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                {isOwner ? 'Admin / Mods' : 'আপনার অ্যাড মেম্বার'}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800">
              <div className="font-mono text-base font-extrabold text-slate-800 dark:text-slate-100">
                {liveConfig.announcement.enabled ? 'ON' : 'OFF'}
              </div>
              <div className="text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                Update Popup
              </div>
            </div>
          </div>
        </div>

        {/* Navigation Tabs (filtered live by Owner-granted permissions) */}
        <div className="mt-4 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3.5 dark:border-slate-800">
          {(
            [
              {
                id: 'users' as AdminPanelTab,
                label: isOwner
                  ? `ইউজার অ্যাপ্রুভাল (${userCounts.pending} Waiting)`
                  : `আমার ও নতুন মেম্বার (${visibleUsers.length})`,
                icon: Users,
                visible: canAccessUsersTab,
              },
              {
                id: 'team' as AdminPanelTab,
                label: `টীম ও পারমিশন (${staffMembers.length} Staff)`,
                icon: KeyRound,
                visible: isOwner,
              },
              {
                id: 'activity' as AdminPanelTab,
                label: `লাইভ অ্যাক্টিভিটি (${onlinePermittedCount} Active)`,
                icon: Activity,
                hasGreenDot: onlinePermittedCount > 0,
                visible: canViewLivePresence,
              },
              {
                id: 'features' as AdminPanelTab,
                label: 'ফিচার ও অপশন কন্ট্রোল',
                icon: SlidersHorizontal,
                visible: canManageFeatures,
              },
              {
                id: 'popup' as AdminPanelTab,
                label: 'লাইভ আপডেট পপআপ',
                icon: Megaphone,
                visible: canManagePopup,
              },
              {
                id: 'branding' as AdminPanelTab,
                label: 'গ্লোবাল ব্র্যান্ডিং ও নোটিশ',
                icon: Globe,
                visible: canManageBranding,
              },
            ] as ReadonlyArray<{
              id: AdminPanelTab;
              label: string;
              icon: React.ComponentType<{ className?: string }>;
              hasGreenDot?: boolean;
              visible: boolean;
            }>
          )
            .filter((t) => t.visible)
            .map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`studio-btn inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#0F4C81] text-white shadow-xs'
                      : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  <Icon className={`h-3.5 w-3.5 ${active ? 'text-[#F4B400]' : ''}`} />
                  <span>{t.label}</span>
                  {t.hasGreenDot && (
                    <span className="h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-emerald-200 dark:ring-emerald-900" />
                  )}
                </button>
              );
            })}
        </div>
      </div>

      {/* Feedback Status Banner */}
      {statusMessage && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            statusMessage.kind === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/40 dark:bg-emerald-950/30 dark:text-emerald-300'
              : 'border-red-200 bg-red-50 text-red-700 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-300'
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      {/* ==================== TAB 1: SCOPED USERS & ADD NEW MEMBER ==================== */}
      {canAccessUsersTab && activeTab === 'users' && (
        <div className="studio-panel-enter space-y-4">
          {/* Add New Member by Gmail (Owner & permitted Staff) */}
          {canApproveUsers && (
            <form
              onSubmit={handleAddNewMemberInvite}
              className="rounded-2xl border border-[#0F4C81]/20 bg-white p-4 sm:p-5 space-y-3 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <UserPlus className="h-4 w-4 text-[#0F4C81] dark:text-[#F4B400]" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    নতুন মেম্বার যোগ করুন (Add New Member by Gmail)
                  </h3>
                </div>
                {!isOwner && (
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    শুধুমাত্র আপনার নিজের ও আপনার যোগ করা নতুন মেম্বাররাই এখানে দেখা যাবে
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <input
                  required
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="নতুন মেম্বারের Gmail * (যেমন: member@gmail.com)"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
                />
                <input
                  type="text"
                  value={inviteDisplayName}
                  onChange={(e) => setInviteDisplayName(e.target.value)}
                  placeholder="মেম্বারের নাম (ঐচ্ছিক)"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={inviteNote}
                    onChange={(e) => setInviteNote(e.target.value)}
                    placeholder="নোট (ঐচ্ছিক)"
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                  <button
                    type="submit"
                    disabled={addingInvite || !inviteEmail.trim()}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#0F4C81] px-4 py-2 text-xs font-bold text-white hover:bg-[#0c3d68] disabled:opacity-50 cursor-pointer"
                  >
                    {addingInvite ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#F4B400]" />
                    ) : (
                      <UserPlus className="h-3.5 w-3.5 text-[#F4B400]" />
                    )}
                    <span>Add</span>
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Added Gmail Invites Awaiting Sign-In */}
          {filteredInvites.length > 0 && (
            <div className="rounded-2xl border border-amber-200/80 bg-amber-50/40 p-4 space-y-2.5 dark:border-amber-900/40 dark:bg-amber-950/15">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-900 dark:text-amber-200">
                  <Mail className="h-3.5 w-3.5" />
                  <span>যোগ করা মেম্বার ইনভাইট ({filteredInvites.length} জন — Sign In অপেক্ষায়)</span>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {filteredInvites.map((inv) => {
                  const busy = busyUserUid === inv.id;
                  return (
                    <div
                      key={inv.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-white p-3 dark:border-amber-900/40 dark:bg-slate-900"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate font-mono text-xs font-bold text-slate-900 dark:text-white">
                            {inv.email}
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                              inv.status === 'active'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                            }`}
                          >
                            {inv.status === 'active' ? 'READY' : 'REVOKED'}
                          </span>
                        </div>
                        {(inv.displayName || inv.note) && (
                          <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                            {[inv.displayName, inv.note].filter(Boolean).join(' · ')}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {inv.status === 'active' && canRejectBlockUsers && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleToggleInviteStatus(inv, 'revoked')}
                            className="rounded-lg border border-red-200 bg-red-50 px-2 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                          >
                            Revoke
                          </button>
                        )}
                        {inv.status === 'revoked' && canApproveUsers && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleToggleInviteStatus(inv, 'active')}
                            className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                          >
                            Activate
                          </button>
                        )}
                        {(canApproveUsers || canRejectBlockUsers) && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleDeleteInvite(inv)}
                            title="Delete invite"
                            className="rounded-lg border border-slate-200 bg-white p-1 text-slate-400 hover:text-red-600 dark:border-slate-700 dark:bg-slate-800 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: `সবাই (${userCounts.total})` },
                  { id: 'pending', label: `অপেক্ষমাণ (${userCounts.pending})` },
                  { id: 'approved', label: `অনুমোদিত (${userCounts.approved})` },
                  { id: 'rejected', label: `বাতিল (${userCounts.rejected})` },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setUserStatusFilter(f.id)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                    userStatusFilter === f.id
                      ? 'border-[#0F4C81] bg-[#0F4C81] text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search name or Gmail..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              {onRefreshUsers && (
                <button
                  type="button"
                  disabled={refreshingUsers}
                  onClick={() => void handleManualRefreshUsers()}
                  title="Refresh members list"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer shrink-0"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${refreshingUsers ? 'animate-spin' : ''}`} />
                  <span className="hidden sm:inline">Refresh</span>
                </button>
              )}
            </div>
          </div>

          {usersError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-300">
              {usersError}
            </div>
          )}

          {filteredUsers.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-xs text-slate-500 dark:border-slate-700">
              {isOwner
                ? 'কোনো ইউজার পাওয়া যায়নি। নতুন কেউ Google দিয়ে Sign In করলে অথবা আপনি Add করলে এখানে যুক্ত হবে।'
                : 'আপনার অধীনে এখনো কোনো নতুন মেম্বার যুক্ত নেই। উপরের "নতুন মেম্বার যোগ করুন" ফর্ম দিয়ে নতুন Gmail যোগ করুন।'}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredUsers.map((u) => {
                const isRootOwner = isAdminEmail(u.email);
                const isSelf = u.uid === adminUid;
                const isStaffMember = !isRootOwner && (u.role === 'admin' || u.role === 'moderator');
                const canModifyTargetStatus = isOwner
                  ? !isRootOwner
                  : !isRootOwner && !isSelf && u.role === 'user' && u.managedByUid === adminUid;
                const isBusy = busyUserUid === u.uid;
                const noteVal = noteDrafts[u.uid] !== undefined ? noteDrafts[u.uid] : u.note;
                const presence = presenceByUid[u.uid];
                const isOnline = isUserCurrentlyOnline(presence, nowMs);
                const isPermitted = u.approvalStatus === 'approved' || isRootOwner;
                const isLogExpanded = expandedUsersLogUid === u.uid;
                const isRoleExpanded = expandedRoleEditorUid === u.uid;
                const memberPerms = normalizeAdminPermissions(u.adminPermissions, u.role, isRootOwner);
                return (
                  <div
                    key={u.uid}
                    className={`rounded-xl border p-4 transition-colors ${
                      isLogExpanded || isRoleExpanded
                        ? 'border-[#0F4C81]/40 bg-sky-50/35 dark:border-[#F4B400]/40 dark:bg-slate-800/70'
                        : 'border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-800/50'
                    }`}
                  >
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="relative shrink-0">
                        {u.photoURL ? (
                          <img
                            src={u.photoURL}
                            alt={u.displayName}
                            className="h-10 w-10 rounded-full border border-slate-200 object-cover dark:border-slate-700"
                          />
                        ) : (
                          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0F4C81] text-xs font-bold text-white">
                            {(u.displayName || u.email || 'U').charAt(0).toUpperCase()}
                          </div>
                        )}
                        {isPermitted && canViewLivePresence && (
                          <span
                            title={
                              isOnline
                                ? 'Active Now (Online)'
                                : `Offline · ${formatRelativeLastActive(presence?.lastSeenMs || 0, nowMs)}`
                            }
                            className={`absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full ring-2 ring-white dark:ring-slate-900 ${
                              isOnline
                                ? 'bg-emerald-500'
                                : 'bg-white border-2 border-slate-400 dark:border-slate-400'
                            }`}
                          />
                        )}
                      </div>

                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-sm font-bold text-slate-900 dark:text-white">
                            {u.displayName}
                          </span>
                          {isRootOwner && (
                            <span className="inline-flex items-center gap-1 rounded bg-[#0F4C81] px-2 py-0.5 text-[10px] font-bold text-[#F4B400]">
                              <Crown className="h-3 w-3" />
                              MAIN OWNER (PROTECTED)
                            </span>
                          )}
                          {!isRootOwner && u.role === 'admin' && (
                            <span className="rounded bg-indigo-600 px-2 py-0.5 text-[10px] font-bold text-white">
                              ADMIN
                            </span>
                          )}
                          {!isRootOwner && u.role === 'moderator' && (
                            <span className="rounded bg-violet-100 px-2 py-0.5 text-[10px] font-bold text-violet-800 dark:bg-violet-950/60 dark:text-violet-200">
                              MODERATOR
                            </span>
                          )}
                          {isSelf && !isRootOwner && (
                            <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                              YOU
                            </span>
                          )}
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                              u.approvalStatus === 'approved'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : u.approvalStatus === 'rejected'
                                ? 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                                : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                            }`}
                          >
                            {u.approvalStatus}
                          </span>

                          {isPermitted && canViewLivePresence && (
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                                isOnline
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300'
                                  : 'border-slate-300 bg-white text-slate-700 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-300'
                              }`}
                            >
                              <span
                                className={`h-2 w-2 rounded-full ${
                                  isOnline
                                    ? 'bg-emerald-500'
                                    : 'bg-white border border-slate-400'
                                }`}
                              />
                              <span>
                                {isOnline
                                  ? 'Active Now'
                                  : `Last Active: ${formatRelativeLastActive(
                                      presence?.lastSeenMs || 0,
                                      nowMs
                                    )}`}
                              </span>
                            </span>
                          )}
                        </div>

                        <div className="truncate font-mono text-xs text-slate-600 dark:text-slate-300">
                          {u.email}
                        </div>
                        <div className="text-[11px] text-slate-400 dark:text-slate-500">
                          Requested:{' '}
                          {(() => {
                            try {
                              return new Date(u.createdAt).toLocaleString('en-GB', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              });
                            } catch {
                              return u.createdAt;
                            }
                          })()}
                        </div>

                        {canModifyTargetStatus && (canApproveUsers || canRejectBlockUsers) && (
                          <input
                            type="text"
                            value={noteVal}
                            onChange={(e) =>
                              setNoteDrafts((prev) => ({ ...prev, [u.uid]: e.target.value }))
                            }
                            placeholder="Optional admin note for this user..."
                            className="mt-1 w-full sm:w-72 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] dark:border-slate-700 dark:bg-slate-900"
                          />
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {isOwner && !isRootOwner && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedRoleEditorUid((prev) => (prev === u.uid ? null : u.uid))
                          }
                          title="Admin বা Moderator বানান এবং কী কী করতে পারবে অন/অফ করুন"
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                            isRoleExpanded
                              ? 'border-[#0F4C81] bg-[#0F4C81] text-white shadow-xs'
                              : isStaffMember
                              ? 'border-violet-300 bg-violet-50 text-violet-800 hover:bg-violet-100 dark:border-violet-800/60 dark:bg-violet-950/40 dark:text-violet-200'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                          }`}
                        >
                          <UserCog className="h-3.5 w-3.5" />
                          <span>{isStaffMember ? 'Role & Permissions' : 'Make Admin / Mod'}</span>
                        </button>
                      )}

                      {canViewActivityLogs && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedUsersLogUid((prev) => (prev === u.uid ? null : u.uid))
                          }
                          title="এই অ্যাকাউন্টের কাজের লগ ও আপলোড করা ফাইল দেখুন, প্রিন্ট ও ডাউনলোড করুন"
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                            isLogExpanded
                              ? 'border-[#0F4C81] bg-[#0F4C81] text-white shadow-xs'
                              : 'border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100 dark:border-indigo-800/60 dark:bg-indigo-950/40 dark:text-indigo-200'
                          }`}
                        >
                          <ClipboardList className="h-3.5 w-3.5" />
                          <span>Activity & Files</span>
                          {isLogExpanded ? (
                            <ChevronUp className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" />
                          )}
                        </button>
                      )}

                      {isPermitted && canViewLivePresence && (
                        <button
                          type="button"
                          onClick={() => {
                            setActivitySelectedUid(u.uid);
                            setActivityStatusFilter('all');
                            setExpandedLiveLogUid(u.uid);
                            setActiveTab('activity');
                          }}
                          title="আজ / ২৪ ঘণ্টার Active সময় ও বিস্তারিত দেখুন"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#0F4C81]/30 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-[#0F4C81] hover:bg-sky-100 dark:border-slate-600 dark:bg-slate-800 dark:text-[#F4B400] cursor-pointer"
                        >
                          <Activity className="h-3.5 w-3.5" />
                          <span>24h Activity</span>
                        </button>
                      )}

                      {canModifyTargetStatus && (
                        <>
                          {canApproveUsers && u.approvalStatus !== 'approved' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleSetApproval(u, 'approved')}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                            >
                              <UserCheck className="h-3.5 w-3.5" />
                              <span>Approve</span>
                            </button>
                          )}
                          {canApproveUsers && u.approvalStatus !== 'pending' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleSetApproval(u, 'pending')}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-300 cursor-pointer"
                            >
                              <Clock className="h-3.5 w-3.5" />
                              <span>Waitlist</span>
                            </button>
                          )}
                          {canRejectBlockUsers && u.approvalStatus !== 'rejected' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleSetApproval(u, 'rejected')}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300 cursor-pointer"
                            >
                              <UserX className="h-3.5 w-3.5" />
                              <span>Reject / Block</span>
                            </button>
                          )}
                          {canRejectBlockUsers && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleDeleteUser(u)}
                              title="Remove user record"
                              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-400 hover:text-red-600 dark:border-slate-700 dark:bg-slate-900 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </>
                      )}
                    </div>
                    </div>

                    {isOwner && !isRootOwner && isRoleExpanded && (
                      <div className="mt-3 rounded-xl border border-[#0F4C81]/25 bg-white p-4 space-y-3 dark:border-slate-700 dark:bg-slate-900">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5 dark:border-slate-800">
                          <div>
                            <div className="text-xs font-bold text-slate-900 dark:text-white">
                              রোল ও পারমিশন সেটিংস — {u.email}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              যেকোনো সময় রোল বদলাতে পারবেন অথবা নিচের প্রতিটি অপশন আলাদাভাবে অন/অফ করতে পারবেন।
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {(
                              [
                                { id: 'user', label: 'Normal User' },
                                { id: 'moderator', label: 'Moderator' },
                                { id: 'admin', label: 'Admin' },
                              ] as const
                            ).map((r) => (
                              <button
                                key={r.id}
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleChangeMemberRole(u, r.id)}
                                className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                                  u.role === r.id
                                    ? 'border-[#0F4C81] bg-[#0F4C81] text-white'
                                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                                }`}
                              >
                                {r.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {u.role === 'user' ? (
                          <div className="rounded-lg border border-dashed border-slate-200 px-3 py-2.5 text-[11px] text-slate-500 dark:border-slate-700 dark:text-slate-400">
                            এই মেম্বার এখন সাধারণ User। উপরে <strong>Moderator</strong> বা{' '}
                            <strong>Admin</strong> সিলেক্ট করলে তাৎক্ষণিক সবগুলো অন/অফ অ্যাক্সেস সুইচ চালু হয়ে যাবে।
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                            {STAFF_PERMISSION_META.map((perm) => {
                              const enabled = memberPerms[perm.key];
                              return (
                                <button
                                  key={perm.key}
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleToggleMemberPermission(u, perm.key)}
                                  className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-[11px] transition-colors cursor-pointer ${
                                    enabled
                                      ? 'border-emerald-300 bg-emerald-50/70 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/35 dark:text-emerald-200'
                                      : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-400'
                                  }`}
                                >
                                  <div className="min-w-0">
                                    <div className="truncate font-bold">{perm.label}</div>
                                    <div className="truncate text-[10px] opacity-80">{perm.bnDesc}</div>
                                  </div>
                                  <span
                                    className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-extrabold ${
                                      enabled
                                        ? 'bg-emerald-600 text-white'
                                        : 'bg-slate-300 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
                                    }`}
                                  >
                                    {enabled ? 'ON' : 'OFF'}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}

                    {canViewActivityLogs && isLogExpanded && (
                      <AccountActivityInspector
                        targetUser={u}
                        canClearLogs={canClearActivityLogs}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
        </div>
      )}

      {/* ==================== TAB TEAM: DELEGATED ADMIN & MODERATOR ACCESS (OWNER ONLY) ==================== */}
      {isOwner && activeTab === 'team' && (
        <div className="studio-panel-enter space-y-5">
          {/* Security Protection Notice */}
          <div className="rounded-2xl border border-[#0F4C81]/25 bg-gradient-to-r from-sky-50 to-indigo-50/70 p-4 dark:border-[#F4B400]/30 dark:from-slate-900 dark:to-slate-800/80">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0F4C81] text-[#F4B400]">
                <Lock className="h-4 w-4" />
              </div>
              <div className="space-y-1 text-xs">
                <div className="font-bold text-slate-900 dark:text-white">
                  Main Owner সুরক্ষা সক্রিয় — কেউ আপনাকে Remove বা Block করতে পারবে না
                </div>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                  আপনি (<span className="font-mono font-bold">{adminEmail}</span>) চূড়ান্ত Main Owner। কোনো Admin বা Moderator আপনাকে বা অন্য কোনো Admin/Moderator-কে রিমুভ, ডিমোট বা নিজেদের পারমিশন পরিবর্তন করতে পারবে না। আপনি যেকোনো সময় প্রতিটি সদস্যের ৮টি অ্যাক্সেস আলাদাভাবে ON/OFF করতে পারবেন।
                </p>
              </div>
            </div>
          </div>

          {/* Promote Any Member Form */}
          <form
            onSubmit={handlePromoteSubmit}
            className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <UserCog className="h-4 w-4 text-[#0F4C81] dark:text-[#F4B400]" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  নতুন মেম্বারকে Admin বা Moderator অ্যাক্সেস দিন
                </h3>
              </div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                দেওয়ার সময় অথবা পরে যেকোনো সময় অপশন পরিবর্তন করতে পারবেন
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  মেম্বার অ্যাকাউন্ট সিলেক্ট করুন (Gmail) *
                </label>
                <select
                  required
                  value={teamTargetUid}
                  onChange={(e) => setTeamTargetUid(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="">-- একটি মেম্বার অ্যাকাউন্ট বেছে নিন --</option>
                  {promotableUsers.map((u) => (
                    <option key={u.uid} value={u.uid}>
                      {u.displayName} ({u.email}) — [{u.role.toUpperCase()} / {u.approvalStatus}]
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  রোল সিলেক্ট করুন (Role)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleSelectPromoteRole('moderator')}
                    className={`rounded-lg border px-3 py-2 text-xs font-bold cursor-pointer ${
                      teamTargetRole === 'moderator'
                        ? 'border-[#0F4C81] bg-[#0F4C81] text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    Moderator
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectPromoteRole('admin')}
                    className={`rounded-lg border px-3 py-2 text-xs font-bold cursor-pointer ${
                      teamTargetRole === 'admin'
                        ? 'border-[#0F4C81] bg-[#0F4C81] text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    Admin
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                এই সদস্য কী কী করতে পারবে তা নির্বাচন করুন (On / Off):
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {STAFF_PERMISSION_META.map((perm) => {
                  const enabled = teamDraftPerms[perm.key];
                  return (
                    <button
                      key={perm.key}
                      type="button"
                      onClick={() =>
                        setTeamDraftPerms((prev) => ({
                          ...prev,
                          [perm.key]: !prev[perm.key],
                        }))
                      }
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                        enabled
                          ? 'border-emerald-300 bg-emerald-50/75 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/35 dark:text-emerald-200'
                          : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-400'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate font-bold">{perm.label}</div>
                        <div className="truncate text-[10px] opacity-80">{perm.bnDesc}</div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-extrabold ${
                          enabled
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-300 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {enabled ? 'ON' : 'OFF'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={!teamTargetUid || Boolean(busyUserUid)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F4C81] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#0c3d68] disabled:opacity-50 cursor-pointer"
              >
                <ShieldCheck className="h-4 w-4 text-[#F4B400]" />
                <span>
                  {teamTargetRole === 'admin' ? 'Admin' : 'Moderator'} অ্যাক্সেস সেভ করুন
                </span>
              </button>
            </div>
          </form>

          {/* Existing Admin & Moderator Live Permission Controls */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  বর্তমান Admin ও Moderator তালিকা ({staffMembers.length} জন)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  যেকোনো সময় সুইচে ক্লিক করেই সাথে সাথে অ্যাক্সেস অন/অফ বা রোল পরিবর্তন করতে পারবেন।
                </p>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={teamSearch}
                  onChange={(e) => setTeamSearch(e.target.value)}
                  placeholder="Search Admin or Moderator..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>

            {/* Protected Main Owner Card */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#0F4C81]/30 bg-sky-50/50 p-3.5 dark:border-[#F4B400]/30 dark:bg-slate-800/70">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0F4C81] text-[#F4B400]">
                  <Crown className="h-4 w-4" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      {adminEmail}
                    </span>
                    <span className="rounded bg-[#0F4C81] px-2 py-0.5 text-[10px] font-bold text-[#F4B400]">
                      MAIN OWNER · PROTECTED
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-300">
                    পূর্ণ ক্ষমতা (৮/৮ পারমিশন স্থায়ীভাবে সক্রিয় · কেউ রিমুভ করতে পারবে না)
                  </div>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                <Lock className="h-3 w-3" />
                Permanent Owner
              </span>
            </div>

            {filteredStaffMembers.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-500 dark:border-slate-700">
                এখনো কোনো সদস্যকে Admin বা Moderator করা হয়নি। উপরের ফর্ম থেকে যেকোনো অনুমোদিত বা সাইন-ইন করা মেম্বারকে যুক্ত করুন।
              </div>
            ) : (
              <div className="space-y-3.5">
                {filteredStaffMembers.map((u) => {
                  const isBusy = busyUserUid === u.uid;
                  const perms = normalizeAdminPermissions(u.adminPermissions, u.role, false);
                  const activeCount = STAFF_PERMISSION_META.filter((p) => perms[p.key]).length;
                  const presence = presenceByUid[u.uid];
                  const isOnline = isUserCurrentlyOnline(presence, nowMs);

                  return (
                    <div
                      key={u.uid}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3 dark:border-slate-800 dark:bg-slate-800/50"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="relative shrink-0">
                            {u.photoURL ? (
                              <img
                                src={u.photoURL}
                                alt={u.displayName}
                                className="h-10 w-10 rounded-full border border-slate-200 object-cover dark:border-slate-700"
                              />
                            ) : (
                              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0F4C81] text-xs font-bold text-white">
                                {(u.displayName || u.email || 'S').charAt(0).toUpperCase()}
                              </div>
                            )}
                            <span
                              className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full ring-2 ring-white dark:ring-slate-900 ${
                                isOnline ? 'bg-emerald-500' : 'bg-white border-2 border-slate-400'
                              }`}
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="truncate text-sm font-bold text-slate-900 dark:text-white">
                                {u.displayName}
                              </span>
                              <span
                                className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                                  u.role === 'admin'
                                    ? 'bg-indigo-600 text-white'
                                    : 'bg-violet-100 text-violet-800 dark:bg-violet-950/60 dark:text-violet-200'
                                }`}
                              >
                                {u.role}
                              </span>
                              <span className="rounded bg-slate-200 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                                {activeCount} / {STAFF_PERMISSION_META.length} ON
                              </span>
                            </div>
                            <div className="truncate font-mono text-xs text-slate-600 dark:text-slate-300">
                              {u.email}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleChangeMemberRole(
                                u,
                                u.role === 'admin' ? 'moderator' : 'admin'
                              )
                            }
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
                          >
                            {u.role === 'admin' ? 'Switch to Moderator' : 'Promote to Admin'}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleApplyMemberPreset(
                                u,
                                DEFAULT_ADMIN_PERMISSIONS,
                                'All ON'
                              )
                            }
                            className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 cursor-pointer"
                          >
                            All ON
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleApplyMemberPreset(
                                u,
                                READ_ONLY_STAFF_PERMISSIONS,
                                'View Only'
                              )
                            }
                            className="rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-[11px] font-semibold text-sky-800 hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-300 cursor-pointer"
                          >
                            View Only
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleChangeMemberRole(u, 'user')}
                            className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300 cursor-pointer"
                          >
                            Remove Staff Role
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                        {STAFF_PERMISSION_META.map((perm) => {
                          const enabled = perms[perm.key];
                          return (
                            <button
                              key={perm.key}
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleToggleMemberPermission(u, perm.key)}
                              className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-[11px] transition-colors cursor-pointer ${
                                enabled
                                  ? 'border-emerald-300 bg-white text-emerald-900 shadow-2xs dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200'
                                  : 'border-slate-200 bg-white/60 text-slate-500 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-400'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="truncate font-bold">{perm.label}</div>
                                <div className="truncate text-[10px] opacity-80">{perm.bnDesc}</div>
                              </div>
                              <span
                                className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-extrabold ${
                                  enabled
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                                }`}
                              >
                                {enabled ? 'ON' : 'OFF'}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== TAB 1B: LIVE PRESENCE & 24-HOUR USER ACTIVITY ==================== */}
      {canViewLivePresence && activeTab === 'activity' && (
        <div className="studio-panel-enter space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          {/* Header & Live Summary */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
            <div>
              <h2 className="flex items-center gap-2 text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                <Activity className="h-4 w-4 text-[#0F4C81] dark:text-[#F4B400]" />
                <span>অনুমোদিত ইউজার লাইভ অ্যাক্টিভিটি ও ২৪ ঘণ্টা লগ</span>
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                কে এখন Active আছে (<span className="font-semibold text-emerald-600">সবুজ ডট</span>), কতক্ষণ আগে Active ছিল (<span className="font-semibold text-slate-700 dark:text-slate-300">সাদা ডট</span>), এবং ২৪ ঘণ্টায় মোট কতক্ষণ ও কখন থেকে কখন Active ছিল দেখুন।
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 font-bold text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                <span>{onlinePermittedCount} জন Active Now</span>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                <span className="h-2.5 w-2.5 rounded-full bg-white border-2 border-slate-400" />
                <span>{Math.max(0, approvedUsers.length - onlinePermittedCount)} জন Offline</span>
              </span>
            </div>
          </div>

          {/* Filter & Window Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: `সবাই (${approvedUsers.length})` },
                  { id: 'online', label: `Active Now (${onlinePermittedCount})` },
                  {
                    id: 'offline',
                    label: `Offline (${Math.max(0, approvedUsers.length - onlinePermittedCount)})`,
                  },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setActivityStatusFilter(f.id)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                    activityStatusFilter === f.id
                      ? 'border-[#0F4C81] bg-[#0F4C81] text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {f.label}
                </button>
              ))}

              <div className="ml-1 inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setActivityWindowMode('24h')}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                    activityWindowMode === '24h'
                      ? 'bg-[#0F4C81] text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  গত ২৪ ঘণ্টা (24h)
                </button>
                <button
                  type="button"
                  onClick={() => setActivityWindowMode('today')}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                    activityWindowMode === 'today'
                      ? 'bg-[#0F4C81] text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  আজ সারাদিন (Today)
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              {activitySelectedUid && (
                <button
                  type="button"
                  onClick={() => setActivitySelectedUid(null)}
                  className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-700/60 dark:bg-amber-950/30 dark:text-amber-200 cursor-pointer"
                >
                  সব ইউজার দেখুন
                </button>
              )}
              <div className="relative flex-1 sm:w-56">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={activitySearch}
                  onChange={(e) => setActivitySearch(e.target.value)}
                  placeholder="Search approved user..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              {onRefreshUsers && (
                <button
                  type="button"
                  disabled={refreshingUsers}
                  onClick={() => void handleManualRefreshUsers()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${refreshingUsers ? 'animate-spin' : ''}`} />
                  <span className="hidden sm:inline">Refresh</span>
                </button>
              )}
            </div>
          </div>

          {presenceError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-300">
              {presenceError}
            </div>
          )}

          {filteredActivityUsers.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-xs text-slate-500 dark:border-slate-700">
              এই ফিল্টারে কোনো অনুমোদিত ইউজার পাওয়া যায়নি।
            </div>
          ) : (
            <div className="space-y-3.5">
              {filteredActivityUsers.map(({ user: u, presence, online, lastSeenMs, stats }) => {
                const windowSpan = Math.max(
                  1,
                  activityWindowBounds.endMs - activityWindowBounds.startMs
                );
                const isRootOwner = isAdminEmail(u.email);
                const isSelf = u.uid === adminUid;
                return (
                  <div
                    key={u.uid}
                    className={`rounded-xl border p-4 space-y-3 transition-colors ${
                      online
                        ? 'border-emerald-200 bg-emerald-50/35 dark:border-emerald-900/50 dark:bg-emerald-950/15'
                        : 'border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-800/40'
                    }`}
                  >
                    {/* User Identity + Live Green/White Dot Status */}
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="relative shrink-0">
                          {u.photoURL ? (
                            <img
                              src={u.photoURL}
                              alt={u.displayName}
                              className="h-11 w-11 rounded-full border border-slate-200 object-cover dark:border-slate-700"
                            />
                          ) : (
                            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#0F4C81] text-sm font-bold text-white">
                              {(u.displayName || u.email || 'U').charAt(0).toUpperCase()}
                            </div>
                          )}
                          <span
                            className={`absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full ring-2 ring-white dark:ring-slate-900 ${
                              online
                                ? 'bg-emerald-500'
                                : 'bg-white border-2 border-slate-400'
                            }`}
                          />
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate text-sm font-bold text-slate-900 dark:text-white">
                              {u.displayName}
                            </span>
                            {isRootOwner ? (
                              <span className="rounded bg-[#0F4C81] px-2 py-0.5 text-[10px] font-bold text-[#F4B400]">
                                MAIN OWNER
                              </span>
                            ) : u.role === 'admin' ? (
                              <span className="rounded bg-indigo-600 px-2 py-0.5 text-[10px] font-bold text-white">
                                ADMIN
                              </span>
                            ) : u.role === 'moderator' ? (
                              <span className="rounded bg-violet-100 px-2 py-0.5 text-[10px] font-bold text-violet-800 dark:bg-violet-950/60 dark:text-violet-200">
                                MODERATOR
                              </span>
                            ) : (
                              <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                                APPROVED
                              </span>
                            )}
                            {isSelf && !isRootOwner && (
                              <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                                YOU
                              </span>
                            )}
                          </div>
                          <div className="truncate font-mono text-xs text-slate-600 dark:text-slate-300">
                            {u.email}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col items-start sm:items-end gap-1">
                        <div
                          className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1 text-xs font-bold ${
                            online
                              ? 'border-emerald-300 bg-emerald-100/80 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
                              : 'border-slate-300 bg-white text-slate-700 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200'
                          }`}
                        >
                          <span
                            className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                              online
                                ? 'bg-emerald-500 shadow-[0_0_0_3px_rgba(16,185,129,0.25)]'
                                : 'bg-white border-2 border-slate-400'
                            }`}
                          />
                          <span>
                            {online
                              ? 'এখন Active আছে (Online)'
                              : `Offline · ${formatRelativeLastActive(lastSeenMs, nowMs)}`}
                          </span>
                        </div>

                        {lastSeenMs > 0 && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {online && presence?.currentSessionStartMs
                              ? `বর্তমান সেশন শুরু: ${formatClockTime(
                                  presence.currentSessionStartMs
                                )}`
                              : `সর্বশেষ Active ছিল: ${new Date(lastSeenMs).toLocaleString(
                                  'en-GB',
                                  {
                                    day: 'numeric',
                                    month: 'short',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                    hour12: true,
                                  }
                                )}`}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* 24-Hour Summary & Visual Timeline Bar */}
                    <div className="rounded-lg border border-slate-200/80 bg-white p-3 space-y-2.5 dark:border-slate-700/80 dark:bg-slate-900/80">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="font-semibold text-slate-700 dark:text-slate-200">
                          {activityWindowBounds.label} মোট Active সময়:{' '}
                          <span className="font-mono font-extrabold text-[#0F4C81] dark:text-[#F4B400]">
                            {formatDurationBn(stats.totalActiveMs, stats.intervals.length > 0)}
                          </span>
                        </div>
                        <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          মোট সেশন: <span className="font-bold">{stats.intervals.length}</span> বার
                        </div>
                      </div>

                      {/* 24h Activity Timeline Strip */}
                      <div>
                        <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                          {stats.intervals.map((seg, idx) => {
                            const leftPct = Math.max(
                              0,
                              Math.min(
                                100,
                                ((seg.startMs - activityWindowBounds.startMs) / windowSpan) * 100
                              )
                            );
                            const rawWidthPct =
                              ((seg.endMs - seg.startMs) / windowSpan) * 100;
                            const widthPct = Math.max(0.8, Math.min(100 - leftPct, rawWidthPct));
                            return (
                              <div
                                key={`${seg.startMs}_${idx}`}
                                style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                                title={`${formatClockTime(seg.startMs)} → ${
                                  seg.isLive ? 'এখন চলছে' : formatClockTime(seg.endMs)
                                } (${formatDurationBn(seg.durationMs, true)})`}
                                className={`absolute top-0 bottom-0 rounded-full ${
                                  seg.isLive ? 'bg-emerald-500' : 'bg-[#0F4C81] dark:bg-[#F4B400]'
                                }`}
                              />
                            );
                          })}
                        </div>
                        <div className="mt-1 flex justify-between font-mono text-[10px] text-slate-400">
                          <span>{formatClockTime(activityWindowBounds.startMs)}</span>
                          <span>{formatClockTime(activityWindowBounds.startMs + windowSpan / 2)}</span>
                          <span>এখন ({formatClockTime(activityWindowBounds.endMs)})</span>
                        </div>
                      </div>

                      {/* Exact From -> To Session List */}
                      <div>
                        <div className="mb-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                          কখন থেকে কখন Active ছিল (Exact Active Time Log):
                        </div>
                        {stats.intervals.length === 0 ? (
                          <div className="rounded-lg border border-dashed border-slate-200 px-3 py-2 text-[11px] text-slate-400 dark:border-slate-700">
                            {activityWindowBounds.label} এর মধ্যে কোনো Active রেকর্ড নেই।
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {stats.intervals.map((seg, idx) => (
                              <div
                                key={`${seg.startMs}_${seg.endMs}_${idx}`}
                                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-[11px] ${
                                  seg.isLive
                                    ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                                    : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                                }`}
                              >
                                <span
                                  className={`h-2 w-2 rounded-full ${
                                    seg.isLive
                                      ? 'bg-emerald-500'
                                      : 'bg-white border border-slate-400'
                                  }`}
                                />
                                <span className="font-semibold">
                                  {formatClockTime(seg.startMs)} →{' '}
                                  {seg.isLive ? 'এখন চলছে (Live)' : formatClockTime(seg.endMs)}
                                </span>
                                <span className="text-[10px] opacity-75">
                                  ({formatDurationBn(seg.durationMs, true)})
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Per-Account Activity, Tools, Uploaded Files & Print/Download Option */}
                    {canViewActivityLogs && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedLiveLogUid((prev) => (prev === u.uid ? null : u.uid))
                          }
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                            expandedLiveLogUid === u.uid
                              ? 'border-[#0F4C81] bg-[#0F4C81] text-white shadow-xs'
                              : 'border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100 dark:border-indigo-800/60 dark:bg-indigo-950/40 dark:text-indigo-200'
                          }`}
                        >
                          <ClipboardList className="h-3.5 w-3.5" />
                          <span>
                            {expandedLiveLogUid === u.uid
                              ? 'কাজের লগ ও আপলোড ফাইল হাইড করুন'
                              : 'কাজের লগ, সেকশন ও আপলোড ফাইল দেখুন (Print / Download)'}
                          </span>
                          {expandedLiveLogUid === u.uid ? (
                            <ChevronUp className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    )}

                    {canViewActivityLogs && expandedLiveLogUid === u.uid && (
                      <AccountActivityInspector
                        targetUser={u}
                        canClearLogs={canClearActivityLogs}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 2: ADD / REMOVE LIVE FEATURES & OPTIONS ==================== */}
      {canManageFeatures && activeTab === 'features' && (
        <div className="studio-panel-enter space-y-6">
          {/* Add New Feature Card Form */}
          <form
            onSubmit={handleAddCustomFeature}
            className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Plus className="h-4 w-4 text-[#0F4C81] dark:text-[#F4B400]" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  নতুন ফিচার / টুল কার্ড লাইভ যোগ করুন
                </h3>
              </div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                সেভ করলেই সবার হোম পেজে সাথে সাথে লাইভ হয়ে যাবে
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  ফিচারের নাম (Title) *
                </label>
                <input
                  required
                  type="text"
                  value={newFeatTitle}
                  onChange={(e) => setNewFeatTitle(e.target.value)}
                  placeholder="উদা: স্মার্ট রেশন কার্ড আবেদন"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  সংক্ষিপ্ত বিবরণ (Subtitle)
                </label>
                <input
                  type="text"
                  value={newFeatSubtitle}
                  onChange={(e) => setNewFeatSubtitle(e.target.value)}
                  placeholder="উদা: অনলাইনে দ্রুত নতুন কার্ড আবেদন ও স্ট্যাটাস"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  হোম পেজ সেকশন
                </label>
                <select
                  value={newFeatSection}
                  onChange={(e) => setNewFeatSection(e.target.value as CustomFeatureSectionKey)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  {SERVICE_SECTION_META.map((sec) => (
                    <option key={sec.key} value={sec.key}>
                      {sec.heading}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  ক্লিক করলে কী খুলবে? (Action)
                </label>
                <select
                  value={newFeatActionType}
                  onChange={(e) =>
                    setNewFeatActionType(e.target.value as 'url' | 'module' | 'popup_info')
                  }
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="url">External Website / Service Link (URL)</option>
                  <option value="module">Built-in Studio Workspace Module</option>
                  <option value="popup_info">Custom Info / Notice Popup Window</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  আইকন (Icon)
                </label>
                <select
                  value={newFeatIcon}
                  onChange={(e) => setNewFeatIcon(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  {FEATURE_ICON_OPTIONS.map((ic) => (
                    <option key={ic.value} value={ic.value}>
                      {ic.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  কার্ড রঙ (Accent Color)
                </label>
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {FEATURE_COLOR_PRESETS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setNewFeatAccent(hex)}
                      style={{ backgroundColor: hex }}
                      className={`h-6 w-6 rounded-full cursor-pointer border-2 ${
                        newFeatAccent === hex
                          ? 'border-slate-900 dark:border-white scale-110'
                          : 'border-transparent'
                      }`}
                      aria-label={`Select color ${hex}`}
                    />
                  ))}
                </div>
              </div>
            </div>

            {newFeatActionType === 'url' && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  লিংক (Website / Tool URL) *
                </label>
                <input
                  required
                  type="text"
                  value={newFeatUrl}
                  onChange={(e) => setNewFeatUrl(e.target.value)}
                  placeholder="https://example.gov.bd"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            )}

            {newFeatActionType === 'module' && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  টার্গেট স্টুডিও মডিউল (Studio Module)
                </label>
                <select
                  value={newFeatModuleId}
                  onChange={(e) => setNewFeatModuleId(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  {MODULE_CONTROLS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {newFeatActionType === 'popup_info' && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  পপআপ বিস্তারিত তথ্য / নির্দেশিকা *
                </label>
                <textarea
                  required
                  rows={3}
                  value={newFeatPopupBody}
                  onChange={(e) => setNewFeatPopupBody(e.target.value)}
                  placeholder="এই কার্ডে ক্লিক করলে ইউজার কী লেখা বা নির্দেশিকা দেখতে পাবে লিখুন..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingConfig}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F4C81] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#0c3d68] disabled:opacity-60 cursor-pointer"
              >
                {savingConfig ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[#F4B400]" />
                ) : (
                  <Sparkles className="h-4 w-4 text-[#F4B400]" />
                )}
                <span>লাইভ ওয়েবসাইটে যোগ করুন</span>
              </button>
            </div>
          </form>

          {/* Custom Added Features List */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              আপনার যোগ করা লাইভ কাস্টম ফিচারসমূহ ({liveConfig.customFeatures.length})
            </h3>
            {liveConfig.customFeatures.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                এখনো কোনো কাস্টম ফিচার যোগ করা হয়নি। উপরের ফর্ম দিয়ে যেকোনো সময় নতুন ফিচার যোগ করতে পারবেন।
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {liveConfig.customFeatures.map((feat) => (
                  <div
                    key={feat.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/60"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="h-3 w-3 shrink-0 rounded-full"
                        style={{ backgroundColor: feat.accentHex }}
                      />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-slate-900 dark:text-white">
                          {feat.title}
                        </div>
                        <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {feat.section} · {feat.actionType}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={savingConfig}
                        onClick={() => void handleToggleCustomFeature(feat.id)}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                          feat.enabled
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {feat.enabled ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                        <span>{feat.enabled ? 'Live' : 'Hidden'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={savingConfig}
                        onClick={() => void handleDeleteCustomFeature(feat.id)}
                        className="rounded-lg border border-red-200 bg-white p-1.5 text-red-600 hover:bg-red-50 dark:border-red-900/40 dark:bg-slate-900 cursor-pointer"
                        title="Delete custom feature"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Sidebar Module Visibility Control */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-[#0F4C81] dark:text-[#F4B400]" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  বাম পাশের মেনু (Sidebar Modules) চালু / রিমুভ
                </h3>
              </div>
              {(liveConfig.disabledModuleIds.length > 0 ||
                liveConfig.disabledFeatureIds.length > 0) && (
                <button
                  type="button"
                  disabled={savingConfig}
                  onClick={() => void handleRestoreAllBuiltIns()}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  সবগুলো রিস্টোর করুন
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {MODULE_CONTROLS.map((m) => {
                const isRemoved = liveConfig.disabledModuleIds.includes(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    disabled={savingConfig}
                    onClick={() => void handleToggleSidebarModule(m.id)}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                      isRemoved
                        ? 'border-red-200 bg-red-50/70 text-red-700 dark:border-red-900/40 dark:bg-red-950/20 dark:text-red-300'
                        : 'border-emerald-200 bg-emerald-50/60 text-emerald-800 dark:border-emerald-900/40 dark:bg-emerald-950/20 dark:text-emerald-300'
                    }`}
                  >
                    <span className="truncate">{m.label}</span>
                    <span className="ml-2 inline-flex items-center gap-1 shrink-0">
                      {isRemoved ? (
                        <>
                          <EyeOff className="h-3.5 w-3.5" />
                          Removed
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5" />
                          Active
                        </>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Built-in Home Service Cards Visibility Toggle */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                হোম পেজের প্রতিটি সার্ভিস কার্ড চালু / রিমুভ ({STUDIO_SERVICE_CARDS.length})
              </h3>
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={featureSearch}
                  onChange={(e) => setFeatureSearch(e.target.value)}
                  placeholder="Filter feature cards..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>

            <div className="grid max-h-[360px] grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
              {filteredBuiltInCards.map((c) => {
                const hidden = liveConfig.disabledFeatureIds.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    disabled={savingConfig}
                    onClick={() => void handleToggleBuiltInCard(c.id)}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                      hidden
                        ? 'border-red-200 bg-red-50/70 text-red-700 dark:border-red-900/40 dark:bg-red-950/20 dark:text-red-300'
                        : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold">{c.title}</div>
                      <div className="truncate text-[10px] opacity-70">{c.section}</div>
                    </div>
                    <span className="shrink-0 font-mono text-[10px] font-bold">
                      {hidden ? 'HIDDEN' : 'LIVE'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 3: LIVE UPDATE POPUP PUBLISHER ==================== */}
      {canManagePopup && activeTab === 'popup' && (
        <form
          onSubmit={handlePublishAnnouncement}
          className="studio-panel-enter rounded-2xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <BellRing className="h-4 w-4 text-[#0F4C81] dark:text-[#F4B400]" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                লাইভ আপডেট পপআপ পাবলিশ করুন (Popup Announcement)
              </h3>
            </div>
            <label className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={popEnabled}
                onChange={(e) => setPopEnabled(e.target.checked)}
                className="rounded accent-[#0F4C81]"
              />
              <span>Popup Active (সবার জন্য চালু)</span>
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                টপ ব্যাজ (Badge / Version)
              </label>
              <input
                type="text"
                value={popBadge}
                onChange={(e) => setPopBadge(e.target.value)}
                placeholder="উদা: NEW UPDATE v2.5"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                শিরোনাম (Headline Title) *
              </label>
              <input
                required
                type="text"
                value={popTitle}
                onChange={(e) => setPopTitle(e.target.value)}
                placeholder="উদা: নতুন ফিচার ও সিস্টেম আপডেট!"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              আপডেট বার্তা (Detailed Message / Changelog) *
            </label>
            <textarea
              required
              rows={5}
              value={popMessage}
              onChange={(e) => setPopMessage(e.target.value)}
              placeholder="নতুন কী কী যুক্ত হয়েছে বা ব্যবহারকারীদের জন্য জরুরি কোনো নির্দেশনা লিখুন..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs leading-relaxed dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                অ্যাকশন বাটনের লেখা (ঐচ্ছিক)
              </label>
              <input
                type="text"
                value={popCtaLabel}
                onChange={(e) => setPopCtaLabel(e.target.value)}
                placeholder="উদা: বিস্তারিত দেখুন"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                অ্যাকশন লিংক URL (ঐচ্ছিক)
              </label>
              <input
                type="text"
                value={popCtaUrl}
                onChange={(e) => setPopCtaUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={popAlwaysShow}
              onChange={(e) => setPopAlwaysShow(e.target.checked)}
              className="rounded accent-[#0F4C81]"
            />
            <span>প্রতিবার নতুন করে ওয়েব লিংকে ঢুকলে পপআপ দেখাও (Show on every visit)</span>
          </label>

          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-100 pt-3 dark:border-slate-800">
            <button
              type="button"
              onClick={() => onPreviewAnnouncement(buildDraftAnnouncement(false))}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5" />
              <span>Preview Popup</span>
            </button>
            <button
              type="submit"
              disabled={savingConfig}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F4C81] px-5 py-2 text-xs font-bold text-white hover:bg-[#0c3d68] disabled:opacity-60 cursor-pointer"
            >
              {savingConfig ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#F4B400]" />
              ) : (
                <Megaphone className="h-4 w-4 text-[#F4B400]" />
              )}
              <span>পাবলিশ ও সেভ করুন</span>
            </button>
          </div>
        </form>
      )}

      {/* ==================== TAB 4: GLOBAL SITE BRANDING ==================== */}
      {canManageBranding && activeTab === 'branding' && (
        <form
          onSubmit={handleSaveGlobalBranding}
          className="studio-panel-enter rounded-2xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900"
        >
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              গ্লোবাল ওয়েবসাইট নাম, ট্যাগলাইন ও নোটিশ
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              এখানে পরিবর্তন করলে নতুন করে কেউ ওয়েবসাইটে ঢুকলেই সরাসরি এই তথ্য দেখতে পাবে।
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                ওয়েবসাইট / স্টুডিওর নাম
              </label>
              <input
                required
                type="text"
                value={globalShopName}
                onChange={(e) => setGlobalShopName(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                ট্যাগলাইন / স্লোগান
              </label>
              <input
                type="text"
                value={globalTagline}
                onChange={(e) => setGlobalTagline(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                হোম পেজ নোটিশ বার্তা
              </label>
              <textarea
                rows={3}
                value={globalNotice}
                onChange={(e) => setGlobalNotice(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="flex justify-end border-t border-slate-100 pt-3 dark:border-slate-800">
            <button
              type="submit"
              disabled={savingConfig}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F4C81] px-5 py-2 text-xs font-bold text-white hover:bg-[#0c3d68] disabled:opacity-60 cursor-pointer"
            >
              {savingConfig ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#F4B400]" />
              ) : (
                <Check className="h-4 w-4 text-[#F4B400]" />
              )}
              <span>গ্লোবাল ব্র্যান্ডিং সেভ করুন</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
