# Security Specification — صحيفة الحقيقة الإلكترونية (Al-Haqiqa)

## 1. Data Invariants
1. **Strict PII Isolation**: `/users/{userId}` holds user email and personal reading preferences. Only the authenticated verified owner (`request.auth.uid == userId`) can `get`, `create`, `update`, or `delete` their own document. Collection `list` on `/users` is strictly denied (`false`).
2. **Master Gate on Subcollections**: `/users/{userId}/savedArticles/{articleId}` requires parent `/users/{userId}` to exist and verifies `ownerId == userId == request.auth.uid` and `articleId == {articleId}`.
3. **Verified Identity on All Writes**: Every write operation mandates `request.auth != null && request.auth.token.email_verified == true`.
4. **Immutable Ownership & Timestamps**: `uid`, `ownerId`, `authorId`, `voterId`, `articleId`, `ideaId`, and `createdAt`/`savedAt` can never be mutated after creation. All server timestamps must match `request.time`.
5. **Atomic Upvoting**: Incrementing `votesCount` on `/ideas/{ideaId}` MUST increase by exactly `+1` AND atomically create `/ideas/{ideaId}/votes/{request.auth.uid}` in the same write batch (`existsAfter` + `getAfter`).
6. **Bounded Strings & Arrays + Strict Keys**: Every document enforces `hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update, `.size()` bounds on every string and array, and regex ID guards (`^[a-zA-Z0-9_\-]+$`).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-User PII Read**: Authenticated user B attempts `get /users/userA`. Must return `PERMISSION_DENIED`.
2. **User Directory Scraping**: Authenticated user attempts `list /users`. Must return `PERMISSION_DENIED`.
3. **Unverified Email Write**: User with `email_verified: false` attempts `create /users/{uid}`. Must return `PERMISSION_DENIED`.
4. **Shadow Field Injection (Privilege Escalation)**: User creates `/users/{uid}` with extra field `role: "admin"` or `isAdmin: true`. Must return `PERMISSION_DENIED`.
5. **Identity Spoofing on Comment**: User A attempts to create `/comments/c1` with `authorId: "userB"`. Must return `PERMISSION_DENIED`.
6. **Client Timestamp Forgery**: User creates `/comments/c1` with a backdated `createdAt` instead of `request.time`. Must return `PERMISSION_DENIED`.
7. **Orphaned Subcollection Write**: User attempts to write `/users/{uid}/savedArticles/29242` before `/users/{uid}` exists. Must return `PERMISSION_DENIED`.
8. **ID Poisoning**: User attempts to create `/comments/` with a document ID containing spaces, slashes, or length > 128 chars. Must return `PERMISSION_DENIED`.
9. **Array Overflow (Denial of Wallet)**: User updates `/users/{uid}` with `preferredCategories` containing 15 entries (max 12). Must return `PERMISSION_DENIED`.
10. **Immutable Field Tampering**: User updates `/users/{uid}` attempting to modify `uid` or `createdAt`. Must return `PERMISSION_DENIED`.
11. **Non-Atomic Vote Inflation**: User attempts to update `/ideas/idea1` setting `votesCount: existing + 10` or incrementing by `+1` without creating `/ideas/idea1/votes/{uid}` in the same batch. Must return `PERMISSION_DENIED`.
12. **Unauthorized Comment Deletion**: User B attempts to `delete /comments/c1` authored by User A. Must return `PERMISSION_DENIED`.
