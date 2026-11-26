import { relations } from 'drizzle-orm';
import { integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const studioRecords = pgTable('studio_records', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  recordType: text('record_type').notNull(), // 'image' | 'video' | 'chat' | 'transcribe' | 'search'
  title: text('title').notNull(),
  model: text('model').notNull(),
  prompt: text('prompt').default('').notNull(),
  resultText: text('result_text').default('').notNull(),
  metadataJson: text('metadata_json').default('{}').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const studioInvoices = pgTable('studio_invoices', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  externalId: text('external_id').notNull(),
  invoiceNo: text('invoice_no').notNull(),
  customerName: text('customer_name').notNull(),
  customerPhone: text('customer_phone').default('').notNull(),
  total: integer('total').notNull(),
  paid: integer('paid').notNull(),
  due: integer('due').notNull(),
  paymentMethod: text('payment_method').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  studioRecords: many(studioRecords),
  studioInvoices: many(studioInvoices),
}));

export const studioRecordsRelations = relations(studioRecords, ({ one }) => ({
  author: one(users, {
    fields: [studioRecords.userId],
    references: [users.id],
  }),
}));

export const studioInvoicesRelations = relations(studioInvoices, ({ one }) => ({
  owner: one(users, {
    fields: [studioInvoices.userId],
    references: [users.id],
  }),
}));
