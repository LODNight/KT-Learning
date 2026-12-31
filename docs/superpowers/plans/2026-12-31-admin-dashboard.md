# Admin Dashboard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a client-side Admin Dashboard (`/admin`, `/admin/levels`, `/admin/users`, `/admin/users/[uid]`) with lightweight learner telemetry, Firebase custom-claim authorization, and strict Firestore rules so admins can track learner progress and spot stuck levels across all 10 chapters.

**Architecture:** Extend `ItemProgress` with optional telemetry fields flushed on level completion or page leave (never on every Run click), store `email` on private `users/{uid}` only, and gate admin reads via `request.auth.token.admin == true` in `firestore.rules`. Admin pages load all data in 2 Firestore queries (`users` + `collectionGroup('progress')`) cached in `/admin/layout.tsx`, and compute all metrics/filters in pure TypeScript (`src/lib/adminAnalytics.ts`).

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript, Tailwind CSS v4, Zustand, Firebase Client SDK v11 (`firebase/auth`, `firebase/firestore`), Vitest + React Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-31-admin-dashboard-design.md`

## Global Constraints

- Target scale: under ~500 signed-in learners; client-side aggregation only, no server API routes or Cloud Functions, no `firebase-admin` dependency added to `package.json`.
- Zero chart libraries added; use existing Tailwind CSS tokens (`--bg-surface`, `--bg-elevated`, `--border-subtle`, `--text-ink`, `--accent-*`).
- Backward-compatible with existing `users/{uid}` and `users/{uid}/progress/{itemId}` documents that lack `email` or telemetry fields.
- Never write `email` or any PII into `leaderboard/{uid}`.
- All `firestore.rules` modifications MUST be authored by the `firestore-rules-author` specialist subagent.
- Never trigger admin Firestore queries before confirming `user?.isAdmin === true`.

## Review Focus

1. **Legacy progress docs without telemetry fields:** Docs written before this release have no `attempts`, `failedAttempts`, `hintsUsed`, `firstOpenedAt`, `lastOpenedAt`, or `lastError`. Averages (`avgFailedAttempts`, `avgHintsUsed`) must ignore legacy docs rather than treating them as `0` or producing `NaN`. (Pinned in Task 1 & Task 4)
2. **Failed attempt spam / offline flush:** Clicking Run repeatedly on a failing solution must not trigger Firestore writes on every click; telemetry must accumulate locally and flush on pass, unmount, or `visibilitychange` (`hidden`), keeping failed IDs in `pendingSyncIds` for retry. (Pinned in Task 2)
3. **Invariant violations on merge or untrusted localStorage:** Corrupted localStorage or partial sync where `failedAttempts > attempts` or `lastError.length > 300` must be sanitized before reaching Firestore rules. (Pinned in Task 1)
4. **Non-admin accessing `/admin` directly:** Visiting `/admin` while logged out or logged in as a regular learner must render the Vietnamese access-denied state and fire zero admin Firestore queries. (Pinned in Task 5 & Task 6)
5. **Unknown `itemId` in Firestore progress:** If a progress doc references an `itemId` not present in static `LESSONS`/`LEVELS` (e.g., future challenge or renamed ID), `adminAnalytics.ts` must not crash or create `undefined` rows. (Pinned in Task 4)

---

### Task 1: Progress Telemetry Schema, Sanitization & Merge

**Files:**
- Modify: `src/types/progress.ts:1-35`
- Modify: `src/lib/progressUtils.ts:1-145`
- Test: `tests/store/progressMerge.test.ts`

**Interfaces:**
- Produces in `src/types/progress.ts`:
  - `ItemProgress` extended with optional fields: `attempts?: number`, `failedAttempts?: number`, `hintsUsed?: number`, `firstOpenedAt?: number`, `lastOpenedAt?: number`, `lastError?: string | null`.
  - `UserProfile` extended with optional client-only `isAdmin?: boolean`.
- Produces in `src/lib/progressUtils.ts`:
  - `sanitizeItemProgress(raw: unknown): ItemProgress | null` (validates and clamps optional telemetry fields: `attempts` `0..10000`, `failedAttempts` `0..attempts`, `hintsUsed` `0..20`, `firstOpenedAt`/`lastOpenedAt` positive int, `lastError` trimmed `<= 300` chars or `null`; drops level-only counters if `type === 'lesson'`).
  - `mergeProgressMaps(local: UserProgressMap, remote: UserProgressMap): UserProgressMap` (merges `attempts`/`failedAttempts`/`hintsUsed` via `Math.max` with `failedAttempts <= attempts`, `firstOpenedAt` via positive `Math.min`, `lastOpenedAt` via `Math.max`, `lastError` from newer `updatedAt` or `null` if newer is completed).

- [ ] **Step 1: Write failing tests in `tests/store/progressMerge.test.ts`**

Add tests for:
- `sanitizeItemProgress` preserves legacy items with no telemetry fields (all optional fields omitted).
- `sanitizeItemProgress` clamps `failedAttempts` to `attempts`, caps `hintsUsed` at 20, truncates `lastError` to 300 chars, and strips `attempts`/`failedAttempts`/`hintsUsed`/`lastError` from `type: 'lesson'`.
- `mergeProgressMaps` merges telemetry across local and remote (`max` counters, earliest positive `firstOpenedAt`, latest `lastOpenedAt`, `lastError` from newer `updatedAt`, and clears `lastError` when the newer record has `completed: true` with `lastError: null`).

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/store/progressMerge.test.ts`
Expected: FAIL on new telemetry assertions.

