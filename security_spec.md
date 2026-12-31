# Security Spec — HackifyPro Surprise 2027

## 1. Data Invariants
- Every document in `/surprises/{surpriseId}` must have a valid `id` matching `^[a-zA-Z0-9_\-]+$`, a 4-digit `targetYear`, non-empty `recipientName` / `senderName` / `letterBody`, bounded `memories` list (`<= 12`), and server-verified timestamps (`createdAt`, `updatedAt`).
- Only verified admins (`exists(/admins/$(request.auth.uid))` or verified email `nbgamer126@gmail.com` / `hackifypro@gmail.com` / `barelanilesh483@gmail.com` with `email_verified == true`) can create, update, delete, or list surprises, or update `/settings/active`.
- Public visitors can only `get` a specific `/surprises/{surpriseId}` document (via direct QR link) or `/settings/active` — never `list` all surprises and never read `/admins/{userId}`.
- `/admins/{userId}` stores email PII and is strictly restricted to self-read or verified admin read; no unverified user can self-assign admin privileges.

## 2. Dirty Dozen Attack Payloads (must return PERMISSION_DENIED)
1. Unauthenticated `create` on `/surprises/hack-1`.
2. Signed-in non-admin `create` on `/surprises/hack-2`.
3. Signed-in non-admin `update` on `/surprises/existing-1` trying to alter `letterBody`.
4. Signed-in non-admin `delete` on `/surprises/existing-1`.
5. Public `list` query on `/surprises` (scraping all surprises).
6. Shadow field attack: admin `create` with extra field `isSuperUser: true`.
7. Spoofed admin email: token with `email: "hackifypro@gmail.com"` and `email_verified: false`.
8. Oversized ID poisoning: `surpriseId` of 200 characters on `create`/`get`.
9. Oversized payload: `letterBody` exceeding 4000 characters or `memories` list exceeding 12 items.
10. Client-forged timestamp: `createdAt` or `updatedAt` != `request.time`.
11. Immutable field tampering: admin `update` modifying `createdAt` or `ownerId`.
12. Non-admin self-promotion: `create` on `/admins/<uid>` by an unprivileged user.
