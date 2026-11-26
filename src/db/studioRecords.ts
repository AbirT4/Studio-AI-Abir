import { and, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { studioInvoices, studioRecords, users } from './schema.ts';
import { getOrCreateUser } from './users.ts';

export async function listUserStudioRecords(uid: string) {
  try {
    return await db
      .select({
        id: studioRecords.id,
        recordType: studioRecords.recordType,
        title: studioRecords.title,
        model: studioRecords.model,
        prompt: studioRecords.prompt,
        resultText: studioRecords.resultText,
        metadataJson: studioRecords.metadataJson,
        createdAt: studioRecords.createdAt,
      })
      .from(studioRecords)
      .innerJoin(users, eq(studioRecords.userId, users.id))
      .where(eq(users.uid, uid))
      .orderBy(desc(studioRecords.createdAt))
      .limit(50);
  } catch (error) {
    console.error('Database query failed in listUserStudioRecords:', error);
    throw new Error('Failed to load studio history.', { cause: error });
  }
}

export async function createUserStudioRecord(params: {
  uid: string;
  email: string;
  displayName?: string;
  recordType: string;
  title: string;
  model: string;
  prompt: string;
  resultText: string;
  metadataJson?: string;
}) {
  try {
    const user = await getOrCreateUser(
      params.uid,
      params.email,
      params.displayName || ''
    );
    const inserted = await db
      .insert(studioRecords)
      .values({
        userId: user.id,
        recordType: params.recordType.slice(0, 32),
        title: params.title.slice(0, 160),
        model: params.model.slice(0, 80),
        prompt: params.prompt.slice(0, 4000),
        resultText: params.resultText.slice(0, 12000),
        metadataJson: (params.metadataJson || '{}').slice(0, 4000),
      })
      .returning();
    return inserted[0];
  } catch (error) {
    console.error('Database query failed in createUserStudioRecord:', error);
    throw new Error('Failed to save studio record.', { cause: error });
  }
}

export async function deleteUserStudioRecord(uid: string, recordId: number) {
  try {
    const userRows = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    const user = userRows[0];
    if (!user) return false;
    const deleted = await db
      .delete(studioRecords)
      .where(and(eq(studioRecords.id, recordId), eq(studioRecords.userId, user.id)))
      .returning({ id: studioRecords.id });
    return deleted.length > 0;
  } catch (error) {
    console.error('Database query failed in deleteUserStudioRecord:', error);
    throw new Error('Failed to delete studio record.', { cause: error });
  }
}

export async function upsertUserInvoiceSql(params: {
  uid: string;
  email: string;
  displayName?: string;
  externalId: string;
  invoiceNo: string;
  customerName: string;
  customerPhone: string;
  total: number;
  paid: number;
  due: number;
  paymentMethod: string;
}) {
  try {
    const user = await getOrCreateUser(
      params.uid,
      params.email,
      params.displayName || ''
    );
    const existing = await db
      .select({ id: studioInvoices.id })
      .from(studioInvoices)
      .where(
        and(
          eq(studioInvoices.userId, user.id),
          eq(studioInvoices.externalId, params.externalId)
        )
      )
      .limit(1);

    if (existing.length > 0) {
      const updated = await db
        .update(studioInvoices)
        .set({
          customerName: params.customerName.slice(0, 140),
          customerPhone: params.customerPhone.slice(0, 40),
          total: Math.round(params.total),
          paid: Math.round(params.paid),
          due: Math.round(params.due),
          paymentMethod: params.paymentMethod.slice(0, 24),
        })
        .where(eq(studioInvoices.id, existing[0].id))
        .returning();
      return updated[0];
    }

    const inserted = await db
      .insert(studioInvoices)
      .values({
        userId: user.id,
        externalId: params.externalId.slice(0, 128),
        invoiceNo: params.invoiceNo.slice(0, 40),
        customerName: params.customerName.slice(0, 140),
        customerPhone: params.customerPhone.slice(0, 40),
        total: Math.round(params.total),
        paid: Math.round(params.paid),
        due: Math.round(params.due),
        paymentMethod: params.paymentMethod.slice(0, 24),
      })
      .returning();
    return inserted[0];
  } catch (error) {
    console.error('Database query failed in upsertUserInvoiceSql:', error);
    throw new Error('Failed to persist invoice record.', { cause: error });
  }
}