- [ ] **Step 3: Update `src/types/progress.ts` and `src/lib/progressUtils.ts`**

Add the optional fields to `ItemProgress` and `UserProfile` in `src/types/progress.ts`. Implement telemetry sanitization in `sanitizeItemProgress` and telemetry merge rules in `mergeProgressItems` inside `src/lib/progressUtils.ts`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/store/progressMerge.test.ts tests/types/contracts.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/types/progress.ts src/lib/progressUtils.ts tests/store/progressMerge.test.ts
git commit -m "feat(progress): add optional telemetry fields with sanitization and merge"
```

---

### Task 2: Store Telemetry Actions, Deferred Flush & Auth Admin Claim

**Files:**
- Modify: `src/store/useProgressStore.ts:1-220`
- Modify: `src/lib/firebase/progressSync.ts:50-130`
- Modify: `src/lib/firebase/auth.ts:1-110`
- Modify: `src/components/workspaces/PlayWorkspace.tsx:120-260`
- Modify: `src/components/workspaces/LearnWorkspace.tsx:120-220`
- Create: `tests/store/progressTelemetry.test.ts`

**Interfaces:**
- Consumes: `ItemProgress`, `UserProfile`, `sanitizeItemProgress` from Task 1.
- Produces in `src/store/useProgressStore.ts`:
  - `markItemOpened(itemId: string, type: 'lesson' | 'level'): void` (updates `firstOpenedAt`/`lastOpenedAt` locally and adds `itemId` to `pendingSyncIds`, does NOT trigger immediate cloud sync).
  - `recordLevelAttempt(levelId: string, passed: boolean, errorMessage: string | null): void` (increments `attempts`, increments `failedAttempts` when `!passed`, sets `lastError` to `passed ? null : errorMessage?.slice(0, 300) ?? null`, updates `updatedAt`, adds `levelId` to `pendingSyncIds`, does NOT trigger immediate cloud sync).
  - `recordHintUsed(levelId: string, revealedCount: number): void` (sets `hintsUsed = Math.max(existing ?? 0, revealedCount)`, adds `levelId` to `pendingSyncIds`, does NOT trigger immediate cloud sync).
  - `flushPendingSync(): Promise<void>` (if `pendingSyncIds.size > 0` and user signed in, syncs only `Array.from(pendingSyncIds)`).
  - `recordLevelResult(levelId, stars, code)` preserves existing telemetry fields, sets `lastError: null` when `earnedStars > 0`, and flushes immediately.
- Produces in `src/lib/firebase/auth.ts`:
  - `resolveUserProfile(user: User, overrideDisplayName?: string): Promise<UserProfile>` calling `user.getIdTokenResult()` to set `isAdmin: Boolean(tokenResult.claims.admin)` (falls back to `false` if token fetch fails).
- Produces in `src/lib/firebase/progressSync.ts`:
  - `syncProgressToCloud` accepts `profile: Pick<UserProfile, 'displayName' | 'photoURL' | 'email'>`, writes sanitized `email` (`<= 254` chars or `null`) to `users/{uid}` ONLY (never `leaderboard/{uid}`), and writes defined optional telemetry fields to `users/{uid}/progress/{itemId}`.

- [ ] **Step 1: Write failing tests in `tests/store/progressTelemetry.test.ts`**

Test:
- `markItemOpened` sets `firstOpenedAt` once and updates `lastOpenedAt` on subsequent opens without calling `syncProgressToCloud`.
- `recordLevelAttempt` increments `attempts` and `failedAttempts` on failure, stores truncated `lastError`, does NOT call `syncProgressToCloud`; calling `flushPendingSync()` syncs the accumulated item once.
- `recordHintUsed` tracks max `hintsUsed` without calling `syncProgressToCloud`.
- `recordLevelResult` with `stars > 0` preserves `attempts`/`failedAttempts`/`hintsUsed`, clears `lastError` to `null`, and syncs immediately.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/store/progressTelemetry.test.ts`
Expected: FAIL because new store actions do not exist yet.

