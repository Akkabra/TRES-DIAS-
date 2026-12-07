# Security Specification — 一日三秋

## 1. Data Invariants
1. **Strict Pair Isolation**: An `Invitation` document (`invitations/{invitationId}`) is readable only by its `organizerId` and its linked `invitedUserId`. Modifying URL parameters cannot leak any other invitation.
2. **Role Separation (Organizer vs. Guest)**:
   - Only `invitedUserId` (and never `organizerId`) can transition `invitations/{invitationId}.status` from `'pending'` to `'accepted'` or `'declined'`.
   - `organizerId` and `invitedUserId` are immutable once established.
3. **Voluntary Code-Based Linking**: A guest can only bind `invitedUserId` to an invitation by possessing a valid, unclaimed `linkCodes/{code}` and atomically marking `claimedBy == request.auth.uid` in the same batch (`getAfter`).
4. **Planning Gate**: A `Plan` (`plans/{planId}`) can only be created or updated by the `organizerId` when the parent `Invitation` has `status == 'accepted'`.
5. **Letter Visibility Gate**: The linked guest can read `plans/{planId}` ONLY after `status == 'sent'` and `sentAt != null`.
6. **PII Isolation**: User emails and FCM notification tokens live in `users/{userId}/private/info`, strictly accessible only by `request.auth.uid == userId`.
7. **Temporal & Schema Integrity**: Every `createdAt`, `updatedAt`, `acceptedAt`, `declinedAt`, `sentAt`, and `completedAt` timestamp must equal `request.time`. All strings enforce strict `size()` limits, and all keys are allowlisted via `keys().hasAll(...)`, `keys().hasOnly(...)`, and `affectedKeys().hasOnly(...)`.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Organizer Self-Acceptance**: Organizer sends `{ status: 'accepted', acceptedAt: serverTimestamp(), updatedAt: serverTimestamp() }` on `invitations/{id}` -> Denied (`request.auth.uid == existing().invitedUserId` fails).
2. **Unlinked Guest Acceptance**: Third-party user tries to update `invitations/{id}` status to `'accepted'` without claiming `linkCode` -> Denied.
3. **URL ID Enumeration / Cross-Invitation Read**: Authenticated third-party user calls `getDoc(doc(db, 'invitations', otherId))` -> Denied.
4. **Premature Plan Creation**: Organizer creates `plans/{id}` while `invitations/{id}.status == 'pending'` or `'declined'` -> Denied.
5. **Guest Reads Draft Plan**: Linked guest attempts `getDoc(doc(db, 'plans', id))` while `plan.status == 'draft'` -> Denied.
6. **Guest Modifies Plan**: Linked guest attempts to create or update `plans/{id}` -> Denied.
7. **Shadow Field Injection**: User writes `{ ..., isAdmin: true }` or `{ ..., role: 'organizer' }` to `users/{uid}` or `invitations/{id}` -> Denied by `keys().hasOnly(...)` / `affectedKeys().hasOnly(...)`.
8. **Unverified Email Spoofing**: User with `email_verified: false` attempts write operation -> Denied by `isVerifiedUser()`.
9. **Resource Exhaustion / ID Poisoning**: User creates document with 2KB ID or 50KB string field -> Denied by `isValidId()` and `.size()` limits.
10. **Forged Timestamp**: Client sends backdated `createdAt` or `acceptedAt` instead of `serverTimestamp()` -> Denied by `== request.time`.
11. **Re-claiming Used Link Code**: Third-party user attempts to claim `linkCodes/{code}` when `claimedBy != null` -> Denied.
12. **PII Scraping**: User attempts `getDoc(doc(db, 'users', otherUid, 'private', 'info'))` or `getDocs(collection(db, 'users'))` -> Denied.
