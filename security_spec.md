# Security Specification & Payload-First TDD for Google Labs OS Shell

## 1. Data Invariants
1. **User Profile Invariant**: A user document at `/users/{userId}` can only be read or written by the authenticated owner whose UID strictly matches `{userId}` (`request.auth.uid == userId`). Users cannot modify someone else's profile.
2. **Identity Integrity**: For all documents in subcollections `/users/{userId}/files/{fileId}`, `/users/{userId}/miniapp_snapshots/{snapshotId}`, and `/users/{userId}/notes/{noteId}`, writes must be authored by `{userId}`, `{userId}` must match `request.auth.uid` with a verified email, and parent `/users/{userId}` must exist.
3. **Temporal Invariant**: Creation timestamps (`createdAt`) must equal `request.time`. Modification timestamps (`updatedAt`) on updates must equal `request.time`. Client-forged timestamps are rejected.
4. **Immutability of IDs and Ownership**: `id`, `ownerId` (or `authorId`), and document IDs cannot be altered during updates.
5. **String & Boundary Limits**: File names must not exceed 256 characters. File contents must not exceed 512KB. Note titles must not exceed 256 characters and note bodies 32KB. Version strings must not exceed 32 characters. Document IDs must be alphanumeric strings up to 128 characters.
6. **No Blanket Access**: Global catch-all rule denies all unhandled routes (`match /{document=**} { allow read, write: if false; }`).

---

## 2. The "Dirty Dozen" Malicious Payloads

1. **Payload 1: Identity Spoofing (Foreign User Profile Creation)**
   - Attempt: Attacker creates `/users/victim_user_123` with `id: "victim_user_123"`, but authenticated as `attacker_uid`.
   - Expected Result: `PERMISSION_DENIED` (auth.uid != userId).

2. **Payload 2: Profile Ghost Field Injection**
   - Attempt: Writing to `/users/{userId}` with `{ id, email, createdAt, updatedAt, isAdmin: true, role: "superuser" }`.
   - Expected Result: `PERMISSION_DENIED` (strict keys check fails).

3. **Payload 3: Client Timestamp Forgery on File Create**
   - Attempt: Creating `/users/{userId}/files/{fileId}` with `createdAt: "1999-01-01T00:00:00Z"`.
   - Expected Result: `PERMISSION_DENIED` (`incoming().createdAt != request.time`).

4. **Payload 4: Owner ID Tampering on File Update**
   - Attempt: Updating a file and changing `ownerId: "attacker_uid"` to hijack ownership.
   - Expected Result: `PERMISSION_DENIED` (`incoming().ownerId == existing().ownerId` check fails).

5. **Payload 5: Document ID Poisoning (Path Injection)**
   - Attempt: Targeting ID `/users/{userId}/files/..%2F..%2Fsystem_manifest` or string > 128 chars.
   - Expected Result: `PERMISSION_DENIED` (`isValidId()` regex and size check fail).

6. **Payload 6: Content Size Exhaustion Attack (Denial of Wallet)**
   - Attempt: Uploading `content` exceeding 524,288 characters (e.g. 10MB junk payload).
   - Expected Result: `PERMISSION_DENIED` (`incoming().content.size() <= 524288` fails).

7. **Payload 7: Unauthenticated Read Access**
   - Attempt: Querying `/users/{userId}` or `/users/{userId}/files` without auth headers (`request.auth == null`).
   - Expected Result: `PERMISSION_DENIED`.

8. **Payload 8: Cross-User List Query Scraping**
   - Attempt: Authenticated user `user_A` runs collection group or list query on `user_B`'s files.
   - Expected Result: `PERMISSION_DENIED` (`request.auth.uid == userId` check fails).

9. **Payload 9: Snapshot Author ID Spoofing**
   - Attempt: Creating `/users/{userId}/miniapp_snapshots/{snapshotId}` with `authorId: "google_admin"`.
   - Expected Result: `PERMISSION_DENIED` (`authorId != request.auth.uid`).

10. **Payload 10: Missing Required Fields (Schema Bypass)**
    - Attempt: Creating `/users/{userId}/files/{fileId}` without `name` or `extension`.
    - Expected Result: `PERMISSION_DENIED` (`data.keys().hasAll(...)` fails).

11. **Payload 11: Immutable Field Mutation on Profile**
    - Attempt: Updating `/users/{userId}` and altering `createdAt`.
    - Expected Result: `PERMISSION_DENIED` (`incoming().createdAt == existing().createdAt` fails).

12. **Payload 12: Directory Traversal on Document IDs**
    - Attempt: Document ID containing slashes or illegal characters like `p1#$$%*()`.
    - Expected Result: `PERMISSION_DENIED` (`isValidId` pattern match fails).