- [ ] **Step 3: Implement store actions, `progressSync.ts` email/telemetry writes, `auth.ts` admin claim resolution, and workspace hooks**

1. Update `src/store/useProgressStore.ts` with `markItemOpened`, `recordLevelAttempt`, `recordHintUsed`, `flushPendingSync`, and pass `email: user.email ?? null` into `syncProgressToCloud`.
2. Update `src/lib/firebase/progressSync.ts` to write `email` to `users/{uid}` (never `leaderboard/{uid}`) and include defined telemetry fields in progress payloads.
3. Update `src/lib/firebase/auth.ts` so `signInWithGoogle`, `signInWithEmail`, `signUpWithEmail`, and `subscribeAuthState` resolve `isAdmin` via `getIdTokenResult()`.
4. In `src/components/workspaces/PlayWorkspace.tsx`:
   - Call `markItemOpened(level.id, 'level')` on mount / `level.id` change.
   - In `handleRun`: compute `const errMsg = result.error?.messageVi ?? (evalResult.passed ? null : evalResult.reasonsVi[0] ?? null);` and call `recordLevelAttempt(level.id, evalResult.passed, errMsg)`.
   - In `handleRevealNextHint`: call `recordHintUsed(level.id, nextCount)`.
   - Add `useEffect` cleanup + `visibilitychange` listener (`document.visibilityState === 'hidden'`) calling `void flushPendingSync()`.
5. In `src/components/workspaces/LearnWorkspace.tsx`:
   - Call `markItemOpened(lesson.id, 'lesson')` on mount / `lesson.id` change and flush on unmount / `visibilitychange`.

- [ ] **Step 4: Run tests and typecheck**

Run: `npx vitest run tests/store/progressTelemetry.test.ts tests/store/progressMerge.test.ts tests/components/workspaces/workspaces.test.tsx && npm run typecheck`
Expected: PASS and 0 TypeScript errors.

- [ ] **Step 5: Commit**

```bash
git add src/store/useProgressStore.ts src/lib/firebase/progressSync.ts src/lib/firebase/auth.ts src/components/workspaces/PlayWorkspace.tsx src/components/workspaces/LearnWorkspace.tsx tests/store/progressTelemetry.test.ts
git commit -m "feat(telemetry): track level attempts, hints, errors with deferred sync and admin claim"
```

---

### Task 3: Firestore Security Rules & Local Admin Claim Script

**Files:**
- Modify: `firestore.rules` (via `firestore-rules-author` subagent)
- Create: `scripts/set-admin.mjs`

**Interfaces:**
- Produces in `firestore.rules`:
  - `isAdmin()` helper checking `isSignedIn() && request.auth.token.admin == true`.
  - `users/{uid}`: `allow read: if isOwner(uid) || isAdmin()`, optional `email` (`null` or string `<= 254`).
  - `users/{uid}/progress/{itemId}`: `allow read: if isOwner(uid) || isAdmin()`, optional telemetry fields (`attempts` int `0..10000`, `failedAttempts` int `0..10000` & `<= attempts`, `hintsUsed` int `0..20`, `firstOpenedAt`/`lastOpenedAt` positive timestamp/int, `lastError` `null` or string `<= 300`; level-only telemetry restricted when `type == 'lesson'`).
  - `match /{path=**}/progress/{itemId} { allow read: if isAdmin(); }` for `collectionGroup('progress')`.
  - `leaderboard/{uid}`: unchanged (strictly NO `email` or PII).
