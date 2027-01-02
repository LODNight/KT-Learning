import type { LessonGuide } from '@/types/content';

/**
 * Pedagogical mentor guides for all 30 lessons (Chapters 1-10).
 * Imported only on individual lesson pages (/learn/[chapter]/[lessonId])
 * so map/catalog client bundles remain zero-overhead.
 */
export const LESSON_GUIDES: Record<string, LessonGuide> = {
  // ── Chương 1: Biến & Kiểu dữ liệu ──
  'ch1-l1': {
    analogyVi:
      'Hãy tưởng tượng mỗi biến là một chiếc hộp có dán nhãn tên bên ngoài. Khi bạn viết `nang_luong = 100`, Python đặt giá trị 100 vào chiếc hộp tên `nang_luong` để dùng lại bất cứ lúc nào.',
    keyPointsVi: [
      'Dấu `=` trong Python là lệnh gán (đặt giá trị vào hộp), không phải phép so sánh bằng.',
      'Khi gán lại cho cùng tên biến (ví dụ `nang_luong = nang_luong - 20`), Python tính vế phải trước rồi ghi đè giá trị mới vào hộp.',
      'Hàm `print(...)` chỉ in giá trị ra màn hình Console để bạn xem, không làm thay đổi dữ liệu trong hộp.',
    ],
    syntaxTitleVi: 'Tạo, cập nhật và in biến',
    syntaxCode: 'ten_robot = "Tí Hon"\nnang_luong = 100\nnang_luong = nang_luong - 20\nprint(nang_luong)  # Kết quả: 80',
    pitfallVi:
      'Tên biến không được chứa dấu cách và không bắt đầu bằng số (viết `ten_robot`, không viết `ten robot` hay `1robot`). Văn bản luôn cần bọc trong dấu nháy `"..."`.',
    tryItVi:
      'Sau khi chạy mẫu, thử đổi `nang_luong = 100` thành `250` và trừ đi `50` xem khối năng lượng 2.5D đổi số thế nào!',
  },
  'ch1-l2': {
    analogyVi:
      'Trên sân khấu 2.5D, mỗi kiểu dữ liệu có một màu năng lượng riêng: Số (`int`/`float`) màu xanh dương để tính toán, Chuỗi (`str`) màu vàng hổ phách cho văn bản, và Logic (`bool`) màu xanh ngọc cho Đúng/Sai.',
    keyPointsVi: [
      '4 kiểu dữ liệu nền tảng: `int` (số nguyên `3`), `float` (số thực `1.5`), `str` (chuỗi `"Xin chào"`), `bool` (`True` / `False`).',
      'Khi nhân/chia `int` với `float`, Python tự giữ phần thập phân dưới dạng `float`.',
      'Muốn ghép chuỗi với số bằng dấu `+`, bắt buộc đổi số sang chuỗi bằng `str(so)`.',
    ],
    syntaxTitleVi: 'Phân biệt 4 kiểu dữ liệu & ghép chuỗi',
    syntaxCode: 'so_luong = 3          # int\ndon_gia = 1.5         # float\nsan_sang = True       # bool\nchu = "Tổng: " + str(so_luong * don_gia)',
    pitfallVi:
      'Viết `"Điểm: " + 4.5` sẽ báo lỗi `TypeError` vì Python không cộng trực tiếp chữ với số. Hãy nhớ bọc `str(4.5)`! Ngoài ra `True` / `False` phải viết hoa chữ cái đầu.',
    tryItVi:
      'Thử đổi `da_san_sang = False` hoặc bỏ hàm `str(...)` ở dòng 5 để xem thông báo lỗi tiếng Việt hướng dẫn cách sửa.',
  },
  'ch1-l3': {
    analogyVi:
      'Khi chia **17 hạt giống** vào các luống **5 hạt**, phép chia nguyên `//` đếm được **3 luống trồng đủ**, còn phép chia dư `%` cho biết **2 hạt còn lẻ** để Robot đem bổ sung.',
    keyPointsVi: [
      'Phép `/` luôn trả về số thực (`17 / 5 = 3.4`), còn `//` chỉ lấy **phần nguyên** (`3`).',
      'Phép `%` trả về **phần dư** (`17 % 5 = 2`) — cực kỳ hữu ích để kiểm tra số chẵn/lẻ (`n % 2 == 0`).',
      'Các hàm ép kiểu `int()`, `float()`, `str()` giúp chuyển đổi qua lại giữa chữ và số trước khi tính toán.',
    ],
    syntaxTitleVi: 'Chia nguyên //, chia dư % & ép kiểu',
    syntaxCode: 'so_luong = 17 // 5    # 3 luống đủ\ncon_du = 17 % 5       # 2 hạt dư\nbo_sung = int("3")    # đổi chuỗi -> số 3',
    pitfallVi:
      'Không thể ép chuỗi không phải số như `int("abc")` — Python sẽ báo `ValueError`. Ngoài ra chia cho `0` với `/`, `//`, hoặc `%` đều gây lỗi `ZeroDivisionError`.',
    tryItVi:
      'Thử đổi `hat_giong = 17` thành `20` rồi xem `con_du` trên sân khấu 2.5D chuyển về `0` thế nào!',
    predictPrompt: {
      questionVi: 'Đoán trước: kết quả của `17 // 5` và `17 % 5` lần lượt là gì?',
      optionsVi: ['3.4 và 0', '3 và 2', '2 và 3'],
      answerIndex: 1,
      explanationVi: '5 nhân 3 bằng 15 nên được 3 luống nguyên (17 // 5 = 3), và dư lại 17 - 15 = 2 hạt (17 % 5 = 2).',
    },
  },

  // ── Chương 2: Điều kiện if / elif / else ──
  'ch2-l1': {
    analogyVi:
      'Câu lệnh `if / elif / else` giống một ngã rẽ có đèn tín hiệu: nếu điều kiện đúng (đèn xanh), Robot đi vào nhánh `if`; nếu sai thì xét tiếp nhánh `elif` (nếu có); cuối cùng mới rẽ vào `else`.',
    keyPointsVi: [
      'Dùng `==` (hai dấu bằng) để so sánh bằng nhau, `!=` khác nhau, `>`, `<`, `>=`, `<=` cho số.',
      'Thêm `elif` (*else if*) ở giữa `if` và `else` khi cần kiểm tra từ 3 điều kiện trở lên.',
      'Cuối dòng `if`, `elif`, `else` bắt buộc có dấu `:` và lệnh bên trong thụt vào 4 khoảng trắng.',
    ],
    syntaxTitleVi: 'Cấu trúc rẽ nhánh if / elif / else',
    syntaxCode: 'if pin >= 50:\n    print("Đủ năng lượng!")\nelif pin >= 20:\n    print("Sắp hết pin!")\nelse:\n    print("Cần sạc thêm pin!")',
    pitfallVi:
      'Rất nhiều người mới viết nhầm `if pin = 50:` (1 dấu bằng) thay vì `if pin == 50:` (2 dấu bằng), hoặc quên dấu `:` ở cuối dòng.',
    tryItVi:
      'Thử giảm giá trị `pin` xuống dưới ngưỡng để xem cổng logic 2.5D chuyển từ đèn xanh sang đèn đỏ!',
  },
  'ch2-l2': {
    analogyVi:
      'Khi có từ 3 mức lựa chọn trở lên (như xếp hạng Vàng / Bạc / Đồng), `elif` (viết tắt của *else if*) giúp bạn kiểm tra lần lượt từng bậc từ trên xuống dưới.',
    keyPointsVi: [
      'Python kiểm tra điều kiện theo thứ tự từ trên xuống: nhánh nào Đúng đầu tiên sẽ được chạy, các nhánh dưới bị bỏ qua.',
      'Bạn có thể có bao nhiêu nhánh `elif` tùy thích giữa `if` và `else`.',
      'Nhánh `else` ở cuối là phương án dự phòng khi mọi điều kiện phía trên đều Sai.',
    ],
    syntaxTitleVi: 'Nhiều bậc điều kiện với elif',
    syntaxCode: 'if diem >= 90:\n    hang = "Vàng"\nelif diem >= 70:\n    hang = "Bạc"\nelse:\n    hang = "Đồng"',
    pitfallVi:
      'Thứ tự kiểm tra rất quan trọng! Nếu đặt `diem >= 70` lên trước `diem >= 90`, điểm 95 sẽ rơi nhầm vào hạng Bạc trước khi kịp kiểm tra 90.',
    tryItVi:
      'Thử thay đổi giá trị điểm ban đầu sang 3 mức khác nhau để quan sát đường đi qua từng cổng `if` / `elif` / `else`.',
  },
  'ch2-l3': {
    analogyVi:
      'Ba toán tử `and`, `or`, `not` giống công tắc bảo mật kép: `and` đòi hỏi cả hai khóa đều mở, `or` chỉ cần một trong hai, còn `not` đảo ngược Đúng thành Sai.',
    keyPointsVi: [
      '`A and B` chỉ Đúng khi cả A và B cùng Đúng.',
      '`A or B` Đúng khi ít nhất một trong hai (A hoặc B) Đúng.',
      '`not A` đảo ngược kết quả logic (`not False` thành `True`).',
    ],
    syntaxTitleVi: 'Kết hợp nhiều điều kiện logic',
    syntaxCode: 'if co_the and pin >= 20:\n    print("Mở cửa bảo mật!")\nif not bi_chan:\n    print("Đường thông thoáng")',
    pitfallVi:
      'Trong Python không dùng `&&`, `||`, `!` như C/JavaScript — hãy luôn viết bằng chữ tiếng Anh `and`, `or`, `not`.',
    tryItVi:
      'Thử đổi một trong hai điều kiện thành `False` rồi chạy lại để xem kết quả `and` thay đổi ra sao.',
  },

  // ── Chương 3: Vòng lặp for / while (Robot & Cây xanh) ──
  'ch3-l1': {
    analogyVi:
      'Khu vườn sinh thái có **5 luống cây giống hệt nhau**. Thay vì chép tay 5 dòng lệnh tưới cây, bạn dùng vòng lặp `for` để Robot tự quay lại tưới lần lượt từng luống từ 1 đến 5.',
    keyPointsVi: [
      '**Khi nào dùng `for`?** Khi biết trước số lượt hoặc có sẵn dãy cần duyệt (5 luống cây, 10 cảm biến).',
      '`range(1, 6)` phát ra `1, 2, 3, 4, 5` — **luôn dừng trước số 6** (số 6 bị gạch bỏ).',
      'Biến đếm `da_tuoi = 0` phải đặt **bên ngoài** vòng lặp để cộng dồn qua từng lượt.',
    ],
    syntaxTitleVi: 'Tưới 5 luống cây chỉ với vòng lặp for',
    syntaxCode: 'da_tuoi = 0\nfor luong in range(1, 6):\n    da_tuoi += 1\n    print("Tưới luống số", luong)\nprint("Tổng luống đã tưới:", da_tuoi)',
    pitfallVi:
      'Đừng nghĩ `range(1, 6)` chạy tới 6! Muốn tưới đủ 5 luống `1..5`, số dừng phải là `6`.',
    tryItVi:
      'Thử đổi `range(1, 6)` thành `range(1, 4)` rồi chạy lại để xem dãy luống cây 2.5D và dải số cập nhật thế nào.',
    predictPrompt: {
      questionVi: 'Đoán trước: đoạn code `for luong in range(1, 6):` sẽ tưới tổng cộng mấy luống cây?',
      optionsVi: ['4 luống', '5 luống (từ 1 đến 5)', '6 luống (từ 1 đến 6)'],
      answerIndex: 1,
      explanationVi: 'range(1, 6) bắt đầu từ 1 và luôn dừng trước số 6 nên chỉ chạy 5 lượt: 1, 2, 3, 4, 5.',
    },
  },
  'ch3-l2': {
    analogyVi:
      'Robot cần bơm nước vào bình tưới cho đến khi đạt **vạch 3**. Không duyệt dãy số như `for`, Robot chỉ nhìn cảm biến mực nước: *"Còn ít hơn 3 (`nuoc < 3`) thì cứ bơm tiếp!"*.',
    keyPointsVi: [
      '**Khi nào dùng `while`?** Khi lặp theo **điều kiện dừng** (chưa đủ nước, chưa gặp tường).',
      'Trước mỗi lượt, Python kiểm tra phép so sánh: `0 < 3 → Đúng`, ..., `3 < 3 → Sai` (dừng).',
      'Trong thân `while` phải có dòng cập nhật (`nuoc += 1`), nếu không Robot sẽ bơm vô hạn!',
    ],
    syntaxTitleVi: 'Bơm đủ 3 lượt nước với while',
    syntaxCode: 'nuoc = 0\nwhile nuoc < 3:\n    nuoc += 1\n    print("Bơm lượt", nuoc)\nprint("Đủ nước cho cây!")',
    pitfallVi:
      'Nếu quên `nuoc += 1`, giá trị mãi là `0` nên `0 < 3` luôn Đúng → vòng lặp vô hạn!',
    tryItVi:
      'Thử đổi `while nuoc < 3:` thành `while nuoc < 5:` để xem bình nước hình trụ 2.5D bơm thêm lượt thế nào.',
    predictPrompt: {
      questionVi: 'Đoán trước: khi `nuoc` đạt giá trị nào thì vòng lặp `while nuoc < 3:` dừng?',
      optionsVi: ['Khi nuoc == 2', 'Khi nuoc == 3 (vì 3 < 3 là Sai)', 'Không bao giờ dừng'],
      answerIndex: 1,
      explanationVi: 'Ở lượt 3, nuoc tăng từ 2 lên 3; quay lên kiểm tra 3 < 3 cho kết quả Sai nên vòng lặp dừng ngay.',
    },
  },
  'ch3-l3': {
    analogyVi:
      'Robot đi kiểm tra **6 luống cây**: luống số **3** đất đã đủ ẩm nên bỏ qua rồi đi tiếp (`continue`); tới luống số **5** bình báo cạn nước nên dừng hẳn cả lượt tưới (`break`).',
    keyPointsVi: [
      '`continue` → **↷ Bỏ qua** phần còn lại của lượt hiện tại và quay lại đầu vòng lặp (luống 4 vẫn tưới).',
      '`break` → **■ Dừng hẳn** vòng lặp gần nhất ngay lập tức (luống 6 không bao giờ chạy tới).',
      'Quan sát hai trạng thái trên mô hình 2.5D: vàng là bỏ qua 1 luống, đỏ là dừng cả hệ thống.',
    ],
    syntaxTitleVi: 'Bỏ qua luống 3 (continue) & Dừng ở luống 5 (break)',
    syntaxCode: 'da_tuoi = 0\nfor luong in range(1, 7):\n    if luong == 3:\n        continue   # Bỏ qua luống 3\n    if luong == 5:\n        break      # Dừng hẳn ở luống 5\n    da_tuoi += 1\n    print("Tưới luống", luong)\nprint(da_tuoi)     # 3 (luống 1, 2, 4)',
    pitfallVi:
      'Đừng nhầm `continue` với `break`: `continue` vẫn giữ vòng lặp chạy tiếp sang luống 4, còn `break` cắt đứt luôn cả luống 6.',
    tryItVi:
      'Thử đổi `if luong == 5:` thành `if luong == 6:` để thấy luống 5 được tưới trước khi dừng ở luống 6.',
    predictPrompt: {
      questionVi: 'Đoán trước: luống 3 bị `continue`, luống 5 bị `break` → cuối cùng `da_tuoi` bằng mấy?',
      optionsVi: ['3 (luống 1, 2, 4)', '4 (luống 1, 2, 4, 6)', '2 (luống 1, 2)'],
      answerIndex: 0,
      explanationVi: 'Luống 1 và 2 tưới bình thường; luống 3 bỏ qua; luống 4 tưới bình thường; gặp luống 5 dừng hẳn nên luống 6 chưa làm. Tổng = 3.',
    },
  },
  'ch3-l4': {
    analogyVi:
      'Khu vườn có **3 luống cây**, luống nào cũng cần bơm đủ **3 lượt nước** để nở hoa. Ta ghép `for` (B.1) bên ngoài để chọn luống và `while` (B.2) bên trong để tưới đủ 3 lượt cho từng luống!',
    keyPointsVi: [
      'Vòng lặp trong (`while`) tưới **đủ 3 lượt** cho 1 luống rồi vòng lặp ngoài (`for`) mới chuyển sang luống kế tiếp.',
      'Phải đặt `nuoc = 0` **bên trong** vòng `for` để mỗi luống mới bắt đầu lại từ 0 lượt.',
      '**Cầu nối sang thử thách M.3:** `is_blocked()` (Chương 2) kiểm tra trước mặt có tường hay không, nên `while not is_blocked():` nghĩa là *cứ đi thẳng khi chưa đụng tường*.',
    ],
    syntaxTitleVi: 'Vòng lặp lồng: 3 luống × 3 lượt nước',
    syntaxCode: 'for luong in range(1, 4):\n    nuoc = 0\n    while nuoc < 3:\n        nuoc += 1\n    print("Xong luống", luong)',
    pitfallVi:
      'Nếu đặt `nuoc = 0` ra ngoài vòng `for`, luống 2 và luống 3 sẽ thấy `nuoc == 3` sẵn rồi bỏ qua không tưới lượt nào! Trong vòng lồng, `break` chỉ thoát vòng gần nhất.',
    tryItVi:
      'Thử đưa dòng `nuoc = 0` lên trước dòng `for` rồi chạy để thấy luống 2 và luống 3 bị bỏ sót (0/3) trên khu vườn 2.5D!',
    predictPrompt: {
      questionVi: 'Đoán trước: 3 luống cây, mỗi luống bơm 3 lượt — dòng `nuoc += 1` sẽ chạy tổng cộng mấy lần?',
      optionsVi: ['6 lần (3 + 3)', '9 lần (3 × 3)', '3 lần'],
      answerIndex: 1,
      explanationVi: 'Mỗi lượt của vòng lặp ngoài (3 luống), vòng lặp trong chạy trọn 3 lần → tổng cộng 3 × 3 = 9 lần.',
    },
  },

  // ── Chương 4: Danh sách list ──
  'ch4-l1': {
    analogyVi:
      'Danh sách (`list`) giống một khay đựng đồ có đánh số ngăn từ `0, 1, 2...`. Thay vì tạo 10 biến rời rạc, bạn gom tất cả vào một khay duy nhất.',
    keyPointsVi: [
      'Tạo danh sách bằng ngoặc vuông `[...]`, các phần tử cách nhau bằng dấu phẩy.',
      'Chỉ số (index) luôn bắt đầu từ `0`: phần tử đầu tiên là `ds[0]`, phần tử cuối là `ds[-1]`.',
      'Dùng `ds.append(gia_tri)` để thêm phần tử mới vào cuối khay, và `len(ds)` để đếm số phần tử.',
    ],
    syntaxTitleVi: 'Tạo list, truy cập chỉ số & thêm phần tử',
    syntaxCode: 'kho = [10, 20, 30]\nprint(kho[0])      # 10 (ngăn đầu tiên)\nkho.append(40)     # [10, 20, 30, 40]\nprint(len(kho))    # 4',
    pitfallVi:
      'Danh sách có 3 phần tử thì chỉ số hợp lệ là `0, 1, 2` — truy cập `kho[3]` sẽ gây lỗi vượt chỉ số `IndexError`!',
    tryItVi:
      'Thử gọi thêm một lệnh `.append(...)` và in phần tử cuối bằng chỉ số âm `[-1]` trên sân khấu khay 2.5D.',
  },
  'ch4-l2': {
    analogyVi:
      'Bạn có thể đi dọc từng ngăn khay bằng `for x in ds:` để tính tổng, hoặc dùng `.pop()` như gắp món đồ trên cùng ra khỏi khay để dùng.',
    keyPointsVi: [
      '`for phan_tu in ds:` duyệt trực tiếp từng giá trị trong danh sách cực kỳ gọn gàng.',
      '`ds.pop()` vừa lấy giá trị phần tử cuối ra trả về, vừa xóa nó khỏi danh sách.',
      'Có thể dùng `min(ds)` và `max(ds)` để tìm nhanh giá trị nhỏ nhất / lớn nhất.',
    ],
    syntaxTitleVi: 'Duyệt list và lấy phần tử bằng .pop()',
    syntaxCode: 'diem = [10, 25, 15]\ntong = 0\nfor d in diem:\n    tong += d\ncuoi = diem.pop()  # Lấy 15 ra khỏi list',
    pitfallVi:
      'Gọi `.pop()` trên danh sách đang rỗng `[]` sẽ báo lỗi `IndexError`. Hãy chắc chắn danh sách còn ít nhất 1 phần tử.',
    tryItVi:
      'Thử gọi thêm một lần `.pop()` nữa và quan sát khay 2.5D co ngắn lại sau mỗi bước!',
  },
  'ch4-l3': {
    analogyVi:
      'Thay vì tự dò từng luống bằng mắt, bạn có bộ công cụ siêu nhanh cho danh sách: **kéo cắt lát** `[:3]`, **máy dò** `in`, và bộ ba thống kê `sum() / min() / max()`.',
    keyPointsVi: [
      'Cắt lát `ds[a:b]` lấy phần tử từ chỉ số `a` tới sát trước `b` và **không làm hỏng danh sách gốc**.',
      'Toán tử `gia_tri in ds` trả về `True` nếu tìm thấy, `False` nếu không.',
      'Ba hàm dựng sẵn `sum(ds)`, `min(ds)`, `max(ds)` tính tổng, nhỏ nhất và lớn nhất chỉ trong 1 dòng.',
    ],
    syntaxTitleVi: 'Slicing, toán tử in & sum/min/max',
    syntaxCode: 'nuoc = [12, 8, 25, 15, 20]\ndau = nuoc[:3]      # [12, 8, 25]\nco_25 = 25 in nuoc  # True\ntong = sum(nuoc)    # 80',
    pitfallVi:
      'Đừng nhầm `nuoc[:3]` có cả phần tử thứ 4 (chỉ số 3): Python luôn dừng **trước** chỉ số kết thúc nên chỉ lấy các vị trí `0, 1, 2`.',
    tryItVi:
      'Thử đổi `luong_nuoc[:3]` thành `luong_nuoc[2:]` để xem dãy khay mới lấy từ luống 3 tới hết!',
    predictPrompt: {
      questionVi: 'Đoán trước: `nuoc[:3]` trên `[12, 8, 25, 15, 20]` trả về danh sách nào?',
      optionsVi: ['[12, 8, 25]', '[12, 8, 25, 15]', '[15, 20]'],
      answerIndex: 0,
      explanationVi: 'Cắt lát [:3] bắt đầu từ chỉ số 0 và dừng trước chỉ số 3, nên gồm 3 phần tử đầu: [12, 8, 25].',
    },
  },
  'ch4-l4': {
    analogyVi:
      'Khu vườn thật có nhiều **hàng** và nhiều **cột** giống một bảng ô cờ. Danh sách 2 chiều chính là một danh sách lớn chứa nhiều danh sách hàng bên trong.',
    keyPointsVi: [
      'Mỗi cặp ngoặc vuông chọn một tầng: `vuon[hang]` lấy nguyên cả hàng, `vuon[hang][cot]` lấy đúng 1 ô.',
      'Chỉ số hàng và chỉ số cột đều bắt đầu từ `0`.',
      'Kết hợp `for hang in vuon:` với `sum(hang)` để duyệt toàn bộ bảng 2 chiều cực gọn.',
    ],
    syntaxTitleVi: 'Danh sách 2 chiều (hàng × cột)',
    syntaxCode: 'vuon = [\n    [2, 1, 3],  # hàng 0\n    [1, 4, 2],  # hàng 1\n]\nprint(vuon[1][1])  # 4 (hàng 1, cột 1)',
    pitfallVi:
      'Rất hay viết ngược `[cot][hang]`! Luôn nhớ quy tắc: **hàng trước, cột sau** (`vuon[hang][cot]`).',
    tryItVi:
      'Thử đổi `vuon[1][1]` thành `vuon[0][2]` để xem ô cây xanh ở góc phải hàng đầu có giá trị bao nhiêu.',
    predictPrompt: {
      questionVi: 'Đoán trước: trong `vuon = [[2, 1, 3], [1, 4, 2]]`, biểu thức `vuon[1][1]` bằng mấy?',
      optionsVi: ['1', '3', '4'],
      answerIndex: 2,
      explanationVi: 'vuon[1] là hàng thứ 2 [1, 4, 2], sau đó phần tử ở chỉ số [1] của hàng này là 4.',
    },
  },

  // ── Chương 5: Hàm def & return ──
  'ch5-l1': {
    analogyVi:
      'Hàm (`def`) giống một nút công thức chế tạo: bạn định nghĩa các bước một lần duy nhất, sau đó chỉ cần gọi tên hàm kèm nguyên liệu (tham số) để tái sử dụng nhiều lần.',
    keyPointsVi: [
      'Khai báo hàm bằng `def ten_ham(tham_so):` — phần thân hàm phải thụt lề 4 khoảng trắng.',
      'Định nghĩa hàm (`def`) chưa chạy các lệnh bên trong ngay; chúng chỉ chạy khi bạn gọi `ten_ham(...)`.',
      'Tham số giúp cùng một hàm xử lý được nhiều dữ liệu đầu vào khác nhau.',
    ],
    syntaxTitleVi: 'Định nghĩa và gọi hàm cơ bản',
    syntaxCode: 'def chao_robot(ten):\n    print("Xin chào,", ten)\n\nchao_robot("Tí Hon")\nchao_robot("Bão Tố")',
    pitfallVi:
      'Nhớ khai báo `def` ở phía trên trước khi gọi hàm, và truyền đúng số lượng đối số mà hàm yêu cầu.',
    tryItVi:
      'Thử gọi hàm thêm một lần nữa với tham số mới và xem Trạm Hàm 2.5D nhận đầu vào mới.',
  },
  'ch5-l2': {
    analogyVi:
      '`print()` chỉ chiếu kết quả lên màn hình cho người xem, còn `return` giao hẳn sản phẩm về cho chương trình để cất vào biến hoặc tính tiếp.',
    keyPointsVi: [
      'Lệnh `return gia_tri` trả kết quả về nơi gọi hàm và kết thúc hàm ngay lập tức.',
      'Nếu hàm không có `return`, giá trị trả về mặc định là `None`.',
      'Ta có thể lưu kết quả trả về vào biến: `kq = tinh_diem(4, 5)`.',
    ],
    syntaxTitleVi: 'Trả giá trị về bằng return',
    syntaxCode: 'def tinh_tong(a, b):\n    return a + b\n\nket_qua = tinh_tong(6, 9)  # ket_qua = 15\nprint(ket_qua)',
    pitfallVi:
      'Lỗi kinh điển: viết `print(a + b)` bên trong hàm thay vì `return a + b`, khiến biến nhận được giá trị `None`!',
    tryItVi:
      'Thử thay `return` bằng `print(...)` rồi chạy để thấy bệ đầu ra `return` 2.5D và biến nhận về `None`.',
  },
  'ch5-l3': {
    analogyVi:
      'Giống một dây chuyền xưởng Robot: hàm lớn `thong_ke_vuon()` giao việc tính tổng cho hàm phụ `tinh_tong()`, nhận lại kết quả rồi đóng gói cả **tổng** lẫn **trung bình** trả về cùng lúc.',
    keyPointsVi: [
      'Khi hàm A gọi hàm B, khung A **tạm dừng ở dưới** trên Call Stack và chờ khung B chạy xong phía trên.',
      'Dùng `return (a, b)` để trả về nhiều kết quả trong một bộ giá trị (`tuple`).',
      'Bên ngoài có thể tách ngay thành hai biến: `tong_nuoc, muc_tb = thong_ke_vuon(...)`.',
    ],
    syntaxTitleVi: 'Hàm gọi hàm & trả về tuple',
    syntaxCode: 'def tinh_tong(ds):\n    return sum(ds)\n\ndef thong_ke_vuon(ds):\n    tong = tinh_tong(ds)\n    return (tong, tong // len(ds))\n\na, b = thong_ke_vuon([10, 20, 30])',
    pitfallVi:
      'Khi tách biến `a, b = ham()`, số biến ở vế trái phải khớp đúng số phần tử hàm trả về — nếu lệch sẽ báo lỗi khi unpack.',
    tryItVi:
      'Thử thêm phần tử `40` vào danh sách `[10, 20, 30, 40]` và theo dõi tháp Call Stack 2 tầng bên 2.5D!',
    predictPrompt: {
      questionVi: 'Đoán trước: khi `tinh_tong(ds)` đang chạy bên trong `thong_ke_vuon(ds)`, tháp Call Stack có mấy tầng?',
      optionsVi: ['1 tầng', '2 tầng (thong_ke_vuon ở dưới, tinh_tong ở trên)', '3 tầng'],
      answerIndex: 1,
      explanationVi: 'Khung thong_ke_vuon được đẩy vào trước và nằm chờ ở dưới; khi gọi tinh_tong, khung mới chồng lên trên nên có 2 tầng.',
    },
  },

  // ── Chương 6: Chuỗi nâng cao & Slicing ──
  'ch6-l1': {
    analogyVi:
      'Chuỗi (`str`) giống một băng chữ cái đánh số từ `0`. Phép cắt lát `s[a:b]` giống chiếc kéo cắt lấy đúng đoạn từ vị trí `a` đến sát trước `b`.',
    keyPointsVi: [
      '`s[start:end]` lấy các ký tự từ `start` đến `end - 1` (không bao gồm `end`).',
      'Bỏ trống đầu `s[:3]` nghĩa là lấy từ đầu; bỏ trống cuối `s[2:]` là lấy tới hết chuỗi.',
      'Cú pháp `s[::-1]` (bước nhảy `-1`) đảo ngược toàn bộ chuỗi chỉ trong 1 biểu thức!',
    ],
    syntaxTitleVi: 'Cắt lát Slicing & đảo ngược chuỗi',
    syntaxCode: 'ma = "KT-2026-OK"\nnam = ma[3:7]     # "2026"\ndao = "ROBOT"[::-1]  # "TOBOR"',
    pitfallVi:
      'Chuỗi trong Python là bất biến (immutable): không thể sửa từng ký tự bằng `s[0] = "A"`, mà phải tạo chuỗi mới.',
    tryItVi:
      'Thử đổi chỉ số cắt lát `[start:end]` trong code mẫu và quan sát các ô ký tự nổi sáng trên băng 2.5D.',
  },
  'ch6-l2': {
    analogyVi:
      'Dữ liệu ngoài thực tế thường bị nhiễu (dư khoảng trắng, lẫn chữ hoa/thường). Các phương thức `.strip()`, `.upper()`, `.replace()` giống dây chuyền làm sạch bản tin.',
    keyPointsVi: [
      '`.strip()` cắt sạch khoảng trắng thừa ở hai đầu chuỗi.',
      '`.upper()` đổi toàn bộ sang CHỮ IN HOA; `.lower()` đổi sang chữ thường.',
      '`.replace(cu, moi)` thay thế toàn bộ đoạn chữ cũ bằng đoạn mới — và có thể nối chuỗi lệnh: `s.strip().upper()`.',
    ],
    syntaxTitleVi: 'Chuẩn hóa văn bản nhiễu',
    syntaxCode: 'tho = "  robot-xanh  "\nsach = tho.strip().upper()\nmoi = sach.replace("XANH", "VIP")\n# Kết quả: "ROBOT-VIP"',
    pitfallVi:
      'Gọi `s.upper()` mà không gán lại (`s = s.upper()`) sẽ không làm thay đổi biến `s` gốc vì chuỗi là bất biến!',
    tryItVi:
      'Thử nối thêm `.replace(...)` vào chuỗi mẫu để đổi một từ khác trong bản tin.',
  },
  'ch6-l3': {
    analogyVi:
      '`.split(",")` chặt một chuỗi dài thành danh sách (`list`) các mảnh nhỏ, còn `"-".join(ds)` dán các mảnh trong danh sách lại thành một chuỗi hoàn chỉnh.',
    keyPointsVi: [
      '`"10,20,30".split(",")` trả về danh sách chuỗi `["10", "20", "30"]`.',
      'Khi muốn tính toán trên các mảnh số tách ra, nhớ chuyển từng phần tử bằng `int(x)`.',
      '`"-".join(["A", "B", "C"])` ghép danh sách chuỗi thành `"A-B-C"`.',
    ],
    syntaxTitleVi: 'Chuyển đổi qua lại str ↔ list',
    syntaxCode: 'ban_tin = "10,25,15"\ncac_so = ban_tin.split(",")   # ["10", "25", "15"]\nghep = " + ".join(cac_so)     # "10 + 25 + 15"',
    pitfallVi:
      'Hàm `.join()` chỉ ghép được danh sách chứa chuỗi (`str`) — nếu danh sách có số nguyên `int`, phải đổi bằng `str()` trước.',
    tryItVi:
      'Thử đổi dấu phân tách trong `.join(...)` thành `" | "` và chạy lại xem kết quả in ra.',
  },
  'ch6-l4': {
    analogyVi:
      'Cảm biến độ ẩm trong vườn gửi về một dòng chữ lộn xộn như `" luong_3 | do_am:85% | tot "`. Bạn giống một bộ lọc tín hiệu: cắt sạch nhiễu, tách đúng mảnh cần dùng rồi đổi thành số thật để Robot xử lý.',
    keyPointsVi: [
      'Nối lệnh `.strip().split("|")` giúp cắt khoảng trắng hai đầu và chặt chuỗi thành danh sách trong 1 dòng.',
      'Dùng `.replace(cu, "")` để xóa bỏ nhãn `"do_am:"` và ký hiệu `"%"` không cần thiết.',
      'Luôn bọc `int(...)` sau khi làm sạch để chuyển chuỗi `"85"` thành con số có thể so sánh `>` / `<`.',
    ],
    syntaxTitleVi: 'Quy trình giải mã bản tin cảm biến',
    syntaxCode: 'phan = ban_tin.strip().split("|")\nchu = phan[1].strip().replace("do_am:", "").replace("%", "")\ndo_am = int(chu)   # 85',
    pitfallVi:
      'Nếu quên `.replace("%", "")` mà gọi thẳng `int("85%")`, Python sẽ báo `ValueError` vì ký tự `%` không phải chữ số!',
    tryItVi:
      'Thử đổi `85%` thành `42%` trong bản tin mẫu và xem băng ký tự 2.5D biến đổi từng bước.',
    predictPrompt: {
      questionVi: 'Đoán trước: `phan[1]` sau lệnh `" luong_3 | do_am:85% | tot ".strip().split("|")` có giá trị gì?',
      optionsVi: ['"luong_3 "', '" do_am:85% "', '"85"'],
      answerIndex: 1,
      explanationVi: 'Chỉ số [0] là "luong_3 ", chỉ số [1] là phần giữa " do_am:85% " (vẫn còn dấu cách sát dấu |).',
    },
  },

  // ── Chương 7: Từ điển dict, Tuple & Set ──
  'ch7-l1': {
    analogyVi:
      'Từ điển (`dict`) giống một tủ khóa thông minh: thay vì tìm theo số thứ tự `0, 1, 2`, bạn mở trực tiếp ngăn tủ bằng tên khóa (`key`), ví dụ `kho["xanh"]`.',
    keyPointsVi: [
      'Cú pháp tạo từ điển: `{"khoa": gia_tri, ...}` nằm trong ngoặc nhọn `{}`.',
      'Tra cứu nhanh theo khóa bằng `d[khoa]`; gán `d[khoa] = moi` để thêm mới hoặc cập nhật.',
      'Mỗi khóa trong một từ điển là duy nhất.',
    ],
    syntaxTitleVi: 'Tạo, tra cứu và cập nhật dict',
    syntaxCode: 'gia = {"do": 10, "xanh": 25}\nprint(gia["xanh"])   # 25\ngia["vang"] = 40     # Thêm khóa mới\ngia["do"] = 15       # Cập nhật khóa cũ',
    pitfallVi:
      'Truy cập `gia["tim"]` khi khóa `"tim"` không tồn tại sẽ gây lỗi `KeyError` làm dừng chương trình!',
    tryItVi:
      'Thử thêm một màu tinh thể mới vào từ điển mẫu và xem ngăn tủ khóa 2.5D tự mở thêm ô mới.',
  },
  'ch7-l2': {
    analogyVi:
      'Phương thức `.get(khoa, mac_dinh)` giống bảo vệ lịch sự: nếu ngăn khóa có sẵn thì lấy giá trị ra, nếu chưa có thì trả về giá trị mặc định (như `0`) thay vì báo lỗi.',
    keyPointsVi: [
      '`d.get(k, 0)` an toàn tuyệt đối, không bao giờ gây `KeyError`.',
      'Mẫu đếm tần suất kinh điển: `dem[x] = dem.get(x, 0) + 1`.',
      'Dùng `for k in d:` để duyệt qua tất cả các khóa, hoặc `d.values()` để lấy danh sách giá trị.',
    ],
    syntaxTitleVi: 'Đếm tần suất an toàn với .get()',
    syntaxCode: 'dem = {}\nfor mau in ["do", "xanh", "do"]:\n    dem[mau] = dem.get(mau, 0) + 1\n# dem = {"do": 2, "xanh": 1}',
    pitfallVi:
      'Viết `dem[mau] = dem[mau] + 1` khi `mau` xuất hiện lần đầu sẽ báo `KeyError`. Luôn dùng `dem.get(mau, 0) + 1`!',
    tryItVi:
      'Thử thêm vài màu trùng lặp vào danh sách đầu vào để xem bảng tần suất 2.5D tự tăng đếm.',
  },
  'ch7-l3': {
    analogyVi:
      'Tuple `(x, y)` giống một chiếc hộp niêm phong khóa cứng tọa độ: không thể sửa nhầm phần tử bên trong, và có thể mở hộp gán nhanh cho nhiều biến cùng lúc (Unpacking).',
    keyPointsVi: [
      'Tuple viết bằng ngoặc tròn `(...)`, dùng cho dữ liệu cố định như tọa độ `(cot, hang)` hay màu RGB.',
      'Tuple là bất biến (immutable) — gán `t[0] = 9` sẽ báo lỗi `TypeError`.',
      'Unpacking cực gọn: `cot, hang = vi_tri` tách ngay 2 giá trị vào 2 biến trong 1 dòng.',
    ],
    syntaxTitleVi: 'Tuple bất biến & Unpacking',
    syntaxCode: 'vi_tri = (3, 5)\ncot, hang = vi_tri   # cot = 3, hang = 5\ndich = (cot + 2, hang)',
    pitfallVi:
      'Khi unpack, số lượng biến ở vế trái phải bằng đúng số phần tử của tuple ở vế phải, nếu không sẽ báo `ValueError`.',
    tryItVi:
      'Thử viết thêm dòng `vi_tri[0] = 9` rồi chạy để thấy Python bảo vệ tính bất biến của tuple như thế nào.',
  },
  'ch7-l4': {
    analogyVi:
      'Tập hợp (`set`) giống bộ lọc trùng siêu tốc: thả 100 thẻ bài có nhiều bản sao vào `set()`, nó tự động giữ lại đúng mỗi loại 1 thẻ duy nhất.',
    keyPointsVi: [
      'Dùng `set(danh_sach)` để loại bỏ toàn bộ phần tử trùng lặp chỉ trong 1 dòng.',
      'Dùng `.add(x)` để thêm phần tử mới (nếu đã có rồi thì `set` bỏ qua, không nhân bản).',
      'Kiểm tra tồn tại `x in tap_hop` và đếm số phần tử duy nhất bằng `len(tap_hop)`.',
    ],
    syntaxTitleVi: 'Lọc trùng bằng set()',
    syntaxCode: 'ma = ["A1", "B2", "A1", "C3"]\nduy_nhat = set(ma)   # {"A1", "B2", "C3"}\nduy_nhat.add("D4")\nprint(len(duy_nhat)) # 4',
    pitfallVi:
      'Tập hợp rỗng phải tạo bằng `set()` chứ không phải `{}` (vì `{}` là từ điển `dict` rỗng!).',
    tryItVi:
      'Thử gọi `.add()` với một mã đã có sẵn và một mã mới để quan sát kệ `set` trên sân khấu 2.5D.',
  },
  'ch7-l5': {
    analogyVi:
      'Thay vì mở từng ngăn tủ hạt giống riêng lẻ, `kho.items()` mở luôn cả danh sách cặp `(tên_hạt, số_lượng)` để bạn vừa tính tổng vừa tìm loại nhiều nhất trong một lần đi.',
    keyPointsVi: [
      '`kho.items()` trả về các cặp tuple `(khóa, giá_trị)` — duyệt bằng `for cap in kho.items():` rồi tách `ten, so = cap`.',
      'Giữ hai biến kỷ lục song song (`muc_cao`, `nhieu_nhat`) để vừa biết số lớn nhất vừa biết tên khóa đó.',
      'Kỹ thuật quét dict + cập nhật kỷ lục dùng cực nhiều trong báo cáo thống kê và bảng xếp hạng.',
    ],
    syntaxTitleVi: 'Duyệt dict.items() & tìm khóa lớn nhất',
    syntaxCode: 'for cap in kho.items():\n    ten, so = cap\n    tong += so\n    if so > muc_cao:\n        muc_cao = so\n        nhieu_nhat = ten',
    pitfallVi:
      'Đừng quên cập nhật cả hai biến `muc_cao` **và** `nhieu_nhat` bên trong khối `if` — thiếu một trong hai sẽ cho tên loại hạt sai!',
    tryItVi:
      'Thử thêm `"lan": 25` vào `kho` và theo dõi tủ khóa 2.5D đổi quán quân `nhieu_nhat`!',
    predictPrompt: {
      questionVi: 'Đoán trước: trong `kho = {"sen": 12, "cuc": 5, "hong": 18}`, `tong_hat` và `nhieu_nhat` bằng gì?',
      optionsVi: ['35 và "hong"', '30 và "sen"', '18 và "cuc"'],
      answerIndex: 0,
      explanationVi: 'Tổng 12 + 5 + 18 = 35, và khóa có số lượng lớn nhất (18 > 12 > 5) là "hong".',
    },
  },

  // ── Chương 8: Hàm nâng cao & Đệ quy ──
  'ch8-l1': {
    analogyVi:
      'Tham số mặc định giống chế độ "tự động": nếu người gọi không truyền giá trị, hàm tự dùng mức chuẩn cài sẵn; còn nếu có truyền thì dùng giá trị mới.',
    keyPointsVi: [
      'Gán mặc định ngay trong khai báo: `def tinh_diem(so_vien, thuong=5):`.',
      'Biến tạo bên trong hàm là biến cục bộ (local), chỉ sống khi hàm đang chạy.',
      'Hàm có thể đọc biến toàn cục (global) khai báo bên ngoài.',
    ],
    syntaxTitleVi: 'Tham số mặc định & phạm vi biến',
    syntaxCode: 'def tinh_diem(so_vien, thuong=5):\n    return so_vien * 10 + thuong\n\nprint(tinh_diem(3))      # 35 (thuong=5)\nprint(tinh_diem(3, 20))  # 50 (thuong=20)',
    pitfallVi:
      'Tham số có giá trị mặc định luôn phải đặt ở cuối danh sách tham số (không được viết `def f(a=1, b):`).',
    tryItVi:
      'Thử đổi giá trị mặc định `thuong=5` thành `thuong=10` và xem sự thay đổi giữa hai lần gọi hàm.',
  },
  'ch8-l2': {
    analogyVi:
      'Đệ quy giống chuỗi búp bê Nga lồng nhau: mỗi hàm mở ra một bài toán nhỏ hơn (`n - 1`) chồng tầng lên tháp Call Stack, cho tới khi chạm con búp bê nhỏ nhất (Base Case) thì trả kết quả ngược lên.',
    keyPointsVi: [
      'Mọi hàm đệ quy bắt buộc có 2 phần: **Điểm dừng (Base Case)** và **Bước gọi đệ quy** tiến gần về điểm dừng.',
      'Mỗi lần tự gọi chính nó, tháp Call Stack tăng thêm 1 tầng để ghi nhớ giá trị `n` riêng của tầng đó.',
      'Khi chạm `if n <= 1: return 1`, tháp bắt đầu thu gọn dần và nhân ngược kết quả lên.',
    ],
    syntaxTitleVi: 'Hàm đệ quy tính giai thừa n!',
    syntaxCode: 'def giai_thua(n):\n    if n <= 1:             # Điểm dừng\n        return 1\n    return n * giai_thua(n - 1)',
    pitfallVi:
      'Quên điểm dừng (`if n <= 1: return 1`) sẽ làm hàm tự gọi vô tận và nổ lỗi `MAX_CALL_DEPTH`!',
    tryItVi:
      'Bấm từng bước trên code mẫu để xem thanh Call Stack 2.5D leo từ `giai_thua(4)` → `(3)` → `(2)` → `(1)` rồi thu gọn lại!',
  },
  'ch8-l3': {
    analogyVi:
      'Dãy Fibonacci chia mỗi bài toán thành 2 nhánh con (`fibo(n-1)` và `fibo(n-2)`). Quan sát tháp Call Stack nở ra rồi thu lại giúp bạn hiểu cách máy tính giải bài toán phân nhánh.',
    keyPointsVi: [
      'Quy luật Fibonacci: `f(0) = 0`, `f(1) = 1`, và `f(n) = f(n-1) + f(n-2)`.',
      'Python luôn tính trọn nhánh trái `fibo(n - 1)` trước rồi mới tính tiếp nhánh phải `fibo(n - 2)`.',
      'Với `n` nhỏ, đệ quy cực kỳ trực quan và dễ kiểm chứng từng bước.',
    ],
    syntaxTitleVi: 'Đệ quy 2 nhánh Fibonacci',
    syntaxCode: 'def fibo(n):\n    if n <= 1:\n        return n\n    return fibo(n - 1) + fibo(n - 2)\nprint(fibo(4))  # 3',
    pitfallVi:
      'Nếu quên `return` trước `fibo(n - 1) + fibo(n - 2)`, hàm sẽ trả về `None` và gây lỗi khi cộng!',
    tryItVi:
      'Thử đổi `fibo(4)` thành `fibo(5)` để thấy số bước và chiều cao tháp Call Stack tăng lên thế nào.',
  },

  // ── Chương 9: OOP class ──
  'ch9-l1': {
    analogyVi:
      '`class` là **bản thiết kế** trên giấy (chưa có Robot nào chạy), còn `object` là từng **Robot thật** được lắp ráp từ bản thiết kế đó với tên và mức pin hoàn toàn riêng biệt.',
    keyPointsVi: [
      'Khai báo lớp bằng `class TenLop:` (quy ước viết hoa chữ cái đầu).',
      'Phương thức `__init__(self, ...)` tự động chạy khi tạo đối tượng mới để gắn thuộc tính ban đầu.',
      'Từ khóa `self` đại diện cho chính đối tượng đang được tạo (`self.ten = ten`).',
    ],
    syntaxTitleVi: 'Bản thiết kế class & tạo đối tượng',
    syntaxCode: 'class Robot:\n    def __init__(self, ten, pin):\n        self.ten = ten\n        self.pin = pin\n\nr1 = Robot("Tí Hon", 80)',
    pitfallVi:
      'Tên hàm khởi tạo có **hai** dấu gạch dưới ở mỗi đầu: `__init__` (không phải `_init_`), và tham số đầu tiên luôn là `self`.',
    tryItVi:
      'Thử tạo thêm đối tượng `r3 = Robot("Sao Băng", 60)` để thấy xưởng OOP 2.5D xuất hiện thực thể thứ 3!',
  },
  'ch9-l2': {
    analogyVi:
      'Thuộc tính là những gì đối tượng **có** (`self.muc`), còn Phương thức (Method) là những gì đối tượng **làm được** (`p.sac(35)`).',
    keyPointsVi: [
      'Phương thức là hàm viết bên trong `class`, luôn nhận `self` làm tham số đầu tiên.',
      'Khi gọi `p.sac(35)`, Python tự động truyền `p` vào `self`, bạn chỉ cần truyền `35`.',
      'Sửa `self.muc += them` sẽ cập nhật trực tiếp trạng thái bên trong của đối tượng đó.',
    ],
    syntaxTitleVi: 'Viết phương thức cập nhật trạng thái',
    syntaxCode: 'class Pin:\n    def __init__(self, muc):\n        self.muc = muc\n    def sac(self, them):\n        self.muc += them',
    pitfallVi:
      'Viết `muc += them` thay vì `self.muc += them` sẽ báo lỗi `NameError` vì thiếu `self.` trước tên thuộc tính!',
    tryItVi:
      'Thử gọi `p.sac(10)` thêm lần nữa rồi in `p.muc` để thấy thuộc tính thay đổi liên tục.',
  },
  'ch9-l3': {
    analogyVi:
      'Khi bạn cần quản lý cả một đội Robot hay nhiều trạm năng lượng, chỉ cần đặt các đối tượng vào một `list` rồi dùng vòng lặp `for` điều phối hàng loạt.',
    keyPointsVi: [
      'Đối tượng (`object`) có thể lưu trong danh sách giống hệt số hay chuỗi: `[Tram("A", 15), Tram("B", 25)]`.',
      'Trong vòng lặp `for t in doi:`, biến `t` lần lượt đại diện cho từng đối tượng để đọc `t.nang_luong`.',
      'Cách gom `list` + `class` là nền tảng của hầu hết ứng dụng và game thực tế.',
    ],
    syntaxTitleVi: 'Duyệt danh sách đối tượng',
    syntaxCode: 'doi = [Tram("A", 15), Tram("B", 25)]\ntong = 0\nfor t in doi:\n    tong += t.nang_luong',
    pitfallVi:
      'Đừng cộng trực tiếp `tong += t` (cộng số với đối tượng) — hãy đọc đúng thuộc tính số `t.nang_luong`!',
    tryItVi:
      'Thử thêm `Tram("C", 30)` vào danh sách `doi` và kiểm tra tổng mới trên sân khấu 2.5D.',
  },
  'ch9-l4': {
    analogyVi:
      'Kế thừa `class RobotVip(Robot):` giống nâng cấp từ bản thiết kế cũ: `RobotVip` thừa hưởng miễn phí mọi thuộc tính của `Robot` và chỉ cần viết lại phần năng lực mới.',
    keyPointsVi: [
      'Đặt tên lớp cha trong ngoặc tròn: `class LopCon(LopCha):`.',
      'Lớp con tự động dùng lại `__init__` và các phương thức của lớp cha nếu không viết lại.',
      'Ghi đè (Override): định nghĩa phương thức cùng tên ở lớp con để thay đổi cách tính riêng.',
    ],
    syntaxTitleVi: 'Kế thừa đơn & ghi đè phương thức',
    syntaxCode: 'class Robot:\n    def __init__(self, diem):\n        self.diem = diem\n    def tinh_thuong(self):\n        return self.diem\n\nclass RobotVip(Robot):\n    def tinh_thuong(self):\n        return self.diem * 2',
    pitfallVi:
      'Lớp cha phải được khai báo phía trên lớp con trước khi kế thừa, nếu không Python sẽ báo `NameError`.',
    tryItVi:
      'Thử đổi hệ số nhân trong `RobotVip.tinh_thuong` thành `* 3` và so sánh hai kết quả in ra.',
  },
  'ch9-l5': {
    analogyVi:
      'Trong khu vườn thật, **Robot** và **Cây xanh** là hai đối tượng độc lập nhưng tương tác với nhau: khi Robot tưới 20 đơn vị nước, bình của Robot giảm 20 và độ ẩm của đúng chậu cây đó tăng thêm 20.',
    keyPointsVi: [
      'Phương thức của lớp này có thể nhận một đối tượng thuộc lớp khác làm tham số (`def tuoi(self, cay, luong):`).',
      'Bên trong phương thức, `self` trỏ tới Robot đang tưới, còn `cay` trỏ tới đúng đối tượng `CayXanh` được truyền vào.',
      'Thay đổi `cay.do_am += luong` cập nhật trực tiếp trạng thái thật của `cay_sen` bên ngoài!',
    ],
    syntaxTitleVi: 'Hai đối tượng tương tác với nhau',
    syntaxCode: 'class RobotTuoi:\n    def tuoi(self, cay, luong):\n        self.nuoc -= luong\n        cay.do_am += luong\n\nrobot.tuoi(cay_sen, 20)',
    pitfallVi:
      'Không được viết `self.do_am += luong` vì `do_am` thuộc về `cay`, không phải của `RobotTuoi`!',
    tryItVi:
      'Thử gọi thêm `robot.tuoi(cay_sen, 15)` lần thứ hai và xem cả hai thực thể 2.5D cập nhật cùng lúc.',
    predictPrompt: {
      questionVi: 'Đoán trước: sau `robot.tuoi(cay_sen, 20)` (ban đầu nước 50, độ ẩm 30), hai giá trị mới là gì?',
      optionsVi: ['nước 30, độ ẩm 50', 'nước 50, độ ẩm 50', 'nước 30, độ ẩm 30'],
      answerIndex: 0,
      explanationVi: 'self.nuoc giảm 50 - 20 = 30, còn cay.do_am tăng 30 + 20 = 50.',
    },
  },

  // ── Chương 10: try/except & Thuật toán ──
  'ch10-l1': {
    analogyVi:
      'Khối `try / except` giống **cầu chì an toàn** trong nhà: nếu câu lệnh trong `try` gặp sự cố (như đổi `"???"` sang số), cầu chì `except` ngắt lỗi êm ái để cả chương trình không bị sập.',
    keyPointsVi: [
      'Đặt đoạn code có nguy cơ lỗi (như `int(x)` hoặc phép chia `a / b`) vào trong khối `try:`.',
      'Chỉ rõ loại lỗi cần bắt (`except ValueError:`, `except ZeroDivisionError:`) để xử lý đúng tình huống.',
      'Khi không có lỗi, nhánh `except` được bỏ qua hoàn toàn.',
    ],
    syntaxTitleVi: 'Bắt lỗi an toàn với try / except',
    syntaxCode: 'try:\n    so = int(du_lieu)\nexcept ValueError:\n    print("Dữ liệu không phải số!")',
    pitfallVi:
      'Bắt nhầm loại lỗi (ví dụ gặp `ValueError` nhưng lại viết `except KeyError:`) sẽ không hứng được lỗi và chương trình vẫn dừng.',
    tryItVi:
      'Thử thêm một chuỗi hỏng nữa vào `du_lieu` và quan sát cầu chì 2.5D bật sáng mỗi khi hứng lỗi!',
  },
  'ch10-l2': {
    analogyVi:
      'Tìm kiếm nhị phân (Binary Search) giống cách bạn tra từ điển giấy: mở ngay trang giữa, thấy nhỏ hơn thì bỏ hẳn nửa bên trái, chỉ tìm nửa bên phải — nhanh hơn dò từng trang gấp nhiều lần!',
    keyPointsVi: [
      'Điều kiện tiên quyết: danh sách **phải được sắp xếp tăng dần sẵn**.',
      'Mỗi bước tính `giua = (trai + phai) // 2` và loại bỏ ngay một nửa không gian tìm kiếm.',
      'Vòng lặp chạy khi `while trai <= phai:` (nhớ dấu `<=` để không bỏ sót phần tử cuối cùng!).',
    ],
    syntaxTitleVi: 'Khung thuật toán Tìm kiếm nhị phân',
    syntaxCode: 'trai = 0\nphai = len(mang) - 1\nwhile trai <= phai:\n    giua = (trai + phai) // 2\n    if mang[giua] == muc_tieu:\n        break\n    elif mang[giua] < muc_tieu:\n        trai = giua + 1\n    else:\n        phai = giua - 1',
    pitfallVi:
      'Viết `while trai < phai:` (thiếu dấu `=`) là lỗi kinh điển khiến thuật toán tìm trượt khi mục tiêu nằm ở biên!',
    tryItVi:
      'Thử đổi `can_tim = 50` thành `10` hoặc `60` và xem con trỏ `trai / giua / phai` co hẹp trên sàn cột 2.5D.',
  },
  'ch10-l3': {
    analogyVi:
      'Sắp xếp nổi bọt (Bubble Sort) so sánh từng cặp cột năng lượng đứng cạnh nhau: cột bên trái cao hơn thì đổi chỗ sang phải, cứ thế cột cao nhất sẽ "nổi" dần về cuối hàng.',
    keyPointsVi: [
      'Dùng 2 vòng lặp lồng nhau: vòng ngoài `i` đếm lượt, vòng trong `j` quét từng cặp liền kề `j` và `j + 1`.',
      'Khi `mang[j] > mang[j + 1]`, hoán đổi hai phần tử qua biến trung gian `tam`.',
      'Sau mỗi lượt `i`, phần tử lớn nhất còn lại đã đứng đúng vị trí cuối nên vòng trong chỉ cần chạy đến `n - 1 - i`.',
    ],
    syntaxTitleVi: 'Hoán đổi trong Bubble Sort',
    syntaxCode: 'if mang[j] > mang[j + 1]:\n    tam = mang[j]\n    mang[j] = mang[j + 1]\n    mang[j + 1] = tam',
    pitfallVi:
      'Nếu không dùng biến `tam` mà viết thẳng `mang[j] = mang[j + 1]`, giá trị cũ của `mang[j]` sẽ bị ghi đè mất ngay lập tức!',
    tryItVi:
      'Thử đổi dấu `>` thành `<` ở dòng 5 để xem các cột năng lượng 2.5D tự sắp xếp giảm dần!',
  },
  'ch10-l4': {
    analogyVi:
      'Trước khi tưới vườn, Robot làm 2 việc thực tế: quét toàn bộ dãy cảm biến để **tìm luống khô nhất**, và dùng **cầu chì `try/except`** bảo vệ phép chia trung bình phòng trường hợp cảm biến trả về danh sách rỗng.',
    keyPointsVi: [
      'Để tìm vị trí nhỏ nhất, luôn giữ biến chỉ số `vi_tri_min = 0` rồi so sánh từ `i = 1` đến hết mảng.',
      'Khi `do_am[i] < do_am[vi_tri_min]`, cập nhật `vi_tri_min = i`.',
      'Khối `try / except ZeroDivisionError:` đảm bảo `sum(do_am) // len(do_am)` không bao giờ sập nếu mảng rỗng.',
    ],
    syntaxTitleVi: 'Quét tìm cực tiểu & chia an toàn',
    syntaxCode: 'vi_tri_min = 0\nfor i in range(1, len(do_am)):\n    if do_am[i] < do_am[vi_tri_min]:\n        vi_tri_min = i\ntry:\n    tb = sum(do_am) // len(do_am)\nexcept ZeroDivisionError:\n    tb = 0',
    pitfallVi:
      'Đừng khởi tạo `vi_tri_min = 100` (sẽ gây lỗi `IndexError` khi tra `do_am[100]`) — luôn bắt đầu bằng chỉ số hợp lệ đầu tiên là `0`!',
    tryItVi:
      'Thử đổi `do_am = []` (hoặc thêm số `5` vào cuối mảng) để kiểm tra cả cầu chì lẫn con trỏ `vi_tri_min`.',
    predictPrompt: {
      questionVi: 'Đoán trước: trong `do_am = [65, 20, 80, 15, 70]`, `vi_tri_min` cuối cùng bằng mấy?',
      optionsVi: ['1 (giá trị 20)', '3 (giá trị 15)', '15 (giá trị nhỏ nhất)'],
      answerIndex: 1,
      explanationVi: 'vi_tri_min lưu CHỈ SỐ (không phải giá trị): số nhỏ nhất là 15 nằm ở vị trí thứ 4 nên chỉ số là 3.',
    },
  },
};

export function getLessonGuide(lessonId: string): LessonGuide | undefined {
  return LESSON_GUIDES[lessonId];
}
