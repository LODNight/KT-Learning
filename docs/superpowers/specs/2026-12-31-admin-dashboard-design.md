# KT-Learning — Thiết kế Trang Admin Thống kê & Theo dõi Người học

**Ngày lập:** 2026-12-31  
**Trạng thái:** Đã phê duyệt (2026-12-31)  
**Quy mô:** Dự án nhỏ (Feature Project — Client-side Admin Dashboard + Telemetry + Firestore Rules)

---

## 1. Mục đích & Lý do xây dựng (Intent & Why)

KT-Learning hiện đã có 10 chương học Python (Module 1 Học trực quan + Module 2 Thử thách Game) và lưu tiến độ người dùng đã đăng nhập lên Firestore. Tuy nhiên, người xây dựng nội dung chưa có cách nhìn tổng thể xem:
- Có bao nhiêu người học đang hoạt động và họ đang dừng ở chương nào.
- **Màn chơi nào khiến học sinh hay bị kẹt nhất** (mở ra nhưng không qua, chạy sai nhiều lần, phải mở nhiều gợi ý, gặp lỗi gì).
- Chi tiết tiến độ và đoạn code tốt nhất của từng học sinh.

Trang Admin giải quyết đúng nhu cầu này để làm căn cứ chỉnh sửa đề bài, bổ sung gợi ý hoặc cân bằng độ khó cho 10 chương học.

---

## 2. Mục tiêu, Phạm vi & Điều cần tránh (Goals, Non-Goals, Anti-Goals)

### Goals (Phải đạt)
1. **Ghi nhận tín hiệu "kẹt" nhẹ nhàng khi học sinh chơi:**
   - Với màn chơi (Module 2 — `level`): ghi thêm `attempts` (số lần bấm Chạy), `failedAttempts` (số lần chạy chưa qua màn), `hintsUsed` (số gợi ý tối đa đã mở), `firstOpenedAt`, `lastOpenedAt`, và `lastError` (chuỗi lỗi ngắn của lần chạy sai gần nhất, tối đa 300 ký tự).
   - Với bài học (Module 1 — `lesson`): chỉ ghi `firstOpenedAt`, `lastOpenedAt` và trạng thái `completed` (không đếm chạy sai).
   - Gom thay đổi trong bộ nhớ/local và đồng bộ lên Firestore **khi qua màn hoặc khi rời màn / chuyển trang** (không ghi Firestore sau mỗi lần bấm Chạy).
2. **Nhận diện người học rõ ràng cho admin:**
   - Lưu thêm `email` vào hồ sơ riêng `users/{uid}` (chỉ chính chủ và admin đọc được).
   - Tuyệt đối không đưa `email` hay bất kỳ PII nào lên collection `leaderboard`.
3. **Phân quyền admin an toàn:**
   - Dùng Firebase Auth Custom Claim (`admin: true`).
   - Bảo vệ ở tầng dữ liệu bằng `firestore.rules` (chặn đọc trái phép ngay cả khi gọi trực tiếp SDK) và bảo vệ ở tầng UI (ẩn link trên Navbar, hiển thị màn hình "Không có quyền truy cập" nếu không phải admin).
   - Có 1 script Node chạy một lần trên máy quản trị viên để gắn/gỡ cờ `admin: true` bằng Service Account Key (không commit key).
4. **4 màn hình Admin gọn nhẹ, tính toán trực tiếp trên trình duyệt:**
   - `/admin`: Tổng quan (tổng người học, hoạt động 7 ngày gần nhất, tổng lượt hoàn thành, tỉ lệ hoàn thành từng chương).
   - `/admin/levels`: Bảng màn chơi & bài học (Mở · Qua · Tỉ lệ qua · Sai TB · Gợi ý TB · Lỗi gần nhất phổ biến), mặc định sắp xếp màn khó/dễ kẹt nhất lên đầu, có lọc theo khoảng thời gian (`7 ngày` / `30 ngày` / `Tất cả`) và theo chương.
   - `/admin/users`: Danh sách người học (Tên · Email · Tổng sao · Số màn xong · Hoạt động gần nhất), có ô tìm kiếm theo tên/email và sắp xếp.
   - `/admin/users/[uid]`: Chi tiết tiến độ từng chương/màn của 1 học sinh, kèm xem đoạn `bestCode` đã nộp và `lastError` (nếu có).

