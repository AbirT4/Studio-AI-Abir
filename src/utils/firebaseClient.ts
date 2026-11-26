import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import {
  Auth,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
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
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import firebaseConfigJson from '../../firebase-applet-config.json';
import {
  AiCreationRecord,
  CloudUserInfo,
  CustomerProfile,
  FirebaseConfigData,
  PosTransaction,
} from '../types/studio';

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

const defaultApp: FirebaseApp = getApps().length
  ? getApps()[0]
  : initializeApp({
      apiKey: DEFAULT_CONFIG.apiKey,
      authDomain: DEFAULT_CONFIG.authDomain,
      projectId: DEFAULT_CONFIG.projectId,
      storageBucket: DEFAULT_CONFIG.storageBucket,
      messagingSenderId: DEFAULT_CONFIG.messagingSenderId,
      appId: DEFAULT_CONFIG.appId,
    });

export const auth: Auth = getAuth(defaultApp);
export const db: Firestore = DEFAULT_CONFIG.firestoreDatabaseId
  ? getFirestore(defaultApp, DEFAULT_CONFIG.firestoreDatabaseId)
  : getFirestore(defaultApp);
export const googleAuthProvider = new GoogleAuthProvider();

function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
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
  const user = auth.currentUser;
  if (!user) return null;
  return user.getIdToken();
}

export async function signInWithGoogleCloud(): Promise<CloudUserInfo> {
  const cred = await signInWithPopup(auth, googleAuthProvider);
  const info = toCloudUser(cred.user);
  await ensureUserAndStudioDocs(info).catch(() => {});
  return info;
}

export async function signOutCloud(): Promise<void> {
  await signOut(auth);
}

export function subscribeAuthChanges(
  cb: (user: CloudUserInfo | null) => void
): () => void {
  return onAuthStateChanged(auth, (u) => {
    if (u) {
      const info = toCloudUser(u);
      void ensureUserAndStudioDocs(info).catch(() => {});
      cb(info);
    } else {
      cb(null);
    }
  });
}

function toCloudUser(u: User): CloudUserInfo {
  return {
    uid: u.uid,
    displayName: u.displayName,
    email: u.email,
    photoURL: u.photoURL,
  };
}

export async function ensureUserAndStudioDocs(user: CloudUserInfo): Promise<void> {
  const userPath = `users/${user.uid}`;
  try {
    const userRef = doc(db, 'users', user.uid);
    const snap = await getDoc(userRef);
    const email = (user.email || `${user.uid}@studio.local`).slice(0, 200);
    const displayName = (user.displayName || 'Studio Owner').slice(0, 120);
    if (!snap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        email,
        displayName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(userRef, {
        email,
        displayName,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }

  const studioPath = `studios/${user.uid}`;
  try {
    const studioRef = doc(db, 'studios', user.uid);
    const studioSnap = await getDoc(studioRef);
    if (!studioSnap.exists()) {
      await setDoc(studioRef, {
        ownerUid: user.uid,
        shopName: 'AbirStudio AI - Digital Studio Suite',
        tagline: 'Computer Compose · Studio Photography · Online Services',
        address: 'Dhaka, Bangladesh',
        phone: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, studioPath);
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
