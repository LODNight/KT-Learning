# KT-Learning — Tài liệu Thiết kế Sản phẩm & Kiến trúc

**Ngày lập:** 2026-12-28  
**Trạng thái:** Đã phê duyệt (2026-12-28)  
**Quy mô:** Dự án xây dựng mới hoàn toàn (Greenfield Web Application)

---

## 1. Mục tiêu & Lý do xây dựng (Intent & Why)

Người mới bắt đầu học lập trình (học sinh cấp 2–3, sinh viên năm nhất, người trái ngành) thường gặp hai rào cản lớn:
1. **Khó hình dung máy tính đang làm gì bên trong** khi từng dòng lệnh Python chạy (biến thay đổi thế nào, điều kiện rẽ nhánh ra sao, vòng lặp đếm đến đâu).
2. **Nhanh chán hoặc bị "ngợp"** khi chỉ đọc lý thuyết khô khan hoặc phải tự gõ cả chương trình ngay từ bài đầu tiên.

**KT-Learning** giải quyết vấn đề này bằng mô hình **vừa học trực quan, vừa chơi vượt màn**:
- **Module 1 (Học trực quan):** Trình bày rõ ràng từng dòng lệnh Python trên màn hình chia đôi — một bên là **Code + Sơ đồ thực thi từng dòng**, bên còn lại là **khung cảnh mô hình 2.5D Isometric** (*Xưởng Robot & Khối Năng Lượng* phong cách Monument Valley) phản hồi trực tiếp theo từng bước thực thi.
- **Module 2 (Thực hành — Game vượt màn):** Ứng dụng ngay kiến thức vừa học để giải đố trên đảo gạch 2.5D Isometric với độ khó tăng dần (từ điền khuyết/sửa lỗi đến tự viết code Python hoàn chỉnh), chấm 1–3 sao và có hệ thống gợi ý.

---

## 2. Mục tiêu, Phạm vi & Điều cần tránh (Goals, Non-Goals, Anti-Goals)

### Goals (Phải đạt trong bản MVP)
- **Trải nghiệm tức thì (<1 giây):** Nhờ trình thông dịch Python rút gọn viết bằng TypeScript và đồ họa 2.5D Isometric bằng SVG/Canvas thuần, người học mở trang là chạy code được ngay, không phải chờ tải runtime nặng.
- **Trực quan hóa đồng bộ 3 lớp ở mỗi bước chạy (Step):**
  1. Dòng code hiện tại được highlight trong trình soạn thảo.
  2. Sơ đồ thực thi hiển thị trạng thái biến, biểu thức điều kiện, bộ đếm vòng lặp, mảng/list, call stack và console output.
  3. Mô hình 2.5D Isometric chuyển động mượt mà tương ứng với bước đó (hộp năng lượng tạo/đổi giá trị, cổng logic mở/đóng, robot di chuyển/nhặt vật phẩm, dãy khay list cập nhật chỉ số).
- **Điều khiển dòng thời gian linh hoạt:** Nút *Chạy/Tạm dừng*, *Bước tiếp (Step Forward)*, *Lùi 1 bước (Step Back)*, *Về đầu (Reset)* và *Tốc độ chạy*.
- **Thông báo lỗi thân thiện tiếng Việt:** Dịch các lỗi cú pháp và lỗi thực thi phổ biến (thiếu `:`, sai thụt đầu dòng, biến chưa khai báo, vượt chỉ số list, vòng lặp vô hạn) sang lời giải thích dễ hiểu kèm số dòng.
- **5 chương Python nền tảng (MVP):**
  1. Biến & Kiểu dữ liệu (`int`, `float`, `str`, `bool`, gán giá trị, `print()`)
  2. Điều kiện (`if`, `elif`, `else`, toán tử so sánh & logic `and`, `or`, `not`)
  3. Vòng lặp (`for ... in range(...)`, `for item in list`, `while`, `break`, `continue`)
  4. Danh sách (`list`: tạo, truy cập index, cập nhật, `.append()`, `.pop()`, `len()`)
  5. Hàm (`def`, tham số, `return`, gọi hàm lồng nhau)
  - Mỗi chương gồm **2–3 bài học trực quan (Module 1)** và **3–4 màn chơi thử thách (Module 2)** → tổng cộng **10–15 bài học** và **15–20 màn chơi**.