### Non-Goals (Chủ động bỏ qua ở bản v1)
- Không quản lý CRUD tài khoản (khóa/xóa user) hay sửa/reset `leaderboard`.
- Không soạn thảo/chỉnh sửa bài học hoặc màn chơi trên web (nội dung vẫn nằm trong `src/content/`).
- Không phân quyền đa cấp (giáo viên / lớp học).
- Không xuất file CSV.
- Không cài thêm thư viện biểu đồ nặng (chỉ dùng bảng và thanh tiến độ CSS/Tailwind sẵn có).
- Không theo dõi người chơi khách chưa đăng nhập (tiến độ khách chỉ lưu trên `localStorage` máy họ).

### Anti-Goals (Điều sẽ khiến giải pháp thất bại)
- Ghi Firestore liên tục sau mỗi cú click Chạy làm tăng chi phí và gây giật trải nghiệm học.
- Làm rò rỉ `email` sang `leaderboard` hoặc cho người thường đọc được `users/{otherUid}`.
- Phá vỡ khả năng tương thích ngược với dữ liệu `users/{uid}/progress` cũ vốn chưa có các trường telemetry mới (dữ liệu cũ phải hiển thị bình thường, không lỗi NaN/undefined).

---

## 3. Ràng buộc kỹ thuật (Constraints)

- **Quy mô mục tiêu:** Dưới ~500 người học đã đăng nhập trong 6 tháng tới.
- **Ngăn xếp hiện có:** Next.js 15 App Router, React 19, TypeScript, Tailwind CSS v4, Zustand (`useProgressStore`), Firebase Client SDK v11 (`firebase/auth`, `firebase/firestore`), Vitest. Không có server backend hay Cloud Functions.
- **Bảo mật Rules:** Mọi thay đổi `firestore.rules` phải giữ nguyên nguyên tắc strict schema validation (`hasOnlyAllowedFields`, kiểm tra kiểu và giới hạn độ dài/giá trị) và chỉ do specialist `firestore-rules-author` biên soạn khi triển khai.
- **Hiệu lực dữ liệu mới:** Số liệu kẹt (`attempts`, `failedAttempts`, `hintsUsed`, `lastError`) chỉ bắt đầu có từ thời điểm bản cập nhật này được phát hành; dữ liệu tiến độ trước đó chỉ có `completed`, `stars`, `bestCode`, `updatedAt`.

---

## 4. Các phương án kiến trúc đã cân nhắc (Approaches)

| Phương án | Cách hoạt động | Đánh đổi |
| :--- | :--- | :--- |
| **Cách A (Đã chọn)** — Client-side Firestore + `collectionGroup` | Admin đăng nhập bình thường, đọc custom claim `admin` từ ID token. Mở quyền đọc cho admin trong `firestore.rules`. Tải dữ liệu bằng đúng **2 truy vấn** (`users` + `collectionGroup('progress')`), tính thống kê và lọc ngay trên trình duyệt bằng hàm thuần TypeScript. Cấp quyền bằng script Node chạy local. | **Ưu:** Code ít nhất, không cần server/API route/Cloud Functions, không cài `firebase-admin` vào app, dễ unit test.<br>**Nhược:** Khi vượt ~500–1.000 người học sẽ đọc nhiều doc hơn mỗi lần mở trang (lúc đó nâng cấp sang server/Functions mà không cần đổi schema). |
| **Cách B** — Next.js API Routes (`/api/admin/*`) + `firebase-admin` | Cài `firebase-admin` vào app Next.js, xác thực Bearer token trên server rồi query Firestore. | **Ưu:** Không cần mở quyền đọc admin trong `firestore.rules`.<br>**Nhược:** Bắt buộc môi trường Node server + quản lý biến môi trường service account khi deploy, thêm tầng API dư thừa cho quy mô <500 user. |
| **Cách C** — Cloud Functions cộng dồn sẵn (`levelStats`) | Trigger Cloud Functions mỗi khi `progress` đổi để ghi vào collection tổng hợp. | **Ưu:** Scale hàng chục nghìn user.<br>**Nhược:** Cần gói Blaze, phải quản lý Functions riêng và chia bucket ngày nếu muốn lọc 7/30 ngày — quá nặng tay. |

