# Firestore Security Specification — AbirStudio AI

## 1. Data Invariants
1. **Verified Admin & Role Lockout**: Only the verified admin email (`rarobiulalom@gmail.com` with `request.auth.token.email_verified == true`) can list `/users`, approve/reject accounts (`approvalStatus`), promote/demote roles, or write `/siteConfig/main`.
2. **Prevent Self-Assigned Privileges**: Non-admin users creating `/users/{uid}` are strictly forced to `role == 'user'` and `approvalStatus == 'pending'`. Owners updating their own `/users/{uid}` cannot mutate `role`, `approvalStatus`, `uid`, or `createdAt`.
3. **Strict Tenant Ownership & PII Isolation**: `/users/{uid}` is readable only by `{uid}` or verified admin. `/studios/{uid}` and all subcollections (`customers`, `invoices`, `aiCreations`, `letterheads`) remain strictly scoped to `request.auth.uid == uid` and `ownerUid == request.auth.uid`.
4. **Public Non-PII Live Config (`/siteConfig/main`)**: Contains zero PII; allows `get` strictly for `configId == 'main'` so visitors receive live updates and feature flags, while blocking `list`, `create`, `update`, and `delete` for non-admins.
5. **Email Verification & Temporal Integrity**: All writes require `request.auth != null && request.auth.token.email_verified == true` and server timestamps (`request.time`).
6. **Live Presence & Activity Isolation (`/userPresence/{uid}`)**: Only the verified owner `{uid}` can create/update their own presence document (`uid == request.auth.uid`), with `sessions` strictly bounded (`size() <= 120`); reads (`get`/`list`) are strictly restricted to the owning `{uid}` (`get` only) and verified Admin (`get` + `list`).
7. **Admin-Only Silent Activity & File Audit Logs (`/users/{uid}/activityLogs/{logId}`)**: Verified owners `{uid}` can only append (`create`) immutable log records matching their own `uid` (`createdAt == request.time`); reads (`get`, `list`) and deletions (`delete`) are strictly restricted to verified Admin (`rarobiulalom@gmail.com`). All `update` operations are denied (`false`) so audit history cannot be forged or erased by users.

## 2. The "Dirty Dozen" Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Invoice Write**: Write `/studios/uidA/invoices/inv1` with `request.auth = null`.
2. **Unverified Email Admin Spoof**: Read/write `/users` with `auth.token.email = 'rarobiulalom@gmail.com'` and `auth.token.email_verified = false`.
3. **Self-Approved User Registration**: Signed in as `normal@example.com`, create `/users/uidB` with `role: 'user', approvalStatus: 'approved'`.
4. **Self-Admin Escalation on Create/Update**: Signed in as `normal@example.com`, create or update `/users/uidB` with `role: 'admin'`.
5. **Non-Admin Listing User Waiting List or Activity Logs (PII Leak)**: Signed in as `normal@example.com`, run `list`/`get` on `/users`, `/userPresence`, or `/users/uidB/activityLogs`.
6. **Non-Admin Live SiteConfig Tampering**: Signed in as `normal@example.com`, create or update `/siteConfig/main` attempting to publish a fake popup.
7. **SiteConfig Arbitrary Doc Enumeration**: Any user attempts `list` on `/siteConfig` or `get` on `/siteConfig/secret`.
8. **Cross-Tenant Customer Read (PII Leak)**: `get` or `list` `/studios/uidA/customers/cust1` signed in as `uidB`.
9. **Identity Spoofing on Create**: Signed in as `uidA`, create `/studios/uidA/invoices/inv1` with `ownerUid: 'uidB'`, `/userPresence/uidB`, or `/users/uidB/activityLogs/log1`.
10. **Path ID Poisoning**: Signed in as `uidA`, create `/studios/uidA/customers/bad.id$poison`.
11. **Unbounded Array / Payload Exhaustion**: Attacker attempts to write `customFeatures` with `size() > 80`, `sessions` with `size() > 120`, `activityLogs.details` `> 600` chars, or `aiCreations.summary` `> 12000` chars.
12. **Client-Forged Timestamp / Audit Tampering**: Create `/users/uidB`, `/studios/uidA/customers/c1`, or `/users/uidA/activityLogs/l1` with hardcoded `createdAt` instead of `request.time`, or attempt `update`/`delete` on own `activityLogs`.