- **Scaffolding ở Module 2:**
  - Màn đầu mỗi chương: dạng **điền khuyết** (khóa các dòng khung, mở vùng cho người chơi điền) hoặc **sửa lỗi (Debug)**.
  - Màn sau mỗi chương: **tự viết code Python hoàn chỉnh** để đạt mục tiêu màn chơi.
  - Chấm **1–3 sao** (1 sao: hoàn thành mục tiêu; 2 sao: hoàn thành không dùng gợi ý hoặc dưới ngưỡng bước; 3 sao: hoàn thành tối ưu theo số dòng/số bước chuẩn của màn) + hệ thống **Gợi ý (Hint)** nhiều cấp độ.
- **Tài khoản & Đồng bộ Cloud:**
  - Chơi thử ngay không cần đăng nhập (lưu tự động vào `localStorage`).
  - Đăng nhập qua Firebase Auth (Google + Email/Password) để đồng bộ tiến độ, tổng sao, hồ sơ học viên và xem **Bảng xếp hạng (Leaderboard)** trên Cloud Firestore.
- **Chế độ Sáng / Tối (Light / Dark mode)** với chủ đề *Xưởng Robot & Khối Năng Lượng* (tông sáng ấm kiểu Monument Valley làm mặc định, chế độ tối dịu mắt tương phản rõ cho code).

### Non-Goals (Chưa làm trong bản MVP)
- Chưa hỗ trợ toàn bộ thư viện chuẩn Python (như `numpy`, `requests`, OOP `class`, `import` module ngoài, đọc/ghi file).
- Chưa có ngôn ngữ lập trình thứ 2 (như JavaScript) trong MVP — chỉ thiết kế kiến trúc tách lớp để mở rộng về sau.
- Chưa có trình tạo màn chơi bởi người dùng (Level Editor) hay chế độ nhiều người chơi thời gian thực (Realtime Multiplayer).
- Chưa có hệ thống thanh toán hay quản trị lớp học/giáo viên.

### Anti-Goals (Thất bại về mặt trải nghiệm dù kỹ thuật chạy được)
- **Treo trình duyệt khi người mới viết vòng lặp vô hạn** (`while True:`) → Bắt buộc giới hạn ngân sách bước chạy (step budget, mặc định 500 bước) và dừng an toàn kèm thông báo dễ hiểu.
- **Giao diện nặng nề, giật lag trên máy tính học sinh cấu hình yếu** → Không dùng WebGL nặng hay tải asset hàng chục MB.
- **Hiển thị lỗi kiểu traceback tiếng Anh khó hiểu** khiến người mới bỏ cuộc.
- **Bắt buộc đăng nhập mới được học thử** → Phải cho trải nghiệm ngay khi mở trang.

---

## 3. Ràng buộc kỹ thuật & Vận hành (Constraints)

- **Khả năng mở rộng đa ngôn ngữ sau này:** Engine thực thi phải xuất ra một định dạng chuẩn chung `ExecutionTrace` (mảng `TraceStep[]` bất biến), độc lập với ngôn ngữ nguồn để sau này có thể cắm thêm interpreter khác mà không sửa Visualizer hay 2.5D Isometric Engine.
- **Hiệu năng & Tương thích:** Chạy tốt trên trình duyệt hiện đại (Chrome, Edge, Safari, Firefox) ở cả laptop phổ thông và màn hình tablet/desktop (khuyến nghị viewport >= 1024px cho bố cục 2 cột; tự động chuyển tab/xếp dọc gọn gàng ở màn hình nhỏ).
- **Bảo mật dữ liệu Firestore:** Toàn bộ quy tắc truy cập (`firestore.rules`) phải chặt chẽ — người dùng chỉ ghi được tiến độ của chính mình, bảng xếp hạng chỉ đọc công khai các trường tối thiểu (`displayName`, `avatar`, `totalStars`, `completedLevels`), không lộ email hay dữ liệu nhạy cảm.

---

## 4. Phương án Kiến trúc đã cân nhắc (Approaches)

| Phương án | Stack chính | Ưu điểm | Đánh đổi |
| :--- | :--- | :--- | :--- |
| **A (Đã chọn)** | **Next.js (App Router) + TypeScript + SVG/Canvas 2.5D Isometric tự viết + Firebase (Auth & Firestore)** | Siêu nhẹ, sắc nét ở mọi độ phân giải, dễ gắn nhãn/tooltip tiếng Việt trực tiếp lên khối 2.5D, không cần WebGL, SEO tốt, tích hợp Firebase nhanh gọn. | Cần tự xây lớp dựng hình 2.5D Isometric gọn gàng; truy vấn thống kê phức tạp về sau kém linh hoạt hơn SQL. |
| **B** | Next.js + SVG/Canvas 2.5D Isometric + Supabase (Auth & PostgreSQL) | Mạnh cho truy vấn quan hệ/thống kê phức tạp về sau. | Cần thiết lập thêm hạ tầng Supabase, SQL schema và RLS ngay từ đầu. |
| **C** | Vite + React (SPA) + PixiJS (WebGL 2D) + Supabase | Hiệu ứng hạt và animation game 60fps mạnh cho bản đồ rất lớn. | Kém SEO hơn Next.js; render text tiếng Việt & tooltip tương tác bên trong WebGL phức tạp hơn SVG. |