**Lý do chọn Cách A:** Phù hợp nhất với quy mô <500 người học và kiến trúc client-only sẵn có của KT-Learning, tối thiểu hóa độ phức tạp và rủi ro vận hành.

---

## 5. Thiết kế chi tiết (Decided Design)

### 5.1. Mô hình dữ liệu (Firestore Schema & Types)

#### `users/{uid}` (Mở rộng tương thích ngược)
Giữ nguyên các trường cũ và thêm `email` (optional):
- `displayName`: `string` (1..80, bắt buộc)
- `photoURL`: `string | null` (optional, <= 500)
- `email`: `string | null` (optional, <= 254, chỉ lưu từ Firebase Auth `user.email`)
- `theme`: `'light' | 'dark'` (optional)
- `createdAt`: `int | timestamp` (bắt buộc, immutable)
- `updatedAt`: `int | timestamp` (bắt buộc)

*Ghi chú đồng bộ:* Cập nhật `syncProgressToCloud` để ghi kèm `email` (nếu có) vào `users/{uid}` khi đồng bộ hồ sơ, và giữ nguyên `leaderboard/{uid}` **không có `email`**.

#### `users/{uid}/progress/{itemId}` (Mở rộng tương thích ngược)
Giữ nguyên các trường cũ (`itemId`, `type`, `completed`, `stars`, `bestCode`, `updatedAt`) và bổ sung các trường **optional** sau:
- `attempts`: `int` (0..10000) — tổng số lần bấm Chạy ở màn này (`type == 'level'`).
- `failedAttempts`: `int` (0..10000, `<= attempts`) — tổng số lần chạy chưa qua màn (`type == 'level'`).
- `hintsUsed`: `int` (0..20) — số gợi ý tối đa học sinh từng mở ở màn này (`type == 'level'`).
- `firstOpenedAt`: `int` (> 0, epoch ms) — thời điểm đầu tiên học sinh mở bài/màn.
- `lastOpenedAt`: `int` (> 0, epoch ms) — thời điểm gần nhất học sinh mở bài/màn.
- `lastError`: `string | null` (<= 300 chars) — thông báo lỗi tiếng Việt ngắn gọn của lần chạy sai gần nhất (nếu lỗi cú pháp/runtime lấy `execution.error.messageVi`, nếu chạy xong nhưng chưa đạt mục tiêu màn chơi thì lấy lý do đầu tiên từ `evaluation.reasonsVi[0]`, hoặc `null` khi đã qua màn).

*Quy tắc merge (`mergeProgressMaps` trong `src/lib/progressUtils.ts`):*
- `attempts`, `failedAttempts`, `hintsUsed`: lấy `Math.max(a ?? 0, b ?? 0)` (đảm bảo không bị giảm khi merge local/remote; ràng buộc `failedAttempts <= attempts`).
- `firstOpenedAt`: lấy giá trị dương nhỏ hơn (`min` khác 0).
- `lastOpenedAt`: lấy giá trị lớn hơn (`max`).
- `lastError`: lấy theo bản ghi có `updatedAt` mới hơn; nếu đã `completed` ở bản mới nhất thì có thể giữ hoặc xóa `lastError` theo kết quả lần chạy cuối (quyết định: khi qua màn, set `lastError: null` để phản ánh trạng thái hiện tại, vẫn giữ nguyên `failedAttempts` và `hintsUsed` để thống kê độ khó).

