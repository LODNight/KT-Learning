# KT-Learning — Kiến trúc Chương trình Python Toàn Diện (10 Chương)

**Ngày lập:** 2026-12-29  
**Vai trò thiết kế:** `kt-learning-architect`  
**Trạng thái:** Sẵn sàng phê duyệt  
**Triết lý sư phạm:** I Do (*Module 1 Học trực quan 2.5D*) → We Do (*Điền khuyết & Gỡ lỗi*) → You Do (*Tự viết & Màn Boss tổng hợp*), triển khai **từng chương một** theo quy trình 4 chặng `kt-lesson-pipeline`.

---

## 1. Tổng quan Lộ trình 10 Chương (3 Chặng phát triển)

| Chặng | Chương | Trạng thái | Bài học (M1) | Màn chơi (M2) | Màn Boss | Ẩn dụ 2.5D Isometric (`LabSceneType`) |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| **Chặng 1: Nền tảng** | **Ch1:** Biến & Kiểu dữ liệu | ✅ Đã xong | 2 | 3 | — | Khối năng lượng biến (`variables`) |
| *(Đã hoàn thiện)* | **Ch2:** Điều kiện `if / elif / else` | ✅ Đã xong | 3 | 4 | — | Cổng logic rẽ nhánh (`branching`) |
| | **Ch3:** Vòng lặp `for / while` | ✅ Đã xong | 3 | 4 | — | Đường ray vòng lặp (`loop`) |
| | **Ch4:** Danh sách `list` | ✅ Đã xong | 2 | 3 | — | Khay đánh chỉ số (`list`) |
| | **Ch5:** Hàm `def` & `return` | ✅ Đã xong | 2 | 3 | — | Trạm hàm & Call Stack (`function`) |
| **Chặng 2: Dữ liệu & Tư duy** | **Ch6:** Chuỗi (`str`) nâng cao & Slicing | 🔜 Chương tiếp | 3 | 4 | 🏆 Boss Ch6 | Băng chữ cái & Kéo cắt lát (`list` / `string`) |
| *(Triển khai từng chương)* | **Ch7:** Từ điển (`dict`), Tuple & Set | 📋 Kế hoạch | 4 | 5 | 🏆 Boss Ch7 | Tủ khóa Key–Value phát sáng (`dict` — mới) |
| | **Ch8:** Hàm nâng cao & Đệ quy | 📋 Kế hoạch | 3 | 4 | 🏆 Boss Ch8 | Tháp tầng Call Stack đệ quy (`function` nâng cấp) |
| **Chặng 3: Kỹ sư Python** | **Ch9:** Lập trình hướng đối tượng (`class`) | 📋 Kế hoạch | 4 | 5 | 🏆 Boss Ch9 | Bản thiết kế & Xưởng lắp Robot (`oop` — mới) |
| *(Chuyên sâu)* | **Ch10:** Xử lý lỗi (`try/except`) & Thuật toán | 📋 Kế hoạch | 3 | 4 | 🏆 Boss Tổng | Cầu chì an toàn & Sàn sắp xếp (`algo` — mới) |
| **TỔNG CỘNG** | **10 Chương Python Core** | | **29 bài** | **39 màn** | **5 Boss** | **8 ẩn dụ 2.5D trực quan** |

> **Lưu ý tiến độ & Firestore:** Mỗi khi hoàn tất thêm một chương mới, cập nhật `MAX_MVP_LEVELS`, `MAX_MVP_STARS` (`levels * 3`) trong `src/types/progress.ts` và đồng bộ ngưỡng tối đa trong `firestore.rules` qua `firestore-rules-author`.

---

## 2. Bản thiết kế chi tiết 5 Chương mở rộng (Ch6 → Ch10)

### Chương 6: Chuỗi (`str`) nâng cao & Cắt lát (Slicing)
- **Màu chủ đề:** `#06b6d4` (Cyan)
- **Kiến thức nền (Prerequisites):** Ch1–Ch5 (`str`, chỉ số `[0]`, `for`, `list`, `def`).
- **Mở rộng Python Engine (`src/engine/python/`):**
  - Cắt lát chuỗi & list: `s[start:end]`, `s[:end]`, `s[start:]`, `s[::-1]`.
  - Phương thức chuỗi: `.upper()`, `.lower()`, `.strip()`, `.split(sep?)`, `.replace(old, new)`, `sep.join(list)`.
  - Phép toán `in` kiểm tra chuỗi con (`"abc" in s`).
- **Mở rộng 2.5D Lab:** Dùng dãy ô ký tự đánh chỉ số kèm khung cắt lát nổi bật đoạn `[start:end]` (nâng cấp từ `list` scene hoặc `string` scene).

