/**
 * Security Rules Specification & Verification Matrix for AbirStudio AI.
 * Covers the 12 "Dirty Dozen" adversarial payloads defined in security_spec.md.
 * Run against the Firebase Emulator Suite (`@firebase/rules-unit-testing`) when an emulator is active.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  actorUid: string | null;
  emailVerified: boolean;
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated invoice write',
    operation: 'create',
    path: '/studios/uidA/invoices/inv_1',
    actorUid: null,
    emailVerified: false,
    payload: { id: 'inv_1', ownerUid: 'uidA', total: 100 },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified email spoof on user profile write',
    operation: 'create',
    path: '/users/uidA',
    actorUid: 'uidA',
    emailVerified: false,
    payload: { uid: 'uidA', email: 'a@example.com', displayName: 'A' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Cross-tenant customer PII read',
    operation: 'get',
    path: '/studios/uidA/customers/cust_1',
    actorUid: 'uidB',
    emailVerified: true,
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Identity spoofing via mismatched ownerUid',
    operation: 'create',
    path: '/studios/uidA/invoices/inv_2',
    actorUid: 'uidA',
    emailVerified: true,
    payload: { id: 'inv_2', ownerUid: 'uidB', invoiceNo: 'INV-2', customerName: 'Walk-in' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Shadow / ghost privilege field injection',
    operation: 'create',
    path: '/users/uidA',
    actorUid: 'uidA',
    emailVerified: true,
    payload: { uid: 'uidA', email: 'a@example.com', displayName: 'A', isAdmin: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Path ID poisoning with invalid characters',
    operation: 'create',
    path: '/studios/uidA/customers/bad.id$poison',
    actorUid: 'uidA',
    emailVerified: true,
    payload: { id: 'bad.id$poison', ownerUid: 'uidA', fullName: 'Test' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Empty or invalid invoice items list',
    operation: 'create',
    path: '/studios/uidA/invoices/inv_3',
    actorUid: 'uidA',
    emailVerified: true,
    payload: { id: 'inv_3', ownerUid: 'uidA', invoiceNo: 'INV-3', items: [] },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Oversized prompt string exceeding size bound',
    operation: 'create',
    path: '/studios/uidA/aiCreations/ai_1',
    actorUid: 'uidA',
    emailVerified: true,
    payload: {
      id: 'ai_1',
      ownerUid: 'uidA',
      kind: 'chat',
      model: 'gemini-4-hydrogen',
      title: 'Test',
      prompt: 'x'.repeat(5000),
      summary: 'ok',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Client-forged createdAt timestamp instead of server request.time',
    operation: 'create',
    path: '/studios/uidA/customers/cust_2',
    actorUid: 'uidA',
    emailVerified: true,
    payload: {
      id: 'cust_2',
      ownerUid: 'uidA',
      fullName: 'Abir',
      createdAt: '2020-01-01T00:00:00Z',
      updatedAt: '2020-01-01T00:00:00Z',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Immutable createdAt tampering during update',
    operation: 'update',
    path: '/studios/uidA/invoices/inv_1',
    actorUid: 'uidA',
    emailVerified: true,
    payload: { createdAt: '1999-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Invalid paymentMethod enum value',
    operation: 'create',
    path: '/studios/uidA/invoices/inv_4',
    actorUid: 'uidA',
    emailVerified: true,
    payload: { id: 'inv_4', ownerUid: 'uidA', paymentMethod: 'Bitcoin' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Cross-tenant list scraping attempt',
    operation: 'list',
    path: '/studios/uidA/invoices',
    actorUid: 'uidB',
    emailVerified: true,
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 13,
    name: 'Non-admin attempting to list own hidden activityLogs',
    operation: 'list',
    path: '/users/uidA/activityLogs',
    actorUid: 'uidA',
    emailVerified: true,
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 14,
    name: 'User attempting to delete own activityLog audit record',
    operation: 'delete',
    path: '/users/uidA/activityLogs/log_1',
    actorUid: 'uidA',
    emailVerified: true,
    expectedResult: 'PERMISSION_DENIED',
  },
];