### 5.2. Cơ chế ghi nhận & đồng bộ Telemetry (Anti-spam Firestore)

- **Khi mở màn (`PlayWorkspace`) / bài học (`LearnWorkspace`):**
  - Ghi nhận `firstOpenedAt` (nếu chưa có) và cập nhật `lastOpenedAt` trong Zustand store (`useProgressStore`) + `localStorage`.
  - **Không** gọi ghi Firestore ngay lúc mới mở nếu chưa có tương tác; chỉ đánh dấu `itemId` là có thay đổi cục bộ (`dirty`).
- **Khi học sinh bấm Chạy hoặc mở Gợi ý (`PlayWorkspace`):**
  - Cập nhật tăng `attempts`, `failedAttempts` (nếu `!evalResult.passed`), `hintsUsed = Math.max(existing, revealedHints)`, `lastError` ngay trong Zustand store + `localStorage`.
  - **Không** ghi Firestore ngay mỗi lần bấm Chạy sai.
- **Thời điểm flush lên Firestore:**
  1. Ngay khi học sinh **qua màn** (`recordLevelResult` với `passed === true`) hoặc **hoàn thành bài học** (`markLessonCompleted`).
  2. Khi học sinh **rời màn / đổi màn** (cleanup của `useEffect` trong `PlayWorkspace` / `LearnWorkspace` nếu màn đó có thay đổi telemetry chưa sync) hoặc khi tab ẩn (`visibilitychange` sang `hidden`).
- *Đề xuất bổ sung (call của thiết kế):* Dùng `pendingSyncIds` có sẵn trong `useProgressStore.ts` để tự động gom và retry nếu flush khi rời màn gặp lỗi mạng.

### 5.3. Phân quyền Admin & Firestore Rules

1. **Firestore Rules (`firestore.rules`):**
   - Thêm helper:
     ```
     function isAdmin() {
       return isSignedIn() && request.auth.token.admin == true;
     }
     ```
   - `match /users/{uid}`: `allow read: if isOwner(uid) || isAdmin();` (ghi vẫn chỉ `isOwner(uid)`). Cập nhật validator `isValidUserProfile` cho phép trường `email` optional (`null` hoặc string <= 254).
   - `match /users/{uid}/progress/{itemId}`: `allow read: if isOwner(uid) || isAdmin();` (ghi vẫn chỉ `isOwner(uid)`). Cập nhật validator `isValidProgress` cho phép các trường telemetry optional mới với giới hạn miền giá trị rõ ràng.
   - Thêm rule hỗ trợ `collectionGroup('progress')` cho admin:
     ```
     match /{path=**}/progress/{itemId} {
       allow read: if isAdmin();
     }
     ```
   - `leaderboard/{uid}`: giữ nguyên, tuyệt đối không thêm `email`.
   - *(Lưu ý triển khai: giao toàn bộ việc sửa `firestore.rules` cho subagent `firestore-rules-author`.)*

2. **Kiểm tra quyền trên Client (`src/lib/firebase/auth.ts` & `useProgressStore.ts`):**
   - Khi đăng nhập hoặc `onAuthStateChanged`, gọi `user.getIdTokenResult()` để lấy `Boolean(tokenResult.claims.admin)` và gắn `isAdmin?: boolean` vào `UserProfile` trong store (chỉ giữ ở memory/client, không ghi lên Firestore).
   - Trên `Navbar`: chỉ hiển thị mục **Admin** (link `/admin`) khi `user?.isAdmin === true`.
   - Trên layout `/admin/layout.tsx`:
     - Đang tải auth (`isAuthLoading`) -> hiện trạng thái đang kiểm tra quyền.
     - Chưa đăng nhập hoặc `!user.isAdmin` -> hiện màn hình thông báo "Bạn không có quyền truy cập trang quản trị" kèm nút quay về trang chủ. Không gọi bất kỳ query Firestore nào trước khi xác nhận `user.isAdmin === true`.