- Produces in `scripts/set-admin.mjs`:
  - CLI usage: `GOOGLE_APPLICATION_CREDENTIALS=/path/to/key.json node scripts/set-admin.mjs <email> [--revoke]`.

- [ ] **Step 1: Delegate `firestore.rules` update to `firestore-rules-author` subagent**

Invoke `firestore-rules-author` with the exact schema & access requirements above and wait for completion.

- [ ] **Step 2: Create `scripts/set-admin.mjs`**

Write a small standalone ES module script using `firebase-admin/app` and `firebase-admin/auth` (with clear error message if `GOOGLE_APPLICATION_CREDENTIALS` is missing or `firebase-admin` needs to be invoked via `npx -p firebase-admin node scripts/set-admin.mjs ...`), supporting `--revoke`, and reminding the operator to sign out and back in to refresh their ID token.

- [ ] **Step 3: Verify script syntax & rules review**

Run: `node --check scripts/set-admin.mjs`
Expected: Exit code 0. Verify `firestore.rules` preserves `leaderboard` PII-free and has `collectionGroup` admin read rule.

- [ ] **Step 4: Commit**

```bash
git add firestore.rules scripts/set-admin.mjs
git commit -m "feat(security): allow admin reads, telemetry fields in firestore rules, and add claim script"
```

---

### Task 4: Pure Admin Analytics Engine

**Files:**
- Create: `src/lib/adminAnalytics.ts`
- Create: `tests/lib/adminAnalytics.test.ts`

**Interfaces:**
- Consumes: `ItemProgress` from `src/types/progress.ts`; `CHAPTERS`, `LESSONS`, `LEVELS` from `src/content/index.ts`.
- Produces in `src/lib/adminAnalytics.ts`:
  - `export type TimeRange = '7d' | '30d' | 'all';`
  - `export interface AdminUserRecord { uid: string; displayName: string; email: string | null; photoURL: string | null; createdAt: number; updatedAt: number; }`
  - `export interface AdminProgressRecord extends ItemProgress { uid: string; }`
  - `export interface ChapterOverviewStat { chapterId: string; order: number; title: string; activeUsers: number; completedUsers: number; avgCompletionRate: number; }`
  - `export interface OverviewStats { totalUsers: number; activeUsers7d: number; totalCompletedLevels: number; avgStarsPerUser: number; chapterStats: ChapterOverviewStat[]; }`
  - `export interface LevelAnalyticsRow { itemId: string; title: string; chapterId: string; chapterOrder: number; type: 'lesson' | 'level'; openedCount: number; completedCount: number; passRate: number | null; avgFailedAttempts: number | null; avgHintsUsed: number | null; topError: string | null; stuckScore: number; }`
  - `export interface UserSummaryRow { uid: string; displayName: string; email: string | null; totalStars: number; completedLevels: number; completedLessons: number; lastActiveAt: number; createdAt: number; }`
  - `export interface UserDetailData { user: AdminUserRecord; totalStars: number; completedLevels: number; completedLessons: number; progressByItemId: Record<string, AdminProgressRecord>; }`
  - `export function computeOverviewStats(users: AdminUserRecord[], progress: AdminProgressRecord[], nowMs?: number): OverviewStats`
  - `export function computeLevelStats(progress: AdminProgressRecord[], filters: { timeRange: TimeRange; chapterId?: string; type?: 'all' | 'level' | 'lesson' }, nowMs?: number): LevelAnalyticsRow[]`
  - `export function computeUserSummaries(users: AdminUserRecord[], progress: AdminProgressRecord[]): UserSummaryRow[]`
  - `export function computeUserDetail(uid: string, users: AdminUserRecord[], progress: AdminProgressRecord[]): UserDetailData | null`