**Lý do chọn Phương án A:** Phù hợp nhất với mục tiêu siêu nhẹ trên máy học sinh, đảm bảo độ sắc nét của sơ đồ + mô hình 2.5D Isometric kiểu Monument Valley, đồng thời tối ưu tốc độ triển khai Auth + Cloud Sync + Leaderboard bằng Firebase.

---

## 5. Kiến trúc Hệ thống & Quyết định Thiết kế

### 5.1. Cấu trúc phân lớp (Architecture Layers)

1. **`src/engine/python/` — Trình thông dịch Python rút gọn (TypeScript thuần, không phụ thuộc React):**
   - `lexer.ts`: Xử lý indentation (INDENT / DEDENT), token hóa cú pháp Python cơ bản.
   - `parser.ts`: Chuyển token thành AST (Abstract Syntax Tree), bắt lỗi cú pháp kèm vị trí dòng/cột và thông báo tiếng Việt.
   - `interpreter.ts`: Thực thi AST theo từng bước (step-by-step), áp dụng `MAX_STEPS = 500` chống vòng lặp vô hạn.
   - `builtins.ts`: Các hàm có sẵn (`print`, `len`, `range`, `int`, `float`, `str`, `abs`, `min`, `max`) và **World API theo hướng dữ liệu (data-driven)** cho Module Game (`move(steps=1)`, `turn_left()`, `turn_right()`, `pick()`, `drop()`, `use_switch()`, `is_blocked()`, `has_item()`, `scan_tile()`, `send_code(value)`, `get_crates()`) — đảm bảo cả 5 chương (kể cả Biến, List và Hàm `return`) đều tương tác trực quan trên đảo gạch 2.5D. *[Đề xuất mặc định]*
   - **Đầu ra chuẩn (`ExecutionResult`):**
     - `steps: TraceStep[]` — Mỗi `TraceStep` là snapshot bất biến gồm: `stepIndex`, `line`, `event` (`assign` | `branch` | `loop` | `call` | `return` | `print` | `world_action`), `explanationVi` (câu giải thích ngắn tiếng Việt cho đúng dòng vừa chạy), `variables` (theo scope), `callStack`, `output`, `worldState` (trạng thái robot, ô gạch, vật phẩm, cổng, khối năng lượng).
     - `error?: FriendlyError` — Lỗi tiếng Việt kèm `line`, `hint`, `rawCode`.

2. **`src/components/visualizer/` — Sơ đồ thực thi từng dòng (Cột trái — nửa dưới):**
   - **Variable Inspector:** Hiển thị biến theo từng scope với badge kiểu dữ liệu (`int`, `str`, `bool`, `list`), highlight biến vừa thay đổi ở bước hiện tại.
   - **Control Flow & Condition Card:** Hiển thị phép so sánh vừa đánh giá (ví dụ `energy >= 3` → `3 >= 3` → `True ✓`) hoặc bộ đếm vòng lặp (`i = 2 / range(0, 5)`).
   - **Call Stack View:** Hiển thị ngăn xếp gọi hàm khi học Chương 5 (`def`).
   - **Console Output:** Khu vực in kết quả `print()`.

