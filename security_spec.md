# Security Specification — MovieStream BD Analytics

## 1. Data Invariants
1. `analytics/overview`: Aggregate counters (`totalDownloads`, `uniqueDevices`) must always be non-negative integers. Unauthenticated visitors can only increment counters by `+1` per operation with `updatedAt == request.time`. Arbitrary overwrites or decrements are forbidden except by verified admins.
2. `daily_stats/{dateKey}`: `dateKey` must match `^[0-9]{4}-[0-9]{2}-[0-9]{2}$` and equal the document ID. Unauthenticated updates can only increment `downloads`, `newDevices`, or `activeDevices` by at most `+1` with `updatedAt == request.time`.
3. `release_stats/{releaseId}`: `tag` is immutable after creation (`^v[0-9]+\.[0-9]+\.[0-9]+(-[a-zA-Z0-9._-]+)?$`). Unauthenticated updates can only increment `downloads` by `+1` with `lastDownloadedAt == request.time`.
4. `devices/{deviceId}`: Must contain zero PII (no email, phone, IP, or name). `firstSeenAt` is immutable after creation; `lastSeenAt` must equal `request.time`. `downloadCount` may only increment by `+0` or `+1` per non-admin update.
5. `download_events/{eventId}`: Immutable append-only audit log (`update` and `delete` always denied, zero PII). Requires an existing or atomically created `devices/{deviceId}` document via `existsAfter()`. Public list queries are strictly bounded (`limit <= 20`); single-document `get` is restricted to verified admins.
6. `admins/{uid}`: Read-only to the matching authenticated UID or existing admin; client writes always denied.
7. `app_reviews/{reviewId}`: Publicly readable (`get` and bounded `list` with `limit <= 30`) with zero PII. Anyone can create a valid review (`rating` 1..5, `reviewerName` 2..50 chars, `comment` 5..500 chars, `helpfulCount == 0`, `createdAt == request.time`, and an existing or atomically created `devices/{deviceId}` via `existsAfter()`). Non-admin updates can only increment `helpfulCount` by `+1`; deletes restricted to verified admins.
8. `review_stats/summary`: Aggregate rating summary (`totalReviews`, `ratingSum`, `star1..star5`). Non-admin updates can only increment `totalReviews` by `+1`, `star1..star5` by a single `+1`, and `ratingSum` by the matching star weight (`1..5`) with `updatedAt == request.time`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Counter Inflation (`analytics/overview`)**: Set `totalDownloads: 999999` on update as an unauthenticated user -> MUST FAIL.
2. **Counter Decrement (`analytics/overview`)**: Decrement `totalDownloads` by `-1` -> MUST FAIL.
3. **Ghost Field Injection (`analytics/overview`)**: Include `{ isAdmin: true }` in payload -> MUST FAIL (`hasOnly`).
4. **Timestamp Forgery (`daily_stats/2026-12-12`)**: Send client-forged `updatedAt` != `request.time` -> MUST FAIL.
5. **Path/ID Mismatch (`daily_stats/2026-12-12`)**: Send `dateKey: "2020-01-01"` inside `daily_stats/2026-12-12` -> MUST FAIL.
6. **ID Poisoning (`devices/...`)**: Use a 500-char or invalid-character `deviceId` -> MUST FAIL (`isValidId`).
7. **PII / Shadow Field in Device (`devices/dev_1`)**: Include `email: "victim@example.com"` -> MUST FAIL (`hasOnly`).
8. **Immortal Field Mutation (`devices/dev_1`)**: Change `firstSeenAt` during an update -> MUST FAIL.
9. **Orphaned Download Event (`download_events/evt_1`)**: Create event referencing non-existent `deviceId` -> MUST FAIL (`existsAfter`).
10. **Unbounded Event Log Scraping (`download_events`)**: List `download_events` without `limit <= 20` or `get` individual `download_events/{eventId}` as non-admin -> MUST FAIL.
11. **Unverified Admin Email Spoof (`download_events/evt_1`)**: Authenticate with admin email where `email_verified: false` -> MUST FAIL.
12. **Self-Assigned Admin Privilege (`admins/attacker_uid`)**: Create `{ uid: "attacker_uid", role: "admin" }` -> MUST FAIL.
13. **Out-of-Range Review Rating (`app_reviews/rev_1`)**: Create review with `rating: 99` or `helpfulCount: 500` -> MUST FAIL.
14. **Review Content Tampering (`app_reviews/rev_1`)**: Update `comment` or `rating` on an existing review as non-admin -> MUST FAIL (`affectedKeys().hasOnly(['helpfulCount'])`).
15. **Review Summary Inflation (`review_stats/summary`)**: Increment `star5` by `1` while adding `50` to `ratingSum` -> MUST FAIL.