3. **Script cấp quyền Admin (`scripts/set-admin.mjs`):**
   - Script Node độc lập (không import vào app Next.js), chạy bằng `node scripts/set-admin.mjs <email> [--revoke]`.
   - Đọc đường dẫn Service Account Key từ biến môi trường `GOOGLE_APPLICATION_CREDENTIALS`.
   - Gọi Firebase Admin Auth (`setCustomUserClaims(user.uid, { admin: true })`) bằng `npx` hoặc hướng dẫn cài tạm trong thư mục tool, hoặc dùng Google OAuth2/Admin SDK nhẹ; in rõ hướng dẫn người dùng đăng xuất và đăng nhập lại để nhận token mới.
   - Thêm hướng dẫn sử dụng ngắn gọn trong comment đầu file.

### 5.4. Tải dữ liệu & Tính toán Thống kê (`src/lib/adminAnalytics.ts`)

1. **Tải dữ liệu (`src/lib/firebase/adminData.ts`):**
   - Hàm `fetchAdminDataset()` chạy song song **đúng 2 query**:
     - `getDocs(collection(db, 'users'))` -> danh sách hồ sơ học viên (`uid`, `displayName`, `email`, `photoURL`, `createdAt`, `updatedAt`).
     - `getDocs(collectionGroup(db, 'progress'))` -> toàn bộ tiến độ; trích xuất `uid` từ `doc.ref.parent.parent?.id`.
   - Lưu dataset vào một context/store chung của `/admin/layout.tsx` để chuyển qua lại giữa 4 tab/màn hình không phải query lại Firestore; có nút **"Làm mới dữ liệu"** để tải lại khi cần.
   - *Shortcut ghi chú trong code:* `shortcut: loads all users and progress docs on client, upgrade to server pagination/aggregation if users > 500`.

2. **Hàm tính toán thuần TypeScript (`src/lib/adminAnalytics.ts`, có unit test Vitest):**
   - **Lọc thời gian (`TimeRange = '7d' | '30d' | 'all'`):**
     - Một bản ghi progress nằm trong khoảng thời gian nếu `Math.max(updatedAt, lastOpenedAt ?? 0) >= cutoffMs`.
   - **Tổng quan (Overview):**
     - `totalUsers`: tổng số doc trong `users`.
     - `activeUsers7d`: số user có ít nhất 1 hoạt động (`user.updatedAt` hoặc progress `updatedAt`/`lastOpenedAt`) trong 7 ngày gần nhất.
     - `totalCompletedLevels`, `avgStarsPerUser`.
     - `chapterStats`: với mỗi chương trong `CHAPTERS` (10 chương), tính số user đã mở ít nhất 1 mục, số user hoàn thành toàn bộ màn của chương, và tỉ lệ hoàn thành trung bình (`%`).
   - **Bảng màn chơi / bài học (Level & Lesson Stuck Analytics):**
     - Kết hợp danh mục tĩnh từ `src/content/index.ts` (`LESSONS`, `LEVELS`, `CHAPTERS`) với tiến độ đã lọc theo `TimeRange`.
     - Với mỗi màn/bài tính:
       - `openedCount`: số học sinh có bản ghi cho màn/bài này (hoặc đã hoàn thành).
       - `completedCount`: số học sinh `completed === true`.
       - `passRate`: `openedCount > 0 ? completedCount / openedCount : null`.
       - `avgFailedAttempts`: trung bình `failedAttempts` trên các bản ghi có dữ liệu telemetry (`attempts !== undefined`), tránh bị lệch bởi dữ liệu cũ.
       - `avgHintsUsed`: trung bình `hintsUsed` trên các bản ghi có dữ liệu telemetry.
       - `topError`: chuỗi `lastError` xuất hiện nhiều nhất ở các bản ghi chưa qua màn (nếu có).
       - `stuckScore` (dùng để sắp xếp mặc định màn khó nhất lên đầu): ưu tiên các màn có học sinh mở nhưng chưa qua (`(1 - passRate)` kết hợp `avgFailedAttempts` và `avgHintsUsed`; màn chưa ai mở xếp cuối).
   - **Danh sách & Chi tiết người học:**
     - Gom progress theo `uid`: tổng sao, số màn xong / tổng số màn, số bài học xong / tổng số bài học, hoạt động gần nhất (`max(user.updatedAt, ...progress.updatedAt, ...progress.lastOpenedAt)`).
     - Trang chi tiết `/admin/users/[uid]`: hiển thị danh sách tất cả 10 chương -> từng màn/bài với trạng thái (Chưa mở / Đang kẹt / Hoàn thành + sao), số lần chạy, số lần sai, gợi ý đã mở, `lastError`, và khung xem `bestCode` (chỉ đọc, có nút copy).