| ID | Loại | Tiêu đề | Mục tiêu Bloom & Khái niệm (<= 2/bài) |
| :--- | :--- | :--- | :--- |
| `ch6-l1` | Học | Truy cập ký tự & Cắt lát Slicing | **Hiểu & Áp dụng:** Cắt chuỗi bằng `s[a:b]`, `s[:n]`, `s[::-1]` (đảo ngược). |
| `ch6-l2` | Học | Làm sạch & biến đổi văn bản | **Áp dụng:** Dùng `.strip()`, `.upper()`, `.lower()`, `.replace()` để chuẩn hóa tín hiệu nhiễu. |
| `ch6-l3` | Học | Tách chuỗi `split()` và ghép `join()` | **Phân tích:** Chuyển qua lại giữa `str` và `list` để xử lý chuỗi mã lệnh có dấu phẩy/khoảng trắng. |
| `ch6-lv1` | `fill-blank` | Cắt lấy mã bí mật | Dùng slicing `ma[2:6]` để tách mã từ chuỗi tín hiệu của trạm `scan_tile()`. |
| `ch6-lv2` | `debug` | Lỗi chuỗi bất biến & dấu cách thừa | Gỡ lỗi chuỗi có khoảng trắng thừa (`" mo "`) và thử sửa trực tiếp `s[0] = "M"` (immutable). |
| `ch6-lv3` | `free` | Tách lệnh di chuyển từ bản tin | Đọc chuỗi `"3,2,4"` bằng `scan_tile()`, `.split(",")`, chuyển `int()` rồi cộng tổng gửi mở cổng. |
| `ch6-lv4` | 🏆 **Boss** | Giải mật thư đảo ngược | Nhận bản tin nhiễu có khoảng trắng + chữ thường + bị đảo ngược → làm sạch, đảo lại, cắt mã và mở 2 cổng về đích! |

---

### Chương 7: Từ điển (`dict`), Tuple & Set
- **Màu chủ đề:** `#6366f1` (Indigo)
- **Kiến thức nền:** Ch1–Ch6.
- **Mở rộng Python Engine (`src/engine/python/`):**
  - Kiểu dữ liệu `dict` (`{"a": 1}`), truy cập/gán `d[k]`, `.get(k, default)`, `.keys()`, `.values()`, `k in d`, `del d[k]`.
  - Kiểu `tuple` (`(x, y)` bất biến + unpacking `x, y = pos`) và `set` (`set(list)`, `.add()`, loại trùng lặp).
- **Mở rộng 2.5D Lab:** Thêm `sceneType: 'dict'` — **Tủ khóa Key–Value 2.5D** (ngăn kéo gắn biển khóa `Key` phát sáng khi tra cứu/cập nhật `Value`).

| ID | Loại | Tiêu đề | Mục tiêu Bloom & Khái niệm |
| :--- | :--- | :--- | :--- |
| `ch7-l1` | Học | Từ điển `dict`: Khóa và Giá trị | **Nhận biết & Áp dụng:** Tạo `dict`, tra cứu `d[key]`, thêm/cập nhật cặp `key: value`. |
| `ch7-l2` | Học | Tra cứu an toàn `.get()` & duyệt `dict` | **Áp dụng:** Dùng `.get(k, 0)` tránh `KeyError` và duyệt `for k in d:` để đếm tần suất. |
| `ch7-l3` | Học | Tuple bất biến & Unpacking tọa độ | **Phân biệt:** Khi nào dùng `(x, y)` thay vì `[x, y]`; tách nhanh `x, y = vi_tri`. |
| `ch7-l4` | Học | Tập hợp `set` — Lọc trùng siêu tốc | **Áp dụng:** Dùng `set()` loại bỏ mã trùng lặp và kiểm tra tồn tại nhanh bằng `in`. |
| `ch7-lv1` | `fill-blank` | Tra cứu bảng mật mã màu | Điền lệnh tra `bang_ma[mau]` từ từ điển cho sẵn để mở cổng. |
| `ch7-lv2` | `debug` | Tránh sập vì thiếu khóa (`KeyError`) | Sửa lỗi tra khóa không tồn tại bằng `.get(k, 0)` để tính đúng tổng năng lượng. |
| `ch7-lv3` | `free` | Đếm kho tinh thể bằng `dict` | Đọc `get_crates()` gồm các màu lặp lại, dùng `dict` đếm số lượng từng màu và gửi số lượng màu nhiều nhất. |
| `ch7-lv4` | `free` | Lọc mã trùng với `set` | Loại bỏ các mã nhiễu trùng lặp từ kho kiện hàng bằng `set()`, đếm số mã duy nhất bằng `len()` để mở khóa. |
| `ch7-lv5` | 🏆 **Boss** | Kho báu đa trạm (Dict + Set + Tuple) | Kết hợp đọc danh sách kiện hàng, lọc duy nhất, tra bảng điểm `dict`, tính tổng điểm và mở cổng về đích! |