3. **`src/components/iso-stage/` — Khung cảnh 2.5D Isometric (Cột phải):**
   - Dùng **SVG 2.5D Isometric** (kết hợp Framer Motion / CSS transitions cho chuyển động mượt) với hệ trục isometric chuẩn `(x, y, z) -> (screenX, screenY)`.
   - **2 chế độ hiển thị chung một engine đồ họa:**
     - *Lab Mode (Module 1 — Học — Cảnh thiết kế riêng theo bài):* Mỗi bài học dùng một **sân khấu 2.5D khai báo riêng (Interactive Lesson Scene)** được trau chuốt khớp đúng chủ đề bài học và gắn trực tiếp với các biến/nút của bài đó; người học được chỉnh sửa giá trị, biểu thức, điều kiện, số vòng lặp trong code mẫu để thấy mô hình 2.5D phản hồi ngay lập tức:
       - **Biến** = Khối/hộp năng lượng có nhãn tên & giá trị phát sáng khi cập nhật.
       - **Điều kiện `if/else`** = Cổng phân luồng có đèn tín hiệu Xanh/Đỏ và cầu năng lượng đổi hướng.
       - **Vòng lặp `for/while`** = Băng chuyền / vòng lặp tuần hoàn có bộ đếm bước sáng lên từng nhịp.
       - **Danh sách `list`** = Dãy khay chứa gắn nhãn chỉ số `0, 1, 2...` có hiệu ứng thêm/bớt phần tử.
       - **Hàm `def`** = Trạm máy thu nhỏ nhận đầu vào (tham số) và xuất đầu ra (`return`).
     - *Puzzle Mode (Module 2 — Game):* Đảo gạch 2.5D Isometric với chú **Robot mini**, ô mục tiêu, tường/vực, công tắc, cổng logic, trạm đọc/nhập mã (`scan_tile`/`send_code`), băng chuyền khay (`get_crates`), tinh thể năng lượng. Mỗi màn chơi chạy trên **1 bản đồ cố định rõ ràng** để tua từng bước 1-1 dễ hiểu; điều kiện thắng hỗ trợ kết hợp trạng thái đảo 2.5D và kiểm tra `output`/`variable`/`return` khi cần. *[Đề xuất mặc định]*
   - Tương tác: Hover/click vào khối biến hoặc đối tượng trên sân khấu 2.5D để xem chú thích ngắn (tooltip).

4. **`src/components/editor/` — Trình soạn thảo Code (Cột trái — nửa trên):**
   - Dùng **CodeMirror 6** (nhẹ, hỗ trợ Python syntax highlighting).
   - Hỗ trợ **2 chế độ:**
     - *Read/Interactive Learn Mode (Module 1):* Highlight dòng đang chạy theo `currentStep.line`, cho phép người học sửa thử giá trị để thấy mô hình 2.5D đổi theo.
     - *Scaffolding & Free Code Mode (Module 2):* Hỗ trợ khóa các dòng cố định và chỉ mở các ô/vùng điền khuyết (cho màn đầu chương), hoặc mở toàn bộ editor (cho màn sau chương).
   - Thanh điều khiển chung phía dưới: `Về đầu`, `Lùi 1 bước`, `Chạy / Tạm dừng`, `Bước tiếp`, thanh chọn `Tốc độ (0.5x – 2x)`.

5. **`src/content/` — Dữ liệu bài học & màn chơi (Data-driven JSON/TS):**
   - Tách riêng dữ liệu 5 chương (10–15 bài học Module 1 + 15–20 màn chơi Module 2 bằng tiếng Việt) thành file cấu hình khai báo (declarative TypeScript/JSON), dễ thêm bài mới mà không đụng vào logic engine. Toàn bộ nội dung bài học, bản đồ, gợi ý và lời giải mẫu sẽ được soạn trong kế hoạch triển khai và kiểm chứng bằng bộ test tự động. *[Đề xuất mặc định]*
   - Mỗi bài học gồm: tiêu đề, mục tiêu ngắn, đoạn code mẫu, giải thích từng dòng, cấu hình sân khấu 2.5D (Lab Mode), câu hỏi kiểm tra hiểu nhanh (tùy chọn).
   - Mỗi màn chơi gồm: đề bài, bản đồ đảo 2.5D (ma trận gạch + vị trí robot + mục tiêu), chế độ editor (`fill-blank` | `debug` | `free`), code khởi tạo, điều kiện thắng, ngưỡng chấm 1–3 sao, danh sách gợi ý theo cấp độ.

6. **`src/lib/firebase/` & Lưu tiến độ (Hybrid Local + Cloud):**
   - **Chế độ Khách (Guest):** Tự động lưu tiến độ vào `localStorage` dưới cùng schema dữ liệu.
   - **Chế độ Đăng nhập (Firebase Auth):** Khi đăng nhập Google hoặc Email/Password, tự động hợp nhất (merge) tiến độ từ `localStorage` lên Firestore (giữ kết quả cao nhất: bài đã hoàn thành, số sao cao nhất của mỗi màn).
   - **Cấu trúc Firestore & Mô hình Tin cậy (Trust Model MVP):** *[Đề xuất mặc định]*
     - `users/{uid}`: hồ sơ người dùng (`displayName`, `photoURL`, `theme`, `createdAt`, `updatedAt`).
     - `users/{uid}/progress/{itemId}`: trạng thái từng bài học/màn chơi (`type`: `lesson` | `level`, `completed`, `stars`, `bestCode`, `updatedAt`).
     - `leaderboard/{uid}`: bản ghi công khai nhẹ (`displayName`, `photoURL`, `totalStars`, `completedLevels`, `updatedAt`) phục vụ truy vấn Top Bảng xếp hạng nhanh mà không lộ dữ liệu riêng tư.
     - Cho bản MVP, client ghi trực tiếp vào `users/{uid}` và `leaderboard/{uid}` dưới sự kiểm soát chặt của `firestore.rules` (chỉ ghi `uid` của chính mình, ép kiểu dữ liệu, giới hạn `0 <= stars <= 3`, `totalStars <= MAX_MVP_STARS`, `completedLevels <= MAX_MVP_LEVELS`). Vì toàn bộ Python engine và Firebase SDK chạy phía client, ứng dụng Next.js có thể deploy gọn nhẹ lên **Vercel** hoặc **Firebase Hosting / App Hosting** mà không cần server backend riêng.