### 5.5. Giao diện & Điều hướng (UI Routes)

Tất cả dùng chung layout `/admin/layout.tsx` với thanh điều hướng phụ gọn gàng (3 tab chính: **Tổng quan**, **Màn chơi & Bài học**, **Người học**) và nút **Làm mới**, kế thừa nguyên hệ biến màu CSS (`--bg-surface`, `--bg-elevated`, `--border-subtle`, `--text-ink`, `--accent-*`) để đồng bộ Light/Dark mode sẵn có của KT-Learning:

```
/admin
  ├── [Header: Quản trị KT-Learning | Làm mới dữ liệu]
  ├── [Tabs: Tổng quan | Màn chơi & Bài học | Người học]
  ├── KPI Cards: Tổng người học · Hoạt động 7 ngày · Tổng màn hoàn thành · Sao TB/người
  └── Bảng/Thanh tiến độ 10 chương (tên chương · số người tham gia · % hoàn thành)

/admin/levels
  ├── [Bộ lọc: 7 ngày / 30 ngày / Tất cả | Chương: Tất cả / Ch1..Ch10 | Loại: Màn chơi / Bài học]
  └── Bảng sắp xếp mặc định theo độ kẹt:
      Màn | Chương | Mở | Qua | Tỉ lệ qua | Sai TB | Gợi ý TB | Lỗi phổ biến

/admin/users
  ├── [Ô tìm kiếm tên/email | Sắp xếp: Hoạt động gần nhất / Nhiều sao nhất / Mới tạo]
  └── Bảng người học (bấm vào hàng -> /admin/users/[uid]):
      Tên & Email | Tổng sao | Màn xong | Bài xong | Hoạt động gần nhất

/admin/users/[uid]
  ├── [Thông tin học viên: Tên, Email, Ngày tạo, Tổng sao, Màn xong]
  └── Danh sách tiến độ nhóm theo chương (có thể mở rộng xem bestCode & lastError)
```

---

## 6. Phần để người triển khai quyết định (Left to Builder)

- Cách chia nhỏ component UI bên trong `src/components/admin/` và chi tiết responsive bảng trên màn hình nhỏ.
- Kiểu hiển thị loading skeleton, empty state (chưa có dữ liệu telemetry) và thông báo lỗi khi mất mạng.
- Công thức trọng số cụ thể của `stuckScore` (miễn là màn có tỉ lệ qua thấp + nhiều lần sai nổi lên đầu, màn chưa ai mở nằm cuối, và có unit test rõ ràng).
- Cách xử lý `lastError` khi cắt ngắn chuỗi > 300 ký tự.