---

### Chương 8: Hàm nâng cao & Đệ quy (Recursion)
- **Màu chủ đề:** `#f43f5e` (Rose)
- **Kiến thức nền:** Ch1–Ch7 (đặc biệt Ch5 `def`/`return` & Call Stack).
- **Mở rộng Python Engine (`src/engine/python/`):**
  - Tham số mặc định (`def buoc(n=1):`).
  - Hỗ trợ đệ quy mượt mà trên Call Stack (đã có `MAX_CALL_DEPTH = 64`, nâng cấp hiển thị tầng ngăn xếp).
- **Mở rộng 2.5D Lab:** Nâng cấp `function` scene hiển thị **Tháp tầng Call Stack 2.5D** chồng lên nhau khi đi xuống đệ quy và thu gọn dần khi `return` ngược lên!

| ID | Loại | Tiêu đề | Mục tiêu Bloom & Khái niệm |
| :--- | :--- | :--- | :--- |
| `ch8-l1` | Học | Tham số mặc định & Phạm vi biến | **Hiểu & Áp dụng:** Thiết kế hàm linh hoạt với `param=default` và hiểu rõ biến cục bộ vs toàn cục. |
| `ch8-l2` | Học | Đệ quy là gì? Điểm dừng (Base Case) | **Phân tích:** Quan sát hàm tự gọi chính nó (đếm ngược / giai thừa `n!`) và vai trò sống còn của Base Case. |
| `ch8-l3` | Học | Đệ quy trên cây số & Fibonacci | **Đánh giá:** Theo dõi tháp Call Stack nở ra và thu lại khi tính tổng lồng nhau / dãy Fibonacci nhỏ. |
| `ch8-lv1` | `fill-blank` | Hàm có tham số mặc định | Hoàn thiện tham số mặc định `def tien_va_nhat(so_buoc=1):` để dùng lại cho cả đoạn ngắn và đoạn dài. |
| `ch8-lv2` | `debug` | Đệ quy quên điểm dừng! | Chạy thử thấy lỗi `MAX_CALL_DEPTH`, bổ sung `if n <= 1: return 1` để tính đúng giai thừa mở cổng. |
| `ch8-lv3` | `free` | Tính tổng đệ quy `tong_den(n)` | Tự viết hàm đệ quy tính tổng `1 + 2 + ... + n` từ số đọc tại trạm rồi gửi mã mở cổng. |
| `ch8-lv4` | 🏆 **Boss** | Tháp mật mã Fibonacci | Viết hàm đệ quy `fibo(n)` tính số Fibonacci thứ `n` đọc từ trạm, mở cổng, nhặt pha lê và về đích! |

---

### Chương 9: Lập trình Hướng đối tượng (OOP — `class`)
- **Màu chủ đề:** `#8b5cf6` (Violet)
- **Kiến thức nền:** Ch1–Ch8.
- **Mở rộng Python Engine (`src/engine/python/`):**
  - Cú pháp `class TenLop:`, `__init__(self, ...)`, thuộc tính `self.x`, phương thức `obj.method(...)`, kế thừa đơn giản `class Con(Cha):`.
- **Mở rộng 2.5D Lab:** Thêm `sceneType: 'oop'` — **Bản thiết kế (Blueprint) & Các thực thể Robot 2.5D** (một bảng xanh Blueprint sinh ra nhiều đối tượng độc lập có thanh thuộc tính riêng).

| ID | Loại | Tiêu đề | Mục tiêu Bloom & Khái niệm |
| :--- | :--- | :--- | :--- |
| `ch9-l1` | Học | `class` là bản thiết kế, `object` là sản phẩm | **Nhận biết & Hiểu:** Định nghĩa `class Robot:`, hàm khởi tạo `__init__(self, ...)` và tạo 2 đối tượng độc lập. |
| `ch9-l2` | Học | Phương thức (Method) & từ khóa `self` | **Áp dụng:** Viết phương thức `sac_pin(self, muc)` thay đổi trạng thái riêng của từng đối tượng. |
| `ch9-l3` | Học | Tương tác giữa nhiều đối tượng | **Phân tích:** Truyền đối tượng vào hàm / lưu danh sách đối tượng `[r1, r2]` để quản lý đội Robot. |
| `ch9-l4` | Học | Kế thừa (`class Con(Cha)`) cơ bản | **Tổng hợp:** Tạo `RobotBay(Robot)` thừa hưởng thuộc tính cũ và mở rộng năng lực mới. |
| `ch9-lv1` | `fill-blank` | Lắp ráp đối tượng Pin năng lượng | Hoàn thiện `__init__(self, muc_pin)` để tạo đối tượng và đọc thuộc tính `pin.muc_pin` gửi mã mở cổng. |
| `ch9-lv2` | `debug` | Quên `self` trong phương thức | Gỡ lỗi thiếu `self` khi truy cập thuộc tính bên trong phương thức của `class`. |
| `ch9-lv3` | `free` | Xây lớp `KhoPhaLe` | Tự viết lớp `KhoPhaLe` có phương thức `them(gia_tri)` và `tong()`, nhặt 3 pha lê lưu vào đối tượng rồi mở cổng. |
| `ch9-lv4` | `free` | Kế thừa `RobotVip(Robot)` | Tạo lớp con ghi đè phương thức tính điểm nhân đôi để vượt cổng bảo mật. |
| `ch9-lv5` | 🏆 **Boss** | Chỉ huy đội Robot OOP | Thiết kế lớp `TramNangLuong`, quản lý danh sách trạm, tính tổng sản lượng mở cổng và dẫn Robot về đích! |

