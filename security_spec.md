# Security Specification — Miqyas Architecture Platform

## 1. Data Invariants
1. **Identity Integrity**: Every user-created document (`CadBlock`, `StudentProject`, `ProjectComment`, `InteractionMark`, `UserProfile`, `UserPrivate`) MUST set `authorId`/`uid`/`userId == request.auth.uid` on creation and preserve it as immutable on update.
2. **Email Verification Gate**: All mutating operations (`create`, `update`, `delete`) require `request.auth != null && request.auth.token.email_verified == true`.
3. **No PII Exposure**: Email addresses live strictly under `/users/{userId}/private/{docId}` readable only by the owner (`request.auth.uid == userId`). Public profiles and project cards contain zero PII.
4. **Master Gate & Atomicity**: Subcollection interactions (`likes`, `bookmarks`, `comments`) verify parent existence via `exists(...)`. Likes and bookmarks enforce synchronous batch counter updates via `existsAfter(...)`.
5. **Bounded Sizes & Strict Keys**: Every string has an explicit `.size()` ceiling matching `firebase-blueprint.json`, every array is bounded (`<= 6`), and every `create`/`update` enforces `hasOnly(...)` / `affectedKeys().hasOnly(...)`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Identity Spoofing on Project**: Create `/projects/p1` with `authorId: "other-student-uid"`. -> `PERMISSION_DENIED`.
2. **Shadow Field Injection**: Create `/blocks/b1` adding `"isVerified": true` or `"featured": true`. -> `PERMISSION_DENIED`.
3. **Unverified Email Bypass**: Admin or standard write with `email_verified: false`. -> `PERMISSION_DENIED`.
4. **ID Poisoning**: Create `/projects/long_invalid$id_with_spaces` or >128 chars. -> `PERMISSION_DENIED`.
5. **1MB String Exhaustion**: Create `/projects/p2` with `concept` > 800 chars or `title` > 140 chars. -> `PERMISSION_DENIED`.
6. **Unbounded Array Attack**: Create `/projects/p3` with `softwareUsed` containing 15 elements or non-string element `[123]`. -> `PERMISSION_DENIED`.
7. **PII Snooping**: Authenticated Student A reads `/users/student-b-uid/private/info`. -> `PERMISSION_DENIED`.
8. **Counter Tampering without Subcollection**: Update `/projects/p1` setting `likesCount: 9999` without creating `/projects/p1/likes/{uid}`. -> `PERMISSION_DENIED`.
9. **Immortal Field Tampering**: Update `/blocks/b1` altering `createdAt` or `authorId`. -> `PERMISSION_DENIED`.
10. **Client Timestamp Forgery**: Create `/projects/p4` with backdated `createdAt`. -> `PERMISSION_DENIED`.
11. **Orphaned Comment Write**: Create comment under non-existent `/projects/missing-id/comments/c1`. -> `PERMISSION_DENIED`.
12. **Blanket Query Scraping**: List `/users/{uid}/private` or `/projects` without `visibility == 'public'` constraint. -> `PERMISSION_DENIED`.