- [ ] **Step 1: Write failing tests in `tests/lib/adminAnalytics.test.ts`**

Test:
- Empty `users` and `progress` return zeros, empty `topError`, `passRate: null`, no `NaN`.
- `computeOverviewStats` counts `activeUsers7d` using both `user.updatedAt` and progress `updatedAt`/`lastOpenedAt` against `nowMs - 7 * 86400_000`.
- `computeLevelStats` ignores legacy progress docs without `attempts` when computing `avgFailedAttempts` and `avgHintsUsed`, ranks stuck levels (`openedCount > 0`, lower `passRate`, higher `avgFailedAttempts`) above easy levels and places unopened levels last.
- `computeLevelStats` filters by `7d` / `30d` / `all`, `chapterId`, and `type`, picks most frequent `lastError` among uncompleted records, and safely ignores unknown `itemId`s.
- `computeUserSummaries` and `computeUserDetail` compute per-user totals and return `null` for missing `uid`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/lib/adminAnalytics.test.ts`
Expected: FAIL because `src/lib/adminAnalytics.ts` does not exist yet.

- [ ] **Step 3: Implement `src/lib/adminAnalytics.ts`**

Implement the pure functions matching the exact exported signatures above, reusing `CHAPTERS`, `LESSONS`, `LEVELS` from `@/content/index` and `computeTotals` from `@/lib/progressUtils`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/lib/adminAnalytics.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/adminAnalytics.ts tests/lib/adminAnalytics.test.ts
git commit -m "feat(admin): add pure analytics engine with unit tests"
```

---

### Task 5: Admin Data Loader, Guarded Layout & Navbar Link

**Files:**
- Create: `src/lib/firebase/adminData.ts`
- Create: `src/components/admin/AdminDataProvider.tsx`
- Create: `src/app/admin/layout.tsx`
- Modify: `src/components/layout/Navbar.tsx:20-165`

**Interfaces:**
- Consumes: `AdminUserRecord`, `AdminProgressRecord` from Task 4; `sanitizeItemProgress` from Task 1; `useProgressStore` (`user`, `isAuthLoading`).
- Produces in `src/lib/firebase/adminData.ts`:
  - `export interface AdminDataset { users: AdminUserRecord[]; progress: AdminProgressRecord[]; fetchedAt: number; }`
  - `export async function fetchAdminDataset(): Promise<AdminDataset>` (runs `Promise.all([getDocs(collection(db, 'users')), getDocs(collectionGroup(db, 'progress'))])`, extracts `uid` from `doc.ref.parent.parent?.id`, sanitizes timestamps whether Firestore `Timestamp` or epoch `number`).
- Produces in `src/components/admin/AdminDataProvider.tsx`:
  - `AdminDataProvider` and `useAdminData(): { dataset: AdminDataset | null; isLoading: boolean; error: string | null; refresh: () => Promise<void>; }`.

- [ ] **Step 1: Implement `src/lib/firebase/adminData.ts`**

Implement `fetchAdminDataset()` with the 2 parallel queries and `shortcut: loads all users and progress docs on client, upgrade to server pagination/aggregation if users > 500`. Handle both Firestore `Timestamp` (`.toMillis()`) and numeric epoch timestamps cleanly.

- [ ] **Step 2: Implement `src/components/admin/AdminDataProvider.tsx` and `src/app/admin/layout.tsx`**

- `AdminDataProvider` fetches once on mount (only rendered inside the admin-authorized branch of `/admin/layout.tsx`), caches the result across tab navigation, and exposes `refresh()`.
- `/admin/layout.tsx`:
  - If `isAuthLoading`: render loading state.
  - If `!user?.isAdmin`: render Vietnamese access-denied card ("Bạn không có quyền truy cập trang quản trị") with link back to `/`. Do NOT mount `AdminDataProvider`.
  - If `user.isAdmin`: mount `AdminDataProvider` and render shared Admin header (title, last-updated timestamp, "Làm mới dữ liệu" button) + 3 navigation tabs (`/admin` Tổng quan, `/admin/levels` Màn chơi & Bài học, `/admin/users` Người học) + `{children}`.

- [ ] **Step 3: Update `src/components/layout/Navbar.tsx`**