---

## 6. Trải nghiệm Điều hướng & Màn hình chính (User Flow)

1. **Trang chủ (`/`):** Giới thiệu ngắn gọn, chọn nhanh vào **Module 1 (Học trực quan)** hoặc **Module 2 (Thử thách Game)**, kèm nút *Tiếp tục bài đang học* nếu đã có tiến độ.
2. **Bản đồ lộ trình 5 chương (`/learn` và `/play`):** Hiển thị 5 chương theo hành trình trực quan, trạng thái đã hoàn thành, số sao đạt được (không khóa cứng quá gắt: người học có thể xem trước bài học, còn màn chơi mở tuần tự theo chương hoặc mở tự do tùy chọn).
3. **Không gian Học (`/learn/[chapter]/[lessonId]`):** Bố cục 2 cột (Code + Sơ đồ thực thi | Sân khấu 2.5D Lab Mode) + thanh điều khiển từng bước + nút chuyển sang màn thử thách tương ứng.
4. **Không gian Chơi (`/play/[chapter]/[levelId]`):** Bố cục 2 cột (Đề bài + Code Editor + Sơ đồ thực thi | Đảo gạch 2.5D Puzzle Mode + Robot) + nút Chạy/Bước tiếp + nút Gợi ý + Modal tổng kết 1–3 sao khi qua màn.
5. **Hồ sơ & Bảng xếp hạng (`/profile`, `/leaderboard`):** Thống kê tiến độ 5 chương, tổng sao, huy hiệu hoàn thành chương và bảng xếp hạng học viên.

---

## 7. Những phần giao cho Builder tự quyết định (Left to the Builder)

- **Thiết kế chi tiết bảng màu & Typography:** Chọn cặp font sắc nét hỗ trợ đầy đủ dấu tiếng Việt (ví dụ: `Be Vietnam Pro` / `Plus Jakarta Sans` cho UI + `JetBrains Mono` cho code) và hệ biến màu Light/Dark hài hòa với phong cách Cozy Isometric Lab.
- **Chi tiết toán học phép chiếu Isometric & Animation:** Tỷ lệ ô gạch 2:1, thứ tự vẽ z-index (painter's algorithm), easing curves cho robot và khối năng lượng.
- **Chi tiết cấu trúc thư mục nội bộ Next.js, state management** (ví dụ Zustand hoặc React Context) và bộ unit test cho Python Interpreter (đảm bảo toàn bộ 5 chương chạy đúng và không có lỗi biên).
- **Cấu hình `firestore.rules` và index Firestore** theo chuẩn bảo mật (sử dụng `firestore-rules-author` khi triển khai).

---

## 8. Quy trình xác minh trước khi bàn giao (Verification Criteria)

- Unit test bao phủ đầy đủ 5 nhóm cú pháp Python của trình thông dịch TypeScript (biến, `if/elif/else`, `for/while` + giới hạn vòng lặp vô hạn, `list`, `def/return`) và các lỗi tiếng Việt.
- Kiểm thử tự động (level validation harness) chạy lời giải mẫu của toàn bộ 10–15 bài học (Module 1) và 15–20 màn chơi (Module 2) qua trình thông dịch TypeScript để đảm bảo 100% màn chơi giải được, đạt chuẩn 3 sao và chạy khớp giữa dòng code, sơ đồ thực thi và chuyển động 2.5D Isometric.
- Kiểm thử luồng Guest (`localStorage`) → Đăng nhập Firebase → Merge tiến độ lên Firestore → Hiển thị trên Bảng xếp hạng.
- Kiểm thử chế độ Sáng/Tối và responsive trên desktop & màn hình nhỏ.
