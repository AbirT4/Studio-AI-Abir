import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import {
  Auth,
  browserLocalPersistence,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  Firestore,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  initializeFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfigJson from '../../firebase-applet-config.json';
import {
  AdminPermissions,
  AiCreationRecord,
  CloudUserInfo,
  CustomerProfile,
  CustomStudioFeature,
  FirebaseConfigData,
  LetterheadMemoryRecord,
  LetterheadMemoryType,
  LetterheadTemplateStyle,
  LiveSiteConfig,
  MemberInviteRecord,
  MemberInviteStatus,
  PosTransaction,
  PresenceSessionInterval,
  UserAccessRecord,
  UserActivityCategory,
  UserActivityLogRecord,
  UserApprovalStatus,
  UserPresenceRecord,
  UserRole,
} from '../types/studio';
import {
  ActivityLogInput,
  logSilentActivity,
  registerActivitySink,
} from './activityLogger';

export const ADMIN_EMAIL = 'rarobiulalom@gmail.com';

export function isAdminEmail(email?: string | null): boolean {
  return Boolean(email && email.trim().toLowerCase() === ADMIN_EMAIL);
}

export const EMPTY_STAFF_PERMISSIONS: AdminPermissions = {
  approveUsers: false,
  rejectBlockUsers: false,
  viewLivePresence: false,
  viewActivityLogs: false,
  clearActivityLogs: false,
  manageFeatures: false,
  managePopup: false,
  manageBranding: false,
};

export const DEFAULT_MODERATOR_PERMISSIONS: AdminPermissions = {
  approveUsers: true,
  rejectBlockUsers: false,
  viewLivePresence: true,
  viewActivityLogs: true,
  clearActivityLogs: false,
  manageFeatures: false,
  managePopup: true,
  manageBranding: false,
};

export const DEFAULT_ADMIN_PERMISSIONS: AdminPermissions = {
  approveUsers: true,
  rejectBlockUsers: true,
  viewLivePresence: true,
  viewActivityLogs: true,
  clearActivityLogs: true,
  manageFeatures: true,
  managePopup: true,
  manageBranding: true,
};

export function normalizeAdminPermissions(
  raw: unknown,
  role: UserRole,
  isOwnerAccount: boolean
): AdminPermissions {
  if (isOwnerAccount) {
    return { ...DEFAULT_ADMIN_PERMISSIONS };
  }
  if (role === 'user') {
    return { ...EMPTY_STAFF_PERMISSIONS };
  }
  if (!raw || typeof raw !== 'object') {
    return { ...EMPTY_STAFF_PERMISSIONS };
  }
  const obj = raw as Record<string, unknown>;
  return {
    approveUsers: Boolean(obj.approveUsers),
    rejectBlockUsers: Boolean(obj.rejectBlockUsers),
    viewLivePresence: Boolean(obj.viewLivePresence),
    viewActivityLogs: Boolean(obj.viewActivityLogs),
    clearActivityLogs: Boolean(obj.clearActivityLogs),
    manageFeatures: Boolean(obj.manageFeatures),
    managePopup: Boolean(obj.managePopup),
    manageBranding: Boolean(obj.manageBranding),
  };
}

export function hasAnyAdminPermission(perms?: AdminPermissions | null): boolean {
  if (!perms) return false;
  return Object.values(perms).some(Boolean);
}

export const DEFAULT_LIVE_SITE_CONFIG: LiveSiteConfig = {
  id: 'main',
  disabledFeatureIds: [],
  disabledModuleIds: [],
  customFeatures: [],
  announcement: {
    enabled: false,
    alwaysShow: false,
    versionId: 'v1',
    badge: 'STUDIO UPDATE',
    title: 'নতুন আপডেট যুক্ত হয়েছে!',
    message: '',
    ctaLabel: '',
    ctaUrl: '',
    updatedAtIso: '',
  },
  shopBranding: {
    shopName: 'ABIR STUDIO AI',
    tagline: 'স্মার্ট ডিজিটাল শপ অ্যাসিস্ট্যান্ট · Batch Photo Studio, NID, Ready Docs, CV & Handwriting OCR',
    noticeText:
      'সকল ছবি প্রসেসিং, এনআইডি স্ক্যান, PDF কনভার্টার ও বাংলা ফর্ম ১০০% দ্রুত ও সুরক্ষিতভাবে আপনার ব্রাউজারে কাজ করে।',
  },
  updatedByEmail: ADMIN_EMAIL,
  updatedAt: '',
};

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

const DEFAULT_CONFIG: FirebaseConfigData = firebaseConfigJson as FirebaseConfigData;

let defaultApp: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;

try {
  defaultApp = getApps().length
    ? getApps()[0]
    : initializeApp({
        apiKey: DEFAULT_CONFIG.apiKey,
        authDomain: DEFAULT_CONFIG.authDomain,
        projectId: DEFAULT_CONFIG.projectId,
        storageBucket: DEFAULT_CONFIG.storageBucket,
        messagingSenderId: DEFAULT_CONFIG.messagingSenderId,
        appId: DEFAULT_CONFIG.appId,
      });
  authInstance = getAuth(defaultApp);
  void setPersistence(authInstance, browserLocalPersistence).catch(() => {});
  const firestoreSettings = {
    experimentalForceLongPolling: true,
  };
  try {
    dbInstance = DEFAULT_CONFIG.firestoreDatabaseId
      ? initializeFirestore(
          defaultApp,
          firestoreSettings,
          DEFAULT_CONFIG.firestoreDatabaseId
        )
      : initializeFirestore(defaultApp, firestoreSettings);
  } catch {
    dbInstance = DEFAULT_CONFIG.firestoreDatabaseId
      ? getFirestore(defaultApp, DEFAULT_CONFIG.firestoreDatabaseId)
      : getFirestore(defaultApp);
  }
} catch (err) {
  console.warn('Firebase client init skipped on restricted browser environment:', err);
}

export const auth: Auth = authInstance as Auth;
export const db: Firestore = dbInstance as Firestore;
export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.setCustomParameters({ prompt: 'select_account' });

export function isTransientOfflineError(error: unknown): boolean {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';
  const msg = error instanceof Error ? error.message : String(error || '');
  const lower = msg.toLowerCase();
  return (
    code === 'unavailable' ||
    lower.includes('the client is offline') ||
    lower.includes('could not reach cloud firestore') ||
    lower.includes('failed to get document from server') ||
    lower.includes('network error')
  );
}

function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid,
      email: auth?.currentUser?.email,
      emailVerified: auth?.currentUser?.emailVerified,
      isAnonymous: auth?.currentUser?.isAnonymous,
      tenantId: auth?.currentUser?.tenantId,
      providerInfo:
        auth?.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  if (!db) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export function sanitizeFirestoreId(raw: string, prefix = 'rec'): string {
  const clean = (raw || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return clean || `${prefix}_${Date.now()}`;
}

function hashEmailHex(emailLower: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < emailLower.length; i++) {
    const ch = emailLower.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + (i << 1);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export function emailToInviteId(email: string): string {
  const clean = String(email || '').trim().toLowerCase();
  const slug = clean
    .replace(/[^a-z0-9]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  return sanitizeFirestoreId(`inv_${slug || 'user'}_${hashEmailHex(clean)}`, 'inv').slice(0, 120);
}

function toIsoDate(val: unknown, fallback?: string): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string' && val.trim()) {
    return val;
  }
  return fallback || new Date().toISOString();
}

export function loadStoredFirebaseConfig(): FirebaseConfigData {
  return DEFAULT_CONFIG;
}

export function saveFirebaseConfig(_config: FirebaseConfigData | null): void {
  // Managed automatically via firebase-applet-config.json
}

export async function initFirebaseFromConfig(
  _config: FirebaseConfigData
): Promise<{ auth: Auth; db: Firestore }> {
  return { auth, db };
}

export function getFirebaseServices(): {
  auth: Auth;
  db: Firestore;
  isConfigured: boolean;
} {
  return {
    auth,
    db,
    isConfigured: true,
  };
}

export async function getCurrentIdToken(): Promise<string | null> {
  const user = auth?.currentUser;
  if (!user) return null;
  return user.getIdToken();
}

export async function signInWithGoogleCloud(): Promise<CloudUserInfo> {
  if (!auth) {
    throw new Error('Cloud authentication is unavailable on this restricted browser.');
  }
  const cred = await signInWithPopup(auth, googleAuthProvider);
  const info = toCloudUser(cred.user);
  await ensureUserAndStudioDocs(info);
  return info;
}

export async function signOutCloud(): Promise<void> {
  if (!auth) return;
  await signOut(auth);
}

export function subscribeAuthChanges(
  cb: (user: CloudUserInfo | null) => void,
  onSyncError?: (err: Error) => void
): () => void {
  if (!auth) {
    cb(null);
    return () => {};
  }
  try {
    return onAuthStateChanged(auth, (u) => {
      if (u) {
        const info = toCloudUser(u);
        void ensureUserAndStudioDocs(info).catch((err) => {
          if (onSyncError) {
            onSyncError(err instanceof Error ? err : new Error(String(err)));
          }
        });
        cb(info);
      } else {
        cb(null);
      }
    });
  } catch {
    cb(null);
    return () => {};
  }
}

function toCloudUser(u: User): CloudUserInfo {
  return {
    uid: u.uid,
    displayName: u.displayName,
    email: u.email,
    photoURL: u.photoURL,
  };
}

const inFlightEnsureByUid = new Map<string, Promise<void>>();
const scheduledRetryUids = new Set<string>();

function scheduleEnsureUserRetry(user: CloudUserInfo): void {
  if (typeof window === 'undefined' || scheduledRetryUids.has(user.uid)) return;
  scheduledRetryUids.add(user.uid);
  const retrySync = () => {
    scheduledRetryUids.delete(user.uid);
    if (auth?.currentUser?.uid === user.uid) {
      void ensureUserAndStudioDocs(user).catch(() => {});
    }
  };
  window.addEventListener('online', retrySync, { once: true });
  window.setTimeout(() => {
    window.removeEventListener('online', retrySync);
    if (scheduledRetryUids.has(user.uid)) {
      retrySync();
    }
  }, 6000);
}

async function findActiveInviteForEmail(
  emailLower: string
): Promise<MemberInviteRecord | null> {
  if (!db || !emailLower) return null;
  try {
    const q = query(
      collection(db, 'memberInvites'),
      where('emailLower', '==', emailLower),
      limit(10)
    );
    const snap = await getDocs(q);
    const active = snap.docs
      .map((d) => mapDocToMemberInvite(d.id, d.data() as Record<string, unknown>))
      .filter((inv) => inv.status === 'active' && inv.emailLower === emailLower)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return active[0] || null;
  } catch {
    return null;
  }
}

async function markInviteClaimedByUser(inviteId: string, uid: string): Promise<void> {
  if (!db || !inviteId || !uid) return;
  try {
    await updateDoc(doc(db, 'memberInvites', inviteId), {
      status: 'claimed',
      claimedUid: uid,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Best-effort invite completion; user document is already approved & bound
  }
}

export async function ensureUserAndStudioDocs(user: CloudUserInfo): Promise<void> {
  if (!db) return;
  const existingPromise = inFlightEnsureByUid.get(user.uid);
  if (existingPromise) {
    return existingPromise;
  }

  const run = (async () => {
    const userPath = `users/${user.uid}`;
    const adminAccount = isAdminEmail(user.email);
    const email = (user.email || `${user.uid}@studio.local`).trim().slice(0, 200);
    const emailLower = email.toLowerCase();
    const displayName = (user.displayName || 'Studio User').slice(0, 120);
    const photoURL = (user.photoURL || '').slice(0, 500);

    try {
      const userRef = doc(db, 'users', user.uid);
      let snap;
      try {
        snap = await getDocFromServer(userRef);
      } catch (readErr) {
        if (isTransientOfflineError(readErr)) {
          snap = await getDoc(userRef);
        } else {
          throw readErr;
        }
      }

      if (!snap.exists()) {
        const activeInvite = !adminAccount
          ? await findActiveInviteForEmail(emailLower)
          : null;

        if (activeInvite) {
          await setDoc(userRef, {
            uid: user.uid,
            email,
            displayName,
            photoURL,
            role: 'user',
            approvalStatus: 'approved',
            note: String(activeInvite.note || '').slice(0, 300),
            managedByUid: activeInvite.addedByUid,
            inviteId: activeInvite.id,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await markInviteClaimedByUser(activeInvite.id, user.uid);
        } else {
          await setDoc(userRef, {
            uid: user.uid,
            email,
            displayName,
            photoURL,
            role: adminAccount ? 'admin' : 'user',
            approvalStatus: adminAccount ? 'approved' : 'pending',
            note: '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } else {
        const existingData = snap.data() as Record<string, unknown> | undefined;
        const missingRole = !existingData?.role || !existingData?.approvalStatus;
        if (
          adminAccount &&
          (existingData?.role !== 'admin' ||
            existingData?.approvalStatus !== 'approved' ||
            Boolean(existingData?.managedByUid) ||
            missingRole)
        ) {
          await updateDoc(userRef, {
            email,
            displayName,
            photoURL,
            role: 'admin',
            approvalStatus: 'approved',
            managedByUid: '',
            note: String(existingData?.note || '').slice(0, 300),
            updatedAt: serverTimestamp(),
          });
        } else if (missingRole && !adminAccount) {
          try {
            await updateDoc(userRef, {
              email,
              displayName,
              photoURL,
              role: 'user',
              approvalStatus: 'pending',
              note: String(existingData?.note || '').slice(0, 300),
              updatedAt: serverTimestamp(),
            });
          } catch {
            // Migrate legacy user docs missing required schema keys or valid createdAt timestamp
            await deleteDoc(userRef);
            await setDoc(userRef, {
              uid: user.uid,
              email,
              displayName,
              photoURL,
              role: 'user',
              approvalStatus: 'pending',
              note: '',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } else if (
          !adminAccount &&
          existingData?.role === 'user' &&
          existingData?.approvalStatus === 'pending' &&
          !existingData?.managedByUid
        ) {
          const activeInvite = await findActiveInviteForEmail(emailLower);
          if (activeInvite) {
            await updateDoc(userRef, {
              email,
              displayName,
              photoURL,
              approvalStatus: 'approved',
              managedByUid: activeInvite.addedByUid,
              inviteId: activeInvite.id,
              note: String(activeInvite.note || existingData?.note || '').slice(0, 300),
              updatedAt: serverTimestamp(),
            });
            await markInviteClaimedByUser(activeInvite.id, user.uid);
          } else {
            await updateDoc(userRef, {
              email,
              displayName,
              photoURL,
              updatedAt: serverTimestamp(),
            });
          }
        } else {
          await updateDoc(userRef, {
            email,
            displayName,
            photoURL,
            updatedAt: serverTimestamp(),
          });
        }
      }
    } catch (error) {
      if (isTransientOfflineError(error)) {
        console.warn('Firestore offline during profile sync; scheduled automatic retry:', userPath);
        scheduleEnsureUserRetry(user);
        return;
      }
      handleFirestoreError(error, OperationType.WRITE, userPath);
    }

    const studioPath = `studios/${user.uid}`;
    try {
      const studioRef = doc(db, 'studios', user.uid);
      const studioSnap = await getDoc(studioRef);
      if (!studioSnap.exists()) {
        await setDoc(studioRef, {
          ownerUid: user.uid,
          shopName: 'ABIR STUDIO AI',
          tagline: 'Photo Studio · Ready Docs · CV Maker · Handwriting OCR',
          address: 'Dhaka, Bangladesh',
          phone: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      console.warn('Studio workspace init deferred:', studioPath, error);
    }
  })().finally(() => {
    inFlightEnsureByUid.delete(user.uid);
  });

  inFlightEnsureByUid.set(user.uid, run);
  return run;
}

function mapDocToUserAccess(
  uid: string,
  emailFallback: string | null,
  data?: Record<string, unknown>,
  docExists = true
): UserAccessRecord {
  const email = String(data?.email || emailFallback || '');
  const adminAccount = isAdminEmail(email);
  const role: UserRole = adminAccount
    ? 'admin'
    : data?.role === 'admin'
    ? 'admin'
    : data?.role === 'moderator'
    ? 'moderator'
    : 'user';
  const approvalStatus: UserApprovalStatus = adminAccount
    ? 'approved'
    : data?.approvalStatus === 'approved' || data?.approvalStatus === 'rejected'
    ? data.approvalStatus
    : 'pending';
  const adminPermissions = normalizeAdminPermissions(
    data?.adminPermissions,
    role,
    adminAccount
  );

  return {
    uid: String(data?.uid || uid),
    email,
    displayName: String(data?.displayName || 'Studio User'),
    photoURL: String(data?.photoURL || ''),
    role,
    approvalStatus,
    note: String(data?.note || ''),
    adminPermissions,
    managedByUid: String(data?.managedByUid || ''),
    inviteId: String(data?.inviteId || ''),
    createdAt: toIsoDate(data?.createdAt),
    updatedAt: toIsoDate(data?.updatedAt),
    docExists,
  };
}

function mapDocToMemberInvite(
  id: string,
  data?: Record<string, unknown>
): MemberInviteRecord {
  const statusRaw = String(data?.status || 'active');
  const status: MemberInviteStatus =
    statusRaw === 'claimed' || statusRaw === 'revoked' ? statusRaw : 'active';
  const email = String(data?.email || '').trim();
  return {
    id: String(data?.id || id),
    email,
    emailLower: String(data?.emailLower || email.toLowerCase()),
    displayName: String(data?.displayName || ''),
    note: String(data?.note || ''),
    addedByUid: String(data?.addedByUid || ''),
    addedByEmail: String(data?.addedByEmail || ''),
    status,
    claimedUid: String(data?.claimedUid || ''),
    createdAt: toIsoDate(data?.createdAt),
    updatedAt: toIsoDate(data?.updatedAt),
  };
}

export function subscribeUserAccess(
  user: CloudUserInfo,
  cb: (record: UserAccessRecord) => void,
  onError?: (err: Error) => void
): () => void {
  if (!db) {
    cb(mapDocToUserAccess(user.uid, user.email, undefined, false));
    return () => {};
  }
  const userPath = `users/${user.uid}`;
  let ensureAttempted = false;
  return onSnapshot(
    doc(db, 'users', user.uid),
    (snap) => {
      if (!snap.exists()) {
        if (!ensureAttempted) {
          ensureAttempted = true;
          void ensureUserAndStudioDocs(user).catch((err) => {
            if (onError) {
              onError(err instanceof Error ? err : new Error(String(err)));
            }
          });
        }
        cb(
          mapDocToUserAccess(
            user.uid,
            user.email,
            {
              uid: user.uid,
              email: user.email || '',
              displayName: user.displayName || 'Studio User',
              photoURL: user.photoURL || '',
            },
            false
          )
        );
        return;
      }
      cb(
        mapDocToUserAccess(
          user.uid,
          user.email,
          snap.data() as Record<string, unknown>,
          true
        )
      );
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.GET, userPath);
    }
  );
}

export async function fetchUserAccessOnce(user: CloudUserInfo): Promise<UserAccessRecord> {
  if (!db) return mapDocToUserAccess(user.uid, user.email, undefined, false);
  const userPath = `users/${user.uid}`;
  try {
    const userRef = doc(db, 'users', user.uid);
    const snap = await getDocFromServer(userRef).catch((err) => {
      if (isTransientOfflineError(err)) {
        return getDoc(userRef);
      }
      throw err;
    });
    if (!snap.exists()) {
      await ensureUserAndStudioDocs(user);
      const afterCreate = await getDocFromServer(userRef).catch(() => getDoc(userRef));
      if (!afterCreate.exists()) {
        return mapDocToUserAccess(user.uid, user.email, undefined, false);
      }
      return mapDocToUserAccess(
        user.uid,
        user.email,
        afterCreate.data() as Record<string, unknown>,
        true
      );
    }
    return mapDocToUserAccess(
      user.uid,
      user.email,
      snap.data() as Record<string, unknown>,
      true
    );
  } catch (error) {
    if (isTransientOfflineError(error)) {
      return mapDocToUserAccess(user.uid, user.email, undefined, false);
    }
    handleFirestoreError(error, OperationType.GET, userPath);
  }
}

export function subscribePendingInviteClaim(
  user: CloudUserInfo,
  onClaimed?: () => void
): () => void {
  if (!db || !user?.email || isAdminEmail(user.email)) {
    return () => {};
  }
  const emailLower = user.email.trim().toLowerCase();
  const q = query(
    collection(db, 'memberInvites'),
    where('emailLower', '==', emailLower),
    limit(5)
  );
  let claiming = false;
  return onSnapshot(
    q,
    (snap) => {
      if (claiming) return;
      const hasActive = snap.docs.some((d) => {
        const data = d.data() as Record<string, unknown>;
        return data.status === 'active' && String(data.emailLower || '') === emailLower;
      });
      if (!hasActive) return;
      claiming = true;
      void ensureUserAndStudioDocs(user)
        .then(() => {
          if (onClaimed) onClaimed();
        })
        .catch(() => {})
        .finally(() => {
          claiming = false;
        });
    },
    () => {
      // Ignore silent invite listener interruptions on auth transition
    }
  );
}

export function subscribeAllUsersForAdmin(
  cb: (users: UserAccessRecord[]) => void,
  onError?: (err: Error) => void
): () => void {
  if (!db) {
    cb([]);
    return () => {};
  }
  const path = 'users';
  const usersQuery = query(collection(db, 'users'), limit(300));
  return onSnapshot(
    usersQuery,
    (snap) => {
      const list = snap.docs
        .map((d) => mapDocToUserAccess(d.id, null, d.data() as Record<string, unknown>, true))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      cb(list);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function fetchAllUsersForAdminOnce(): Promise<UserAccessRecord[]> {
  if (!db) return [];
  const path = 'users';
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(300)));
    return snap.docs
      .map((d) => mapDocToUserAccess(d.id, null, d.data() as Record<string, unknown>, true))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeScopedUsersForStaff(
  staffUid: string,
  cb: (users: UserAccessRecord[]) => void,
  onError?: (err: Error) => void
): () => void {
  if (!db || !staffUid) {
    cb([]);
    return () => {};
  }

  let selfRecord: UserAccessRecord | null = null;
  let managedRecords: UserAccessRecord[] = [];
  let selfReady = false;
  let managedReady = false;

  const emit = () => {
    if (!selfReady && !managedReady) return;
    const byUid = new Map<string, UserAccessRecord>();
    if (selfRecord && !isAdminEmail(selfRecord.email)) {
      byUid.set(selfRecord.uid, selfRecord);
    }
    for (const u of managedRecords) {
      if (
        !isAdminEmail(u.email) &&
        u.role === 'user' &&
        u.managedByUid === staffUid
      ) {
        byUid.set(u.uid, u);
      }
    }
    const merged = Array.from(byUid.values()).sort((a, b) => {
      if (a.uid === staffUid && b.uid !== staffUid) return -1;
      if (b.uid === staffUid && a.uid !== staffUid) return 1;
      return b.createdAt.localeCompare(a.createdAt);
    });
    cb(merged);
  };

  const unsubSelf = onSnapshot(
    doc(db, 'users', staffUid),
    (snap) => {
      selfReady = true;
      selfRecord = snap.exists()
        ? mapDocToUserAccess(snap.id, null, snap.data() as Record<string, unknown>, true)
        : null;
      emit();
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.GET, `users/${staffUid}`);
    }
  );

  const managedQ = query(
    collection(db, 'users'),
    where('managedByUid', '==', staffUid),
    limit(200)
  );
  const unsubManaged = onSnapshot(
    managedQ,
    (snap) => {
      managedReady = true;
      managedRecords = snap.docs.map((d) =>
        mapDocToUserAccess(d.id, null, d.data() as Record<string, unknown>, true)
      );
      emit();
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, 'users');
    }
  );

  return () => {
    unsubSelf();
    unsubManaged();
  };
}

export async function fetchScopedUsersForStaffOnce(
  staffUid: string
): Promise<UserAccessRecord[]> {
  if (!db || !staffUid) return [];
  try {
    const [selfSnap, managedSnap] = await Promise.all([
      getDoc(doc(db, 'users', staffUid)),
      getDocs(query(collection(db, 'users'), where('managedByUid', '==', staffUid), limit(200))),
    ]);
    const byUid = new Map<string, UserAccessRecord>();
    if (selfSnap.exists()) {
      const selfRec = mapDocToUserAccess(
        selfSnap.id,
        null,
        selfSnap.data() as Record<string, unknown>,
        true
      );
      if (!isAdminEmail(selfRec.email)) {
        byUid.set(selfRec.uid, selfRec);
      }
    }
    for (const d of managedSnap.docs) {
      const rec = mapDocToUserAccess(d.id, null, d.data() as Record<string, unknown>, true);
      if (!isAdminEmail(rec.email) && rec.role === 'user' && rec.managedByUid === staffUid) {
        byUid.set(rec.uid, rec);
      }
    }
    return Array.from(byUid.values()).sort((a, b) => {
      if (a.uid === staffUid && b.uid !== staffUid) return -1;
      if (b.uid === staffUid && a.uid !== staffUid) return 1;
      return b.createdAt.localeCompare(a.createdAt);
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export function subscribeMemberInvitesScoped(
  staffUidOrNullForOwner: string | null,
  cb: (invites: MemberInviteRecord[]) => void,
  onError?: (err: Error) => void
): () => void {
  if (!db) {
    cb([]);
    return () => {};
  }
  const invitesQ =
    staffUidOrNullForOwner === null
      ? query(collection(db, 'memberInvites'), limit(200))
      : query(
          collection(db, 'memberInvites'),
          where('addedByUid', '==', staffUidOrNullForOwner),
          limit(200)
        );
  return onSnapshot(
    invitesQ,
    (snap) => {
      const list = snap.docs
        .map((d) => mapDocToMemberInvite(d.id, d.data() as Record<string, unknown>))
        .filter((inv) =>
          staffUidOrNullForOwner === null ? true : inv.addedByUid === staffUidOrNullForOwner
        )
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      cb(list);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, 'memberInvites');
    }
  );
}

export async function fetchMemberInvitesScopedOnce(
  staffUidOrNullForOwner: string | null
): Promise<MemberInviteRecord[]> {
  if (!db) return [];
  try {
    const invitesQ =
      staffUidOrNullForOwner === null
        ? query(collection(db, 'memberInvites'), limit(200))
        : query(
            collection(db, 'memberInvites'),
            where('addedByUid', '==', staffUidOrNullForOwner),
            limit(200)
          );
    const snap = await getDocs(invitesQ);
    return snap.docs
      .map((d) => mapDocToMemberInvite(d.id, d.data() as Record<string, unknown>))
      .filter((inv) =>
        staffUidOrNullForOwner === null ? true : inv.addedByUid === staffUidOrNullForOwner
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'memberInvites');
  }
}

export async function createMemberInviteStaff(params: {
  addedByUid: string;
  addedByEmail: string;
  email: string;
  displayName?: string;
  note?: string;
}): Promise<MemberInviteRecord> {
  const cleanEmail = String(params.email || '').trim();
  const emailLower = cleanEmail.toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('দয়া করে একটি সঠিক Gmail / Email ঠিকানা লিখুন।');
  }
  if (isAdminEmail(emailLower)) {
    throw new Error('Main Admin অ্যাকাউন্ট এখানে যোগ করা যাবে না।');
  }

  const inviteId = emailToInviteId(emailLower);
  const path = `memberInvites/${inviteId}`;
  const ref = doc(db, 'memberInvites', inviteId);

  let snap;
  try {
    snap = await getDoc(ref);
  } catch {
    throw new Error('এই Gmail-টি ইতিমধ্যে সিস্টেমে অন্য অ্যাডমিন বা ওনারের মাধ্যমে যুক্ত রয়েছে।');
  }

  const displayName = String(params.displayName || '').trim().slice(0, 120);
  const note = String(params.note || '').trim().slice(0, 300);

  try {
    if (snap.exists()) {
      const existing = mapDocToMemberInvite(snap.id, snap.data() as Record<string, unknown>);
      if (existing.addedByUid !== params.addedByUid && !isAdminEmail(params.addedByEmail)) {
        throw new Error('এই Gmail-টি ইতিমধ্যে সিস্টেমে অন্য অ্যাডমিনের মাধ্যমে যুক্ত আছে।');
      }
      if (existing.status === 'claimed') {
        throw new Error('এই Gmail মেম্বারটি ইতিমধ্যে আপনার তালিকায় অনুমোদিত ও সক্রিয় আছে।');
      }
      if (existing.status === 'active') {
        throw new Error('এই Gmail-টি ইতিমধ্যে ইনভাইট তালিকায় আছে। Sign In করলেই অ্যাক্সেস পাবে।');
      }
      await updateDoc(ref, {
        displayName,
        note,
        status: 'active',
        updatedAt: serverTimestamp(),
      });
      return {
        ...existing,
        displayName,
        note,
        status: 'active',
        updatedAt: new Date().toISOString(),
      };
    }

    await setDoc(ref, {
      id: inviteId,
      email: cleanEmail.slice(0, 200),
      emailLower: emailLower.slice(0, 200),
      displayName,
      note,
      addedByUid: params.addedByUid,
      addedByEmail: String(params.addedByEmail || '').trim().slice(0, 200),
      status: 'active',
      claimedUid: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const nowIso = new Date().toISOString();
    return {
      id: inviteId,
      email: cleanEmail.slice(0, 200),
      emailLower: emailLower.slice(0, 200),
      displayName,
      note,
      addedByUid: params.addedByUid,
      addedByEmail: String(params.addedByEmail || '').trim().slice(0, 200),
      status: 'active',
      claimedUid: '',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch (error) {
    if (error instanceof Error && !error.message.includes('Firebase')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateMemberInviteStatusStaff(
  inviteId: string,
  status: 'active' | 'revoked'
): Promise<void> {
  const path = `memberInvites/${inviteId}`;
  try {
    await updateDoc(doc(db, 'memberInvites', inviteId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMemberInviteStaff(inviteId: string): Promise<void> {
  const path = `memberInvites/${inviteId}`;
  try {
    await deleteDoc(doc(db, 'memberInvites', inviteId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updateUserApprovalAdmin(
  targetUid: string,
  approvalStatus: UserApprovalStatus,
  note = ''
): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      approvalStatus,
      note: String(note || '').slice(0, 300),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateStaffRoleAndPermissionsOwner(
  targetUid: string,
  role: UserRole,
  adminPermissions: AdminPermissions,
  approvalStatus?: UserApprovalStatus,
  note?: string
): Promise<void> {
  const path = `users/${targetUid}`;
  const cleanPerms = normalizeAdminPermissions(adminPermissions, role, false);
  const payload: Record<string, unknown> = {
    role,
    adminPermissions: cleanPerms,
    updatedAt: serverTimestamp(),
  };
  if (role === 'admin' || role === 'moderator') {
    payload.managedByUid = '';
    payload.inviteId = '';
  }
  if (approvalStatus) {
    payload.approvalStatus = approvalStatus;
  }
  if (note !== undefined) {
    payload.note = String(note || '').slice(0, 300);
  }
  try {
    await updateDoc(doc(db, 'users', targetUid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteUserRecordAdmin(targetUid: string): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    await deleteDoc(doc(db, 'users', targetUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Live User Presence & 24-Hour Activity Sessions ---

const PRESENCE_STITCH_GAP_MS = 120_000; // Merge heartbeats/reloads within 2 minutes into the same session
const PRESENCE_RETENTION_MS = 48 * 3600 * 1000; // Keep 48h of intervals so Today + rolling 24h stay complete
const PRESENCE_MAX_SESSIONS = 120;

interface CachedPresenceState {
  currentSessionStartMs: number;
  sessions: PresenceSessionInterval[];
  docExists: boolean;
}

const presenceWriteQueueByUid = new Map<string, Promise<void>>();
const latestPresenceCacheByUid = new Map<string, CachedPresenceState>();

function sanitizePresenceSessions(
  raw: unknown,
  nowMs: number
): PresenceSessionInterval[] {
  if (!Array.isArray(raw)) return [];
  const cutoff = nowMs - PRESENCE_RETENTION_MS;
  const cleaned: PresenceSessionInterval[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const startMs = Number(rec.startMs);
    const endMs = Number(rec.endMs);
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) continue;
    if (startMs < 0 || endMs < startMs) continue;
    if (endMs < cutoff) continue;
    cleaned.push({
      startMs: Math.round(startMs),
      endMs: Math.round(endMs),
    });
  }
  cleaned.sort((a, b) => a.startMs - b.startMs);
  return cleaned.slice(-PRESENCE_MAX_SESSIONS);
}

function enqueuePresenceTask(uid: string, task: () => Promise<void>): Promise<void> {
  const previous = presenceWriteQueueByUid.get(uid) || Promise.resolve();
  const next = previous.catch(() => {}).then(task);
  presenceWriteQueueByUid.set(uid, next);
  return next;
}

export async function heartbeatUserPresence(user: CloudUserInfo): Promise<void> {
  if (!db || !user?.uid || !auth?.currentUser || auth.currentUser.uid !== user.uid) {
    return;
  }

  return enqueuePresenceTask(user.uid, async () => {
    const path = `userPresence/${user.uid}`;
    const ref = doc(db, 'userPresence', user.uid);
    const nowMs = Date.now();
    const email = (user.email || `${user.uid}@studio.local`).slice(0, 200);
    const displayName = (user.displayName || 'Studio User').slice(0, 120);

    try {
      let currentSessions: PresenceSessionInterval[] = [];
      let docExists = false;
      const snap = await getDocFromServer(ref).catch(() => getDoc(ref));
      if (snap.exists()) {
        const data = snap.data() as Record<string, unknown>;
        currentSessions = sanitizePresenceSessions(data.sessions, nowMs);
        docExists = true;
      } else {
        const cached = latestPresenceCacheByUid.get(user.uid);
        if (cached) {
          currentSessions = sanitizePresenceSessions(cached.sessions, nowMs);
          docExists = cached.docExists;
        }
      }

      const sessions = sanitizePresenceSessions(currentSessions, nowMs);
      const lastSession = sessions[sessions.length - 1];
      let currentSessionStartMs = nowMs;

      if (lastSession && nowMs - lastSession.endMs <= PRESENCE_STITCH_GAP_MS) {
        lastSession.endMs = Math.max(lastSession.endMs, nowMs);
        currentSessionStartMs = lastSession.startMs;
      } else {
        sessions.push({ startMs: nowMs, endMs: nowMs });
        currentSessionStartMs = nowMs;
      }

      const boundedSessions = sessions.slice(-PRESENCE_MAX_SESSIONS);

      if (!docExists) {
        await setDoc(ref, {
          uid: user.uid,
          email,
          displayName,
          isOnline: true,
          lastSeenMs: nowMs,
          currentSessionStartMs,
          sessions: boundedSessions,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(ref, {
          email,
          displayName,
          isOnline: true,
          lastSeenMs: nowMs,
          currentSessionStartMs,
          sessions: boundedSessions,
          updatedAt: serverTimestamp(),
        });
      }

      latestPresenceCacheByUid.set(user.uid, {
        currentSessionStartMs,
        sessions: boundedSessions,
        docExists: true,
      });
    } catch (error) {
      console.warn('Presence heartbeat failed:', path, error);
    }
  });
}

export async function markUserPresenceOffline(user: CloudUserInfo): Promise<void> {
  if (!db || !user?.uid || !auth?.currentUser || auth.currentUser.uid !== user.uid) {
    return;
  }

  return enqueuePresenceTask(user.uid, async () => {
    const path = `userPresence/${user.uid}`;
    const ref = doc(db, 'userPresence', user.uid);
    const nowMs = Date.now();
    const email = (user.email || `${user.uid}@studio.local`).slice(0, 200);
    const displayName = (user.displayName || 'Studio User').slice(0, 120);

    try {
      let cached = latestPresenceCacheByUid.get(user.uid);
      if (!cached) {
        const snap = await getDoc(ref);
        if (!snap.exists()) {
          return;
        }
        const data = snap.data() as Record<string, unknown>;
        cached = {
          currentSessionStartMs: Number(data.currentSessionStartMs) || nowMs,
          sessions: sanitizePresenceSessions(data.sessions, nowMs),
          docExists: true,
        };
      }

      if (!cached.docExists) return;

      const sessions = sanitizePresenceSessions(cached.sessions, nowMs);
      const lastSession = sessions[sessions.length - 1];
      let currentSessionStartMs = cached.currentSessionStartMs || nowMs;

      if (lastSession && nowMs - lastSession.endMs <= PRESENCE_STITCH_GAP_MS) {
        lastSession.endMs = Math.max(lastSession.endMs, nowMs);
        currentSessionStartMs = lastSession.startMs;
      }

      const boundedSessions = sessions.slice(-PRESENCE_MAX_SESSIONS);

      await updateDoc(ref, {
        email,
        displayName,
        isOnline: false,
        lastSeenMs: nowMs,
        currentSessionStartMs,
        sessions: boundedSessions,
        updatedAt: serverTimestamp(),
      });

      latestPresenceCacheByUid.set(user.uid, {
        currentSessionStartMs,
        sessions: boundedSessions,
        docExists: true,
      });
    } catch (error) {
      console.warn('Presence offline update failed:', path, error);
    }
  });
}

function mapDocToUserPresence(
  uid: string,
  data?: Record<string, unknown>
): UserPresenceRecord {
  const nowMs = Date.now();
  const lastSeenMs = Number(data?.lastSeenMs) || 0;
  return {
    uid: String(data?.uid || uid),
    email: String(data?.email || ''),
    displayName: String(data?.displayName || 'Studio User'),
    isOnline: Boolean(data?.isOnline),
    lastSeenMs,
    currentSessionStartMs: Number(data?.currentSessionStartMs) || lastSeenMs,
    sessions: sanitizePresenceSessions(data?.sessions, nowMs),
    updatedAt: toIsoDate(data?.updatedAt),
  };
}

export function subscribeAllPresenceForAdmin(
  cb: (map: Record<string, UserPresenceRecord>) => void,
  onError?: (err: Error) => void
): () => void {
  if (!db) {
    cb({});
    return () => {};
  }
  const path = 'userPresence';
  return onSnapshot(
    query(collection(db, 'userPresence'), limit(300)),
    (snap) => {
      const next: Record<string, UserPresenceRecord> = {};
      for (const d of snap.docs) {
        const rec = mapDocToUserPresence(d.id, d.data() as Record<string, unknown>);
        next[rec.uid] = rec;
      }
      cb(next);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function fetchAllPresenceForAdminOnce(): Promise<
  Record<string, UserPresenceRecord>
> {
  if (!db) return {};
  const path = 'userPresence';
  try {
    const snap = await getDocs(query(collection(db, 'userPresence'), limit(300)));
    const next: Record<string, UserPresenceRecord> = {};
    for (const d of snap.docs) {
      const rec = mapDocToUserPresence(d.id, d.data() as Record<string, unknown>);
      next[rec.uid] = rec;
    }
    return next;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribePresenceForUids(
  uids: string[],
  cb: (map: Record<string, UserPresenceRecord>) => void,
  onError?: (err: Error) => void
): () => void {
  const uniqueUids = Array.from(new Set(uids.filter(Boolean))).slice(0, 100);
  if (!db || uniqueUids.length === 0) {
    cb({});
    return () => {};
  }

  const state: Record<string, UserPresenceRecord> = {};
  const unsubs = uniqueUids.map((targetUid) =>
    onSnapshot(
      doc(db, 'userPresence', targetUid),
      (snap) => {
        if (snap.exists()) {
          state[targetUid] = mapDocToUserPresence(
            snap.id,
            snap.data() as Record<string, unknown>
          );
        } else {
          delete state[targetUid];
        }
        cb({ ...state });
      },
      (error) => {
        if (onError) onError(error);
        else handleFirestoreError(error, OperationType.GET, `userPresence/${targetUid}`);
      }
    )
  );

  return () => {
    for (const u of unsubs) u();
  };
}

export async function fetchPresenceForUidsOnce(
  uids: string[]
): Promise<Record<string, UserPresenceRecord>> {
  const uniqueUids = Array.from(new Set(uids.filter(Boolean))).slice(0, 100);
  if (!db || uniqueUids.length === 0) return {};
  try {
    const snaps = await Promise.all(
      uniqueUids.map(async (targetUid) => {
        try {
          return await getDoc(doc(db, 'userPresence', targetUid));
        } catch {
          return null;
        }
      })
    );
    const next: Record<string, UserPresenceRecord> = {};
    for (const snap of snaps) {
      if (snap && snap.exists()) {
        const rec = mapDocToUserPresence(snap.id, snap.data() as Record<string, unknown>);
        next[rec.uid] = rec;
      }
    }
    return next;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'userPresence');
  }
}

// --- Admin-Only Silent User Activity & File Upload Audit Logs ---

let activitySeqCounter = 0;

export async function recordUserActivityLog(
  uid: string,
  email: string,
  entry: Required<ActivityLogInput>
): Promise<void> {
  if (!db || !uid || !auth?.currentUser || auth.currentUser.uid !== uid) {
    return;
  }
  activitySeqCounter = (activitySeqCounter + 1) % 10000;
  const logId = sanitizeFirestoreId(
    `act_${Date.now()}_${activitySeqCounter}_${Math.random().toString(36).slice(2, 6)}`,
    'act'
  );
  const path = `users/${uid}/activityLogs/${logId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'activityLogs', logId), {
      id: logId,
      uid,
      userEmail: String(email || auth.currentUser.email || `${uid}@studio.local`).slice(0, 200),
      category: entry.category,
      moduleId: String(entry.moduleId || 'home').slice(0, 60),
      moduleName: String(entry.moduleName || 'Studio').slice(0, 120),
      section: String(entry.section || '').slice(0, 140),
      actionTitle: String(entry.actionTitle || 'Studio Action').slice(0, 180),
      details: String(entry.details || '').slice(0, 600),
      fileName: String(entry.fileName || '').slice(0, 260),
      fileType: String(entry.fileType || '').slice(0, 100),
      fileSizeBytes: Math.max(0, Math.round(Number(entry.fileSizeBytes) || 0)),
      clientTimeIso: new Date().toISOString().slice(0, 48),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Silent by design so users never notice background activity logging
  }
}

registerActivitySink(recordUserActivityLog);

function normalizeActivityCategory(raw: unknown): UserActivityCategory {
  if (
    raw === 'tool_open' ||
    raw === 'feature_click' ||
    raw === 'file_upload' ||
    raw === 'export_download' ||
    raw === 'print' ||
    raw === 'ai_action' ||
    raw === 'cloud_save'
  ) {
    return raw;
  }
  return 'tool_open';
}

function mapDocToUserActivityLog(
  id: string,
  uidFallback: string,
  data?: Record<string, unknown>
): UserActivityLogRecord {
  const clientTimeIso = String(data?.clientTimeIso || '');
  return {
    id: String(data?.id || id),
    uid: String(data?.uid || uidFallback),
    userEmail: String(data?.userEmail || ''),
    category: normalizeActivityCategory(data?.category),
    moduleId: String(data?.moduleId || 'home'),
    moduleName: String(data?.moduleName || 'Studio'),
    section: String(data?.section || ''),
    actionTitle: String(data?.actionTitle || 'Action'),
    details: String(data?.details || ''),
    fileName: String(data?.fileName || ''),
    fileType: String(data?.fileType || ''),
    fileSizeBytes: Math.max(0, Number(data?.fileSizeBytes) || 0),
    clientTimeIso,
    createdAt: toIsoDate(data?.createdAt, clientTimeIso),
  };
}

export function subscribeUserActivityLogsForAdmin(
  targetUid: string,
  cb: (logs: UserActivityLogRecord[]) => void,
  onError?: (err: Error) => void,
  maxLogs = 250
): () => void {
  if (!db || !targetUid) {
    cb([]);
    return () => {};
  }
  const path = `users/${targetUid}/activityLogs`;
  const q = query(
    collection(db, 'users', targetUid, 'activityLogs'),
    orderBy('createdAt', 'desc'),
    limit(maxLogs)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) =>
        mapDocToUserActivityLog(d.id, targetUid, d.data() as Record<string, unknown>)
      );
      cb(list);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function fetchUserActivityLogsForAdminOnce(
  targetUid: string,
  maxLogs = 250
): Promise<UserActivityLogRecord[]> {
  if (!db || !targetUid) return [];
  const path = `users/${targetUid}/activityLogs`;
  try {
    const q = query(
      collection(db, 'users', targetUid, 'activityLogs'),
      orderBy('createdAt', 'desc'),
      limit(maxLogs)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) =>
      mapDocToUserActivityLog(d.id, targetUid, d.data() as Record<string, unknown>)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteUserActivityLogsAdmin(
  targetUid: string,
  logIds: string[]
): Promise<void> {
  if (!db || !targetUid || logIds.length === 0) return;
  const path = `users/${targetUid}/activityLogs`;
  try {
    await Promise.all(
      logIds.map((id) =>
        deleteDoc(doc(db, 'users', targetUid, 'activityLogs', sanitizeFirestoreId(id, 'act')))
      )
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function normalizeCustomFeature(raw: Record<string, unknown>): CustomStudioFeature {
  const sectionRaw = String(raw.section || 'trending');
  const validSections = new Set([
    'trending',
    'studio',
    'pdf_code',
    'office_writers',
    'bangla_calc',
    'forms_portals',
  ]);
  const actionTypeRaw = String(raw.actionType || 'url');
  const actionType =
    actionTypeRaw === 'module' || actionTypeRaw === 'popup_info' ? actionTypeRaw : 'url';

  return {
    id: sanitizeFirestoreId(String(raw.id || 'feat'), 'feat').slice(0, 64),
    section: (validSections.has(sectionRaw) ? sectionRaw : 'trending') as CustomStudioFeature['section'],
    title: String(raw.title || 'Custom Feature').slice(0, 120),
    subtitle: String(raw.subtitle || '').slice(0, 220),
    accentHex: String(raw.accentHex || '#0F4C81').slice(0, 24),
    iconKey: String(raw.iconKey || 'sparkles').slice(0, 32),
    actionType,
    targetUrl: String(raw.targetUrl || '').slice(0, 500),
    moduleId: String(raw.moduleId || '').slice(0, 40),
    popupBody: String(raw.popupBody || '').slice(0, 2000),
    enabled: raw.enabled !== false,
  };
}

function mapDocToLiveSiteConfig(data?: Record<string, unknown>): LiveSiteConfig {
  if (!data) return DEFAULT_LIVE_SITE_CONFIG;
  const disabledFeatureIds = Array.isArray(data.disabledFeatureIds)
    ? data.disabledFeatureIds.map((x) => String(x).slice(0, 80)).slice(0, 100)
    : [];
  const disabledModuleIds = Array.isArray(data.disabledModuleIds)
    ? data.disabledModuleIds.map((x) => String(x).slice(0, 40)).slice(0, 30)
    : [];
  const customFeatures = Array.isArray(data.customFeatures)
    ? data.customFeatures
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
        .slice(0, 80)
        .map(normalizeCustomFeature)
    : [];
  const annRaw = (data.announcement && typeof data.announcement === 'object'
    ? data.announcement
    : {}) as Record<string, unknown>;
  const brandRaw = (data.shopBranding && typeof data.shopBranding === 'object'
    ? data.shopBranding
    : {}) as Record<string, unknown>;

  return {
    id: 'main',
    disabledFeatureIds,
    disabledModuleIds,
    customFeatures,
    announcement: {
      enabled: Boolean(annRaw.enabled),
      alwaysShow: Boolean(annRaw.alwaysShow),
      versionId: String(annRaw.versionId || 'v1').slice(0, 64),
      badge: String(annRaw.badge || 'STUDIO UPDATE').slice(0, 60),
      title: String(annRaw.title || '').slice(0, 160),
      message: String(annRaw.message || '').slice(0, 4000),
      ctaLabel: String(annRaw.ctaLabel || '').slice(0, 60),
      ctaUrl: String(annRaw.ctaUrl || '').slice(0, 500),
      updatedAtIso: String(annRaw.updatedAtIso || '').slice(0, 48),
    },
    shopBranding: {
      shopName: String(brandRaw.shopName || DEFAULT_LIVE_SITE_CONFIG.shopBranding.shopName).slice(0, 140),
      tagline: String(brandRaw.tagline || DEFAULT_LIVE_SITE_CONFIG.shopBranding.tagline).slice(0, 220),
      noticeText: String(brandRaw.noticeText ?? DEFAULT_LIVE_SITE_CONFIG.shopBranding.noticeText).slice(0, 500),
    },
    updatedByEmail: String(data.updatedByEmail || ADMIN_EMAIL).slice(0, 200),
    updatedAt: toIsoDate(data.updatedAt),
  };
}

export function subscribeLiveSiteConfig(
  cb: (config: LiveSiteConfig) => void
): () => void {
  if (!db) {
    cb(DEFAULT_LIVE_SITE_CONFIG);
    return () => {};
  }
  return onSnapshot(
    doc(db, 'siteConfig', 'main'),
    (snap) => {
      if (!snap.exists()) {
        cb(DEFAULT_LIVE_SITE_CONFIG);
        return;
      }
      cb(mapDocToLiveSiteConfig(snap.data() as Record<string, unknown>));
    },
    (error) => {
      console.warn('Live siteConfig listener fallback to defaults:', error?.message);
      cb(DEFAULT_LIVE_SITE_CONFIG);
    }
  );
}

export async function saveLiveSiteConfigAdmin(
  config: LiveSiteConfig,
  adminEmail: string
): Promise<void> {
  const path = 'siteConfig/main';
  const ref = doc(db, 'siteConfig', 'main');
  const payloadFields = {
    disabledFeatureIds: (config.disabledFeatureIds || [])
      .map((s) => String(s).trim().slice(0, 80))
      .filter(Boolean)
      .slice(0, 100),
    disabledModuleIds: (config.disabledModuleIds || [])
      .map((s) => String(s).trim().slice(0, 40))
      .filter(Boolean)
      .slice(0, 30),
    customFeatures: (config.customFeatures || [])
      .slice(0, 80)
      .map((item) => normalizeCustomFeature(item as unknown as Record<string, unknown>)),
    announcement: {
      enabled: Boolean(config.announcement?.enabled),
      alwaysShow: Boolean(config.announcement?.alwaysShow),
      versionId: String(config.announcement?.versionId || `v_${Date.now()}`).slice(0, 64),
      badge: String(config.announcement?.badge || 'STUDIO UPDATE').slice(0, 60),
      title: String(config.announcement?.title || '').slice(0, 160),
      message: String(config.announcement?.message || '').slice(0, 4000),
      ctaLabel: String(config.announcement?.ctaLabel || '').slice(0, 60),
      ctaUrl: String(config.announcement?.ctaUrl || '').slice(0, 500),
      updatedAtIso: String(config.announcement?.updatedAtIso || new Date().toISOString()).slice(0, 48),
    },
    shopBranding: {
      shopName: String(config.shopBranding?.shopName || '').slice(0, 140),
      tagline: String(config.shopBranding?.tagline || '').slice(0, 220),
      noticeText: String(config.shopBranding?.noticeText || '').slice(0, 500),
    },
    updatedByEmail: String(adminEmail || ADMIN_EMAIL).slice(0, 200),
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        id: 'main',
        ...payloadFields,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, payloadFields);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Firestore Cloud Invoice History, Customer Profiles, & AI Creations ---

export async function saveInvoiceToCloud(
  uid: string,
  tx: PosTransaction
): Promise<void> {
  const safeId = sanitizeFirestoreId(tx.id, 'inv');
  const path = `studios/${uid}/invoices/${safeId}`;
  const ref = doc(db, 'studios', uid, 'invoices', safeId);
  const safeItems = (tx.items || []).slice(0, 50).map((it) => ({
    id: String(it.id || '').slice(0, 64),
    name: String(it.name || 'Item').slice(0, 140),
    rate: Number(it.rate) || 0,
    qty: Number(it.qty) || 1,
  }));
  if (safeItems.length === 0) return;

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        id: safeId,
        ownerUid: uid,
        invoiceNo: String(tx.invoiceNo || safeId).slice(0, 40),
        clientCreatedAt: String(tx.createdAt || new Date().toISOString()).slice(0, 48),
        customerName: String(tx.customerName || 'Walk-in Customer').slice(0, 140),
        customerPhone: String(tx.customerPhone || '').slice(0, 40),
        items: safeItems,
        subtotal: Number(tx.subtotal) || 0,
        discount: Number(tx.discount) || 0,
        total: Number(tx.total) || 0,
        paid: Number(tx.paid) || 0,
        due: Number(tx.due) || 0,
        paymentMethod: tx.paymentMethod || 'Cash',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        customerName: String(tx.customerName || 'Walk-in Customer').slice(0, 140),
        customerPhone: String(tx.customerPhone || '').slice(0, 40),
        items: safeItems,
        subtotal: Number(tx.subtotal) || 0,
        discount: Number(tx.discount) || 0,
        total: Number(tx.total) || 0,
        paid: Number(tx.paid) || 0,
        due: Number(tx.due) || 0,
        paymentMethod: tx.paymentMethod || 'Cash',
        updatedAt: serverTimestamp(),
      });
    }
    logSilentActivity({
      category: 'cloud_save',
      moduleId: 'utilities',
      moduleName: 'Shop, CV & Cash Memo',
      section: 'POS Cash Memo',
      actionTitle: `Cash Memo Saved (#${tx.invoiceNo || safeId})`,
      details: `Customer: ${tx.customerName || 'Walk-in'} · Total: ৳${Number(tx.total) || 0} · Method: ${tx.paymentMethod || 'Cash'}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteInvoiceFromCloud(
  uid: string,
  txId: string
): Promise<void> {
  const safeId = sanitizeFirestoreId(txId, 'inv');
  const path = `studios/${uid}/invoices/${safeId}`;
  try {
    await deleteDoc(doc(db, 'studios', uid, 'invoices', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchInvoicesFromCloud(
  uid: string
): Promise<PosTransaction[]> {
  const path = `studios/${uid}/invoices`;
  try {
    const q = query(
      collection(db, 'studios', uid, 'invoices'),
      orderBy('createdAt', 'desc')
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        invoiceNo: String(data.invoiceNo || ''),
        createdAt: String(data.clientCreatedAt || toIsoDate(data.createdAt)),
        customerName: String(data.customerName || 'Walk-in Customer'),
        customerPhone: String(data.customerPhone || ''),
        items: Array.isArray(data.items) ? data.items : [],
        subtotal: Number(data.subtotal) || 0,
        discount: Number(data.discount) || 0,
        total: Number(data.total) || 0,
        paid: Number(data.paid) || 0,
        due: Number(data.due) || 0,
        paymentMethod:
          data.paymentMethod === 'bKash' || data.paymentMethod === 'Nagad'
            ? data.paymentMethod
            : 'Cash',
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCustomerProfileToCloud(
  uid: string,
  profile: CustomerProfile
): Promise<void> {
  const safeId = sanitizeFirestoreId(profile.id, 'cust');
  const path = `studios/${uid}/customers/${safeId}`;
  const ref = doc(db, 'studios', uid, 'customers', safeId);
  const fields = {
    fullName: String(profile.fullName || 'Customer').slice(0, 140),
    fatherName: String(profile.fatherName || '').slice(0, 140),
    motherName: String(profile.motherName || '').slice(0, 140),
    dob: String(profile.dob || '').slice(0, 32),
    nidNo: String(profile.nidNo || '').slice(0, 40),
    phone: String(profile.phone || '').slice(0, 40),
    address: String(profile.address || '').slice(0, 300),
    bloodGroup: String(profile.bloodGroup || '').slice(0, 16),
  };

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        id: safeId,
        ownerUid: uid,
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    }
    logSilentActivity({
      category: 'cloud_save',
      moduleId: 'utilities',
      moduleName: 'Shop, CV & Cash Memo',
      section: 'Customer Vault',
      actionTitle: `Customer Profile Saved: ${fields.fullName}`,
      details: fields.nidNo ? `NID: ${fields.nidNo}` : 'Saved customer details',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchCustomerProfilesFromCloud(
  uid: string
): Promise<CustomerProfile[]> {
  const path = `studios/${uid}/customers`;
  try {
    const q = query(
      collection(db, 'studios', uid, 'customers'),
      orderBy('updatedAt', 'desc')
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        fullName: String(data.fullName || ''),
        fatherName: String(data.fatherName || ''),
        motherName: String(data.motherName || ''),
        dob: String(data.dob || ''),
        nidNo: String(data.nidNo || ''),
        phone: String(data.phone || ''),
        address: String(data.address || ''),
        bloodGroup: String(data.bloodGroup || ''),
        updatedAt: toIsoDate(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteCustomerProfileFromCloud(
  uid: string,
  customerId: string
): Promise<void> {
  const safeId = sanitizeFirestoreId(customerId, 'cust');
  const path = `studios/${uid}/customers/${safeId}`;
  try {
    await deleteDoc(doc(db, 'studios', uid, 'customers', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveAiCreationToCloud(
  uid: string,
  record: AiCreationRecord
): Promise<void> {
  const safeId = sanitizeFirestoreId(record.id, 'ai');
  const path = `studios/${uid}/aiCreations/${safeId}`;
  const ref = doc(db, 'studios', uid, 'aiCreations', safeId);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        id: safeId,
        ownerUid: uid,
        kind: record.kind,
        model: String(record.model || 'gemini-4-hydrogen').slice(0, 80),
        title: String(record.title || 'Studio AI Result').slice(0, 160),
        prompt: String(record.prompt || '').slice(0, 4000),
        summary: String(record.summary || '').slice(0, 12000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        title: String(record.title || 'Studio AI Result').slice(0, 160),
        prompt: String(record.prompt || '').slice(0, 4000),
        summary: String(record.summary || '').slice(0, 12000),
        updatedAt: serverTimestamp(),
      });
    }
    logSilentActivity({
      category: 'ai_action',
      moduleId: 'aistudio',
      moduleName: 'AI Creative & Voice',
      section: `AI Studio · ${record.kind}`,
      actionTitle: `AI Saved (${record.kind}): ${String(record.title || 'Studio AI').slice(0, 100)}`,
      details: String(record.prompt || '').slice(0, 220),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchAiCreationsFromCloud(
  uid: string
): Promise<AiCreationRecord[]> {
  const path = `studios/${uid}/aiCreations`;
  try {
    const q = query(
      collection(db, 'studios', uid, 'aiCreations'),
      orderBy('createdAt', 'desc')
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        kind: data.kind || 'chat',
        model: String(data.model || ''),
        title: String(data.title || ''),
        prompt: String(data.prompt || ''),
        summary: String(data.summary || ''),
        createdAt: toIsoDate(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteAiCreationFromCloud(
  uid: string,
  creationId: string
): Promise<void> {
  const safeId = sanitizeFirestoreId(creationId, 'ai');
  const path = `studios/${uid}/aiCreations/${safeId}`;
  try {
    await deleteDoc(doc(db, 'studios', uid, 'aiCreations', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Pad & Letterhead Memories System ---

function normalizeLetterheadTemplate(val: unknown): LetterheadTemplateStyle {
  if (
    val === 'classic_ruled' ||
    val === 'modern_band' ||
    val === 'executive_minimal' ||
    val === 'govt_official' ||
    val === 'custom_canvas'
  ) {
    return val;
  }
  return 'classic_ruled';
}

function normalizeMemoryType(val: unknown): LetterheadMemoryType {
  if (val === 'header_preset' || val === 'letter_draft' || val === 'blank_pad') {
    return val;
  }
  return 'letter_draft';
}

export async function saveLetterheadMemoryToCloud(
  uid: string,
  record: LetterheadMemoryRecord
): Promise<void> {
  const safeId = sanitizeFirestoreId(record.id, 'pad');
  const path = `studios/${uid}/letterheads/${safeId}`;
  const ref = doc(db, 'studios', uid, 'letterheads', safeId);
  const templateStyle = normalizeLetterheadTemplate(record.templateStyle);
  const paperSize = record.paperSize === 'A5' ? 'A5' : 'A4';
  const accentColor = String(record.accentColor || '#0F4C81').slice(0, 24);
  const { compilePresetLayers, sanitizeLayersForCloud } = await import(
    './letterheadPresets'
  );
  const rawLayers =
    Array.isArray(record.layers) && record.layers.length > 0
      ? record.layers
      : compilePresetLayers(templateStyle, paperSize, accentColor);

  const fields = {
    memoryType: normalizeMemoryType(record.memoryType),
    memoryTitle: String(record.memoryTitle || record.organizationName || 'Saved Pad Memory').slice(0, 140),
    isPinned: Boolean(record.isPinned),
    templateStyle,
    paperSize,
    accentColor,
    organizationName: String(record.organizationName || 'ABIR STUDIO AI').slice(0, 160),
    subtitle: String(record.subtitle || '').slice(0, 160),
    tagline: String(record.tagline || '').slice(0, 220),
    address: String(record.address || '').slice(0, 300),
    phone: String(record.phone || '').slice(0, 60),
    email: String(record.email || '').slice(0, 140),
    website: String(record.website || '').slice(0, 140),
    refPrefix: String(record.refPrefix || '').slice(0, 40),
    refNo: String(record.refNo || '').slice(0, 80),
    letterDate: String(record.letterDate || '').slice(0, 40),
    recipient: String(record.recipient || '').slice(0, 600),
    subject: String(record.subject || '').slice(0, 300),
    body: String(record.body || '').slice(0, 15000),
    signatoryName: String(record.signatoryName || '').slice(0, 120),
    signatoryTitle: String(record.signatoryTitle || '').slice(0, 120),
    footerNote: String(record.footerNote || '').slice(0, 300),
    watermarkText: String(record.watermarkText || '').slice(0, 80),
    showWatermark: Boolean(record.showWatermark),
    showRuledLines: Boolean(record.showRuledLines),
    layers: sanitizeLayersForCloud(rawLayers),
  };

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        id: safeId,
        ownerUid: uid,
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    }
    logSilentActivity({
      category: 'cloud_save',
      moduleId: 'letterhead',
      moduleName: 'Pad & Letterhead',
      section: `Pad & Letterhead · ${fields.paperSize}`,
      actionTitle: `Saved Pad Memory: ${fields.memoryTitle}`,
      details: `Organization: ${fields.organizationName} (${fields.templateStyle})`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchLetterheadMemoriesFromCloud(
  uid: string
): Promise<LetterheadMemoryRecord[]> {
  const path = `studios/${uid}/letterheads`;
  try {
    const q = query(
      collection(db, 'studios', uid, 'letterheads'),
      orderBy('updatedAt', 'desc')
    );
    const snap = await getDocs(q);
    if (snap.empty) return [];
    const { compilePresetLayers, sanitizeLayersForCloud } = await import(
      './letterheadPresets'
    );
    return snap.docs.map((d) => {
      const data = d.data();
      const templateStyle = normalizeLetterheadTemplate(data.templateStyle);
      const paperSize: 'A4' | 'A5' = data.paperSize === 'A5' ? 'A5' : 'A4';
      const accentColor = String(data.accentColor || '#0F4C81');
      const layers =
        Array.isArray(data.layers) && data.layers.length > 0
          ? sanitizeLayersForCloud(data.layers)
          : compilePresetLayers(templateStyle, paperSize, accentColor);

      return {
        id: String(data.id || d.id),
        memoryType: normalizeMemoryType(data.memoryType),
        memoryTitle: String(data.memoryTitle || 'Saved Pad'),
        isPinned: Boolean(data.isPinned),
        templateStyle,
        paperSize,
        accentColor,
        organizationName: String(data.organizationName || ''),
        subtitle: String(data.subtitle || ''),
        tagline: String(data.tagline || ''),
        address: String(data.address || ''),
        phone: String(data.phone || ''),
        email: String(data.email || ''),
        website: String(data.website || ''),
        refPrefix: String(data.refPrefix || ''),
        refNo: String(data.refNo || ''),
        letterDate: String(data.letterDate || ''),
        recipient: String(data.recipient || ''),
        subject: String(data.subject || ''),
        body: String(data.body || ''),
        signatoryName: String(data.signatoryName || ''),
        signatoryTitle: String(data.signatoryTitle || ''),
        footerNote: String(data.footerNote || ''),
        watermarkText: String(data.watermarkText || ''),
        showWatermark: Boolean(data.showWatermark),
        showRuledLines: Boolean(data.showRuledLines),
        layers,
        createdAt: toIsoDate(data.createdAt),
        updatedAt: toIsoDate(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteLetterheadMemoryFromCloud(
  uid: string,
  letterheadId: string
): Promise<void> {
  const safeId = sanitizeFirestoreId(letterheadId, 'pad');
  const path = `studios/${uid}/letterheads/${safeId}`;
  try {
    await deleteDoc(doc(db, 'studios', uid, 'letterheads', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