Conditionally render the `Admin` link (`/admin`, `Shield` icon from `lucide-react`) in both desktop and mobile menus ONLY when `user?.isAdmin === true`.

- [ ] **Step 4: Run typecheck and existing navigation tests**

Run: `npx vitest run tests/app/navigationPages.test.tsx && npm run typecheck`
Expected: PASS and 0 TypeScript errors.

- [ ] **Step 5: Commit**

```bash
git add src/lib/firebase/adminData.ts src/components/admin/AdminDataProvider.tsx src/app/admin/layout.tsx src/components/layout/Navbar.tsx
git commit -m "feat(admin): add dataset loader, guarded admin layout, and conditional navbar link"
```

---

### Task 6: The 4 Admin Pages & UI Tests

**Files:**
- Create: `src/app/admin/page.tsx`
- Create: `src/app/admin/levels/page.tsx`
- Create: `src/app/admin/users/page.tsx`
- Create: `src/app/admin/users/[uid]/page.tsx`
- Create: `tests/app/adminPages.test.tsx`

**Interfaces:**
- Consumes: `useAdminData` from Task 5; `computeOverviewStats`, `computeLevelStats`, `computeUserSummaries`, `computeUserDetail` from Task 4; `CHAPTERS`, `LESSONS`, `LEVELS` from `src/content/index.ts`.

- [ ] **Step 1: Implement `/admin/page.tsx` (Overview)**

Render 4 KPI cards (Tổng người học, Hoạt động 7 ngày, Tổng màn hoàn thành, Sao TB/người) and a 10-chapter progress list with CSS progress bars (`activeUsers`, `completedUsers`, `%` completion).

- [ ] **Step 2: Implement `/admin/levels/page.tsx` (Stuck Levels & Lessons Table)**

Render filter controls (`7 ngày` / `30 ngày` / `Tất cả`, Chapter dropdown, Type toggle `Màn chơi` / `Bài học` / `Tất cả`) and the sortable table (`Màn`, `Chương`, `Mở`, `Qua`, `Tỉ lệ qua`, `Sai TB`, `Gợi ý TB`, `Lỗi phổ biến`) defaulting to stuck-first order. Show `—` when telemetry averages are `null` (legacy data).

- [ ] **Step 3: Implement `/admin/users/page.tsx` (Learners List)**

Render search input (filters by `displayName` or `email`, case-insensitive) and sort selector (`Hoạt động gần nhất`, `Nhiều sao nhất`, `Mới tạo`). Clicking a row navigates to `/admin/users/${uid}`.

- [ ] **Step 4: Implement `/admin/users/[uid]/page.tsx` (Learner Detail + `bestCode`)**

Render learner header (name, email, created date, total stars, completed levels/lessons, back link to `/admin/users`) and 10 chapters grouped with each level/lesson's status (`Chưa mở` / `Đang kẹt` / `Hoàn thành` + stars), `attempts`, `failedAttempts`, `hintsUsed`, `lastError`, and collapsible read-only `<pre><code>` panel for `bestCode` with a copy button.

- [ ] **Step 5: Write and run UI tests in `tests/app/adminPages.test.tsx`**

Test:
- Non-admin user visiting `/admin` sees "không có quyền truy cập" and `fetchAdminDataset` is NOT called.
- Admin user sees overview KPIs and chapter progress on `/admin`.
- `/admin/levels` renders stuck level first, filters by chapter/timeRange, and displays `—` for legacy rows without telemetry.
- `/admin/users` filters by email/name; `/admin/users/[uid]` renders `bestCode` and `lastError`.

Run: `npx vitest run tests/app/adminPages.test.tsx`
Expected: PASS.

- [ ] **Step 6: Full verification (all tests + typecheck + production build)**

Run: `npm test && npm run typecheck && npm run build`
Expected: All tests pass, 0 TypeScript errors, Next.js build succeeds.

- [ ] **Step 7: Commit**

```bash
git add src/app/admin/page.tsx src/app/admin/levels/page.tsx src/app/admin/users/page.tsx src/app/admin/users/[uid]/page.tsx tests/app/adminPages.test.tsx
git commit -m "feat(admin): implement overview, levels, users, and user detail pages with tests"
```