---

### Chương 10: Xử lý lỗi (`try / except`) & Tư duy Thuật toán
- **Màu chủ đề:** `#10b981` (Emerald)
- **Kiến thức nền:** Toàn bộ Ch1–Ch9.
- **Mở rộng Python Engine (`src/engine/python/`):**
  - Khối `try: ... except [ErrorType]: ...` (bắt `ZeroDivisionError`, `ValueError`, `IndexError`, `KeyError` hoặc `except:` chung).
- **Mở rộng 2.5D Lab:** Thêm `sceneType: 'algo'` — **Cầu chì an toàn `try/except`** + **Sàn cột năng lượng 2.5D** (các cột cao/thấp đổi chỗ trực quan khi sắp xếp và thu hẹp vùng tìm kiếm nhị phân!).

| ID | Loại | Tiêu đề | Mục tiêu Bloom & Khái niệm |
| :--- | :--- | :--- | :--- |
| `ch10-l1` | Học | Bắt lỗi an toàn với `try / except` | **Áp dụng:** Bảo vệ chương trình khỏi lỗi chia cho 0 hoặc đổi chuỗi hỏng sang `int()` bằng cầu chì `try/except`. |
| `ch10-l2` | Học | Thuật toán Tìm kiếm (Tuyến tính & Nhị phân) | **Phân tích:** So sánh quét từng ô vs chia đôi mảng đã sắp xếp (Binary Search) qua số bước thực thi. |
| `ch10-l3` | Học | Thuật toán Sắp xếp nổi bọt (Bubble Sort) | **Hiểu & Đánh giá:** Quan sát hai cột năng lượng 2.5D so sánh và hoán đổi vị trí cho đến khi tăng dần. |
| `ch10-lv1` | `fill-blank` | Đặt cầu chì chống lỗi dữ liệu nhiễu | Hoàn thiện khối `try / except` để bỏ qua kiện hàng chữ lỗi `"???"` khi cộng tổng `int()` từ `get_crates()`. |
| `ch10-lv2` | `debug` | Lỗi lệch biên trong Tìm kiếm nhị phân | Sửa điều kiện `while left <= right` và cập nhật `mid` để tìm đúng vị trí mã khóa trong kho lớn. |
| `ch10-lv3` | `free` | Sắp xếp kho kiện hàng & lấy số trung vị | Tự viết hàm sắp xếp `get_crates()` tăng dần, lấy phần tử ở giữa gửi mở cổng và về đích. |
| `ch10-lv4` | 🏆 **Boss Tổng** | Thử thách Tốt nghiệp KT-Learning | Kết hợp `try/except` lọc dữ liệu sạch → loại trùng/sắp xếp → tính mã bằng hàm/lớp → mở cổng cuối cùng hoàn thành toàn khóa Python! |

---

## 3. Lộ trình Triển khai Đề xuất (Từng chương một)

Mỗi chương mới sẽ chạy trọn vẹn **1 chu kỳ `kt-lesson-pipeline` độc lập** (Engine → 2.5D Lab → Nội dung & Boss → Automated 3-star QA → Commit & Push):

1. **Đợt 1 — Chương 6 (Chuỗi & Slicing):** Nhẹ nhất về engine, giá trị thực hành cực cao ngay sau Ch5.
2. **Đợt 2 — Chương 7 (Dict, Tuple & Set):** Bổ sung kiểu `dict`/`tuple`/`set` + sân khấu 2.5D *Tủ khóa Key–Value*.
3. **Đợt 3 — Chương 8 (Hàm nâng cao & Đệ quy):** Nâng cấp *Tháp Call Stack 2.5D* + tham số mặc định.
4. **Đợt 4 — Chương 9 (OOP `class`):** Bổ sung `class`/`self`/kế thừa + sân khấu *Bản thiết kế & Xưởng Robot*.
5. **Đợt 5 — Chương 10 (`try/except` & Thuật toán):** Bổ sung `try/except` + *Sàn cột sắp xếp 2.5D* + Màn Boss tốt nghiệp.
