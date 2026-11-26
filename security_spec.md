# Firestore Security Specification — AbirStudio AI

## 1. Data Invariants
1. **Strict Tenant Ownership & PII Isolation**: Every user profile (`/users/{uid}`), studio workspace (`/studios/{uid}`), customer record (`/studios/{uid}/customers/{customerId}`), invoice (`/studios/{uid}/invoices/{invoiceId}`), and AI creation record (`/studios/{uid}/aiCreations/{creationId}`) is strictly scoped to `request.auth.uid == uid` and `ownerUid == request.auth.uid`. Blanket `isSignedIn()` reads or cross-tenant reads are forbidden.
2. **Email Verification Gate**: All writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **Path ID & Payload Exhaustion Guard**: Document IDs must match `^[a-zA-Z0-9_-]+$` and stay within `<= 128` characters. Every string field has strict `.size()` upper bounds, and invoice `items` arrays are bounded to `1..50` elements.
4. **Anti-Update-Gap & Immutable Fields**: `ownerUid`, `uid`, `id`, and `createdAt` cannot be mutated after creation. Every update must pass `isValid[Entity](incoming())` AND `incoming().diff(existing()).affectedKeys().hasOnly(...)`.
5. **Temporal Integrity**: `createdAt` on create and `updatedAt` on create/update must equal server `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Invoice Write**: Write `/studios/uidA/invoices/inv1` with `request.auth = null`.
2. **Unverified Email Spoof**: Write `/users/uidA` with `auth.uid = 'uidA'` and `auth.token.email_verified = false`.
3. **Cross-Tenant Customer Read (PII Leak)**: `get` or `list` `/studios/uidA/customers/cust1` signed in as `uidB`.
4. **Identity Spoofing on Create**: Signed in as `uidA`, create `/studios/uidA/invoices/inv1` with `ownerUid: 'uidB'`.
5. **Ghost / Shadow Field Injection**: Signed in as `uidA`, create `/users/uidA` with extra field `isAdmin: true` or `role: 'admin'`.
6. **ID Poisoning**: Signed in as `uidA`, create `/studios/uidA/customers/bad.id/or_huge_string...` (invalid characters or `>128` chars).
7. **Unbounded Array / Type Poisoning**: Signed in as `uidA`, create `/studios/uidA/invoices/inv1` with `items: []` or `items.size() > 50` or `items[0]` not a map.
8. **String Size Exhaustion (Denial of Wallet)**: Signed in as `uidA`, create `/studios/uidA/aiCreations/c1` with 50KB `prompt` or `>12000` char `summary`.
9. **Client-Forged Timestamp**: Signed in as `uidA`, create `/studios/uidA/customers/c1` with `createdAt: '2020-01-01T00:00:00Z'` instead of `request.time`.
10. **Immutable Field Tampering on Update**: Signed in as `uidA`, update `/studios/uidA/invoices/inv1` attempting to modify `createdAt` or `ownerUid`.
11. **Invalid Payment Method Enum**: Signed in as `uidA`, create `/studios/uidA/invoices/inv1` with `paymentMethod: 'Crypto'`.
12. **Unfiltered / Unscoped List Query**: Signed in as `uidB`, run `list` on `/studios/uidA/invoices` without owning `uidA` (blocked by both path `uid == request.auth.uid` and `resource.data.ownerUid == request.auth.uid`).
