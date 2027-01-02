import type { EditorMode, LabSceneType } from '@/types/content';
export { CHAPTERS } from './chapters';

export interface LessonCatalogItem {
  id: string;
  chapterId: string;
  order: number;
  title: string;
  subtitleVi: string;
  sceneType: LabSceneType;
}

export interface LevelCatalogItem {
  id: string;
  chapterId: string;
  order: number;
  title: string;
  descriptionVi: string;
  editorMode: EditorMode;
}

/**
 * Lightweight metadata-only catalog for Home, Learn/Play maps, and Profile.
 * Excludes starterCode, referenceSolution, initialWorld, lineExplanationsVi, and hintsVi
 * so client bundles stay small as curriculum scales to 10 chapters.
 */
export const LESSON_CATALOG: LessonCatalogItem[] = [
  { id: 'ch1-l1', chapterId: 'ch1', order: 1, title: 'Biến là những chiếc hộp có nhãn', subtitleVi: 'Lưu trữ và cập nhật thông tin cho Robot', sceneType: 'variables' },
  { id: 'ch1-l2', chapterId: 'ch1', order: 2, title: 'Kiểu dữ liệu và phép tính cơ bản', subtitleVi: 'Phân biệt int, float, bool và str', sceneType: 'variables' },
  { id: 'ch1-l3', chapterId: 'ch1', order: 3, title: 'Phép chia //, chia dư % và ép kiểu', subtitleVi: 'Chia nguyên, lấy dư và ép kiểu số', sceneType: 'variables' },
  { id: 'ch2-l1', chapterId: 'ch2', order: 1, title: 'Rẽ nhánh đơn giản với if và else', subtitleVi: 'Kiểm tra một điều kiện rồi chọn 1 trong 2 hướng', sceneType: 'branching' },
  { id: 'ch2-l2', chapterId: 'ch2', order: 2, title: 'Nhiều lựa chọn với elif', subtitleVi: 'Xếp hạng điểm số qua nhiều bậc điều kiện', sceneType: 'branching' },
  { id: 'ch2-l3', chapterId: 'ch2', order: 3, title: 'Kết hợp điều kiện với and, or, not', subtitleVi: 'Ra quyết định thông minh từ nhiều tín hiệu cùng lúc', sceneType: 'branching' },
  { id: 'ch3-l1', chapterId: 'ch3', order: 1, title: 'Vòng lặp for với range()', subtitleVi: 'Robot tưới 5 luống cây thay cho viết lặp 5 dòng', sceneType: 'loop' },
  { id: 'ch3-l2', chapterId: 'ch3', order: 2, title: 'Vòng lặp while theo điều kiện', subtitleVi: 'Bơm đủ 3 lượt nước cho cây xanh lớn lên', sceneType: 'loop' },
  { id: 'ch3-l3', chapterId: 'ch3', order: 3, title: 'Điều khiển vòng lặp với continue và break', subtitleVi: 'Luống 3 đã đủ ẩm (bỏ qua), luống 5 hết nước (dừng hẳn)', sceneType: 'loop' },
  { id: 'ch3-l4', chapterId: 'ch3', order: 4, title: 'Vòng lặp lồng: Robot tưới nhiều luống cây', subtitleVi: 'Ghép for (3 luống) và while (3 lượt nước mỗi luống)', sceneType: 'loop' },
  { id: 'ch4-l1', chapterId: 'ch4', order: 1, title: 'Tạo danh sách, chỉ số và thêm phần tử', subtitleVi: 'Gom nhiều dữ liệu vào một biến list duy nhất', sceneType: 'list' },
  { id: 'ch4-l2', chapterId: 'ch4', order: 2, title: 'Duyệt danh sách và lấy phần tử bằng pop()', subtitleVi: 'Tính toán trên toàn bộ phần tử rồi bóc phần tử cuối ra dùng', sceneType: 'list' },
  { id: 'ch4-l3', chapterId: 'ch4', order: 3, title: 'Cắt lát, tìm kiếm và tổng hợp danh sách', subtitleVi: 'Dùng slicing, toán tử in và sum/min/max', sceneType: 'list' },
  { id: 'ch4-l4', chapterId: 'ch4', order: 4, title: 'Danh sách 2 chiều — Bản đồ lưới khu vườn', subtitleVi: 'Lưu và đọc dữ liệu theo hàng và cột', sceneType: 'list' },
  { id: 'ch5-l1', chapterId: 'ch5', order: 1, title: 'Viết hàm đầu tiên với def và tham số', subtitleVi: 'Đóng gói một tác vụ quen thuộc để gọi lại nhiều lần', sceneType: 'function' },
  { id: 'ch5-l2', chapterId: 'ch5', order: 2, title: 'Trả kết quả về bằng return', subtitleVi: 'Biến hàm thành cỗ máy tính toán trả về giá trị tái sử dụng', sceneType: 'function' },
  { id: 'ch5-l3', chapterId: 'ch5', order: 3, title: 'Hàm gọi hàm & trả về nhiều giá trị', subtitleVi: 'Chia nhỏ bài toán và tách bộ kết quả', sceneType: 'function' },
  { id: 'ch6-l1', chapterId: 'ch6', order: 1, title: 'Truy cập ký tự & Cắt lát Slicing', subtitleVi: 'Cắt lấy đoạn văn bản và đảo ngược chuỗi chỉ với 1 biểu thức', sceneType: 'string' },
  { id: 'ch6-l2', chapterId: 'ch6', order: 2, title: 'Làm sạch & biến đổi văn bản', subtitleVi: 'Chuẩn hóa tín hiệu nhiễu bằng strip(), upper() và replace()', sceneType: 'string' },
  { id: 'ch6-l3', chapterId: 'ch6', order: 3, title: 'Tách chuỗi split() và ghép chuỗi join()', subtitleVi: 'Chuyển qua lại linh hoạt giữa chuỗi (str) và danh sách (list)', sceneType: 'string' },
  { id: 'ch6-l4', chapterId: 'ch6', order: 4, title: 'Phân tích bản tin cảm biến khu vườn', subtitleVi: 'Tách, làm sạch và đổi chuỗi sang số', sceneType: 'string' },
  { id: 'ch7-l1', chapterId: 'ch7', order: 1, title: 'Từ điển dict: Khóa và Giá trị', subtitleVi: 'Lưu dữ liệu theo cặp key: value giống tủ khóa có nhãn', sceneType: 'dict' },
  { id: 'ch7-l2', chapterId: 'ch7', order: 2, title: 'Tra cứu an toàn .get() và duyệt dict', subtitleVi: 'Tránh lỗi KeyError và đếm tần suất phần tử', sceneType: 'dict' },
  { id: 'ch7-l3', chapterId: 'ch7', order: 3, title: 'Tuple bất biến và Unpacking tọa độ', subtitleVi: 'Đóng gói dữ liệu cố định (x, y) và tách biến siêu gọn', sceneType: 'dict' },
  { id: 'ch7-l4', chapterId: 'ch7', order: 4, title: 'Tập hợp set — Lọc trùng siêu tốc', subtitleVi: 'Mỗi phần tử chỉ xuất hiện đúng một lần', sceneType: 'dict' },
  { id: 'ch7-l5', chapterId: 'ch7', order: 5, title: 'Thống kê kho hạt giống với dict.items()', subtitleVi: 'Duyệt cặp khóa–giá trị và tìm loại nhiều nhất', sceneType: 'dict' },
  { id: 'ch8-l1', chapterId: 'ch8', order: 1, title: 'Tham số mặc định và Phạm vi biến', subtitleVi: 'Thiết kế hàm linh hoạt với param=default và phân biệt biến cục bộ', sceneType: 'function' },
  { id: 'ch8-l2', chapterId: 'ch8', order: 2, title: 'Đệ quy là gì? Điểm dừng (Base Case)', subtitleVi: 'Hàm tự gọi chính nó trên bài toán nhỏ hơn cho đến khi chạm đáy', sceneType: 'function' },
  { id: 'ch8-l3', chapterId: 'ch8', order: 3, title: 'Đệ quy trên dãy số và Fibonacci', subtitleVi: 'Quan sát tháp Call Stack nở ra và thu gọn khi tách hai nhánh', sceneType: 'function' },
  { id: 'ch9-l1', chapterId: 'ch9', order: 1, title: 'class là bản thiết kế, object là sản phẩm', subtitleVi: 'Định nghĩa lớp với __init__(self, ...) và tạo nhiều đối tượng độc lập', sceneType: 'oop' },
  { id: 'ch9-l2', chapterId: 'ch9', order: 2, title: 'Phương thức (Method) và từ khóa self', subtitleVi: 'Gắn hành động cho đối tượng để tự cập nhật trạng thái bên trong', sceneType: 'oop' },
  { id: 'ch9-l3', chapterId: 'ch9', order: 3, title: 'Quản lý danh sách nhiều đối tượng', subtitleVi: 'Kết hợp list + class để điều phối cả đội Robot cùng lúc', sceneType: 'oop' },
  { id: 'ch9-l4', chapterId: 'ch9', order: 4, title: 'Kế thừa (class Con(Cha)) cơ bản', subtitleVi: 'Tái sử dụng bản thiết kế cũ và nâng cấp năng lực mới', sceneType: 'oop' },
  { id: 'ch9-l5', chapterId: 'ch9', order: 5, title: 'Mô phỏng Robot chăm sóc Cây xanh (OOP)', subtitleVi: 'Hai đối tượng tương tác và đổi trạng thái', sceneType: 'oop' },
  { id: 'ch10-l1', chapterId: 'ch10', order: 1, title: 'Bắt lỗi an toàn với try / except', subtitleVi: 'Lắp cầu chì bảo vệ chương trình khỏi dữ liệu hỏng hoặc chia cho 0', sceneType: 'algo' },
  { id: 'ch10-l2', chapterId: 'ch10', order: 2, title: 'Thuật toán Tìm kiếm Nhị phân (Binary Search)', subtitleVi: 'Chia đôi mảng đã sắp xếp để tìm mục tiêu chỉ trong vài bước', sceneType: 'algo' },
  { id: 'ch10-l3', chapterId: 'ch10', order: 3, title: 'Thuật toán Sắp xếp nổi bọt (Bubble Sort)', subtitleVi: 'Quan sát các cột năng lượng 2.5D so sánh và đổi chỗ tăng dần', sceneType: 'algo' },
  { id: 'ch10-l4', chapterId: 'ch10', order: 4, title: 'Cầu chì chia 0 & tìm luống khô nhất', subtitleVi: 'Kết hợp try/except với quét mảng tìm cực tiểu', sceneType: 'algo' },
];

export const LEVEL_CATALOG: LevelCatalogItem[] = [
  { id: 'ch1-lv1', chapterId: 'ch1', order: 1, title: 'Bước chân biến số', descriptionVi: 'Điền giá trị đúng cho hai biến so_buoc_nhat và so_buoc_dich để Robot tiến tới nhặt viên pha lê năng lượng rồi đi về ô đích.', editorMode: 'fill-blank' },
  { id: 'ch1-lv2', chapterId: 'ch1', order: 2, title: 'Gỡ lỗi mật mã trạm số', descriptionVi: 'Trạm dữ liệu phía trước phát ra con số 15, cổng yêu cầu mật mã gấp đôi (30). Hãy chạy thử, quan sát giá trị biến mat_ma và sửa lỗi để mở cổng!', editorMode: 'debug' },
  { id: 'ch1-lv3', chapterId: 'ch1', order: 3, title: 'Thu thập và cộng năng lượng', descriptionVi: 'Hãy tự điều khiển Robot nhặt cả 2 tinh thể (giá trị 12 và 18), lưu chúng vào hai biến, tính biến tong = a + b, in tong ra màn hình rồi đi về ô đích!', editorMode: 'free' },
  { id: 'ch2-lv1', chapterId: 'ch2', order: 1, title: 'Đọc tín hiệu bật công tắc', descriptionVi: 'Trạm dữ liệu ngay dưới chân Robot gửi tín hiệu "mo". Hãy hoàn thiện điều kiện if để Robot bật công tắc mở cổng rồi băng qua đích!', editorMode: 'fill-blank' },
  { id: 'ch2-lv2', chapterId: 'ch2', order: 2, title: 'Ngã rẽ bị ngược hướng', descriptionVi: 'Robot biết dùng is_blocked() để phát hiện bức tường trước mặt, nhưng lại rẽ nhầm hướng đâm vào tường phía Bắc! Hãy sửa lại nhánh if để Robot đi xuống nhặt pha lê và về đích.', editorMode: 'debug' },
  { id: 'ch2-lv3', chapterId: 'ch2', order: 3, title: 'Bộ giải mã 3 mức if / elif / else', descriptionVi: 'Quét mức tín hiệu muc từ trạm phía trước: nếu muc == 1 gửi mã 100, elif muc == 2 gửi mã 200, ngược lại (else) gửi mã 300. Mở cổng, nhặt ngôi sao và tiến về ô đích!', editorMode: 'free' },
  { id: 'ch2-lv4', chapterId: 'ch2', order: 4, title: 'Trạm gác hai điều kiện với and', descriptionVi: 'Cổng bảo mật chỉ mở khi Robot VỪA có thẻ từ trong túi (has_item()) VỪA thấy cổng trước mặt đang đóng (is_blocked()). Hãy nhặt thẻ, kiểm tra cả hai điều kiện bằng toán tử and rồi bật công tắc!', editorMode: 'free' },
  { id: 'ch3-lv0', chapterId: 'ch3', order: 0, title: 'Màn đệm: Điền số lượt nhặt hạt giống', descriptionVi: 'Robot chăm sóc Khu vườn xanh cần bước qua 1 ô để nhặt 1 gói hạt giống rồi về đích. Chỉ cần điền đúng số 1 vào range(0) và bấm Chạy!', editorMode: 'fill-blank' },
  { id: 'ch3-lv1', chapterId: 'ch3', order: 1, title: 'Gom hạt giống theo hàng với for', descriptionVi: 'Trên lối đi khu vườn có 4 gói hạt giống xếp thẳng hàng. Hãy dùng vòng lặp for với range(4) để Robot gom đủ cả 4 gói rồi về ô đích!', editorMode: 'fill-blank' },
  { id: 'ch3-lv2', chapterId: 'ch3', order: 2, title: 'Thoát khỏi vòng lặp vô hạn trong khu vườn', descriptionVi: 'Robot cần đi 4 bước bằng while so_buoc > 0: để nhặt bình dinh dưỡng cho cây rồi về đích. Nhớ giảm biến so_buoc -= 1 trong mỗi lượt để tránh lặp vô hạn!', editorMode: 'debug' },
  { id: 'ch3-lv3', chapterId: 'ch3', order: 3, title: 'Tuần tra 3 cạnh khu vườn (vòng lặp lồng)', descriptionVi: 'Ba gói hạt giống nằm ngay ở 3 góc khu vườn. Nhớ lại Chương 2: is_blocked() trả về True khi trước mặt là tường, nên while not is_blocked(): nghĩa là cứ đi thẳng khi chưa đụng tường! Hãy lồng while vào trong for 3 lần để nhặt đủ 3 gói và về đích.', editorMode: 'free' },
  { id: 'ch3-lv4', chapterId: 'ch3', order: 4, title: 'Lọc mẫu đất rỗng với continue', descriptionVi: 'Trên đường có 4 mẫu dinh dưỡng [10, 0, 25, 15], trong đó mẫu 0 là mẫu rỗng. Hãy dùng vòng lặp nhặt cả 4 mẫu, dùng continue để bỏ qua mẫu bằng 0 khi cộng dồn vào tong, in tong ra màn hình rồi về đích!', editorMode: 'free' },
  { id: 'ch4-lv1', chapterId: 'ch4', order: 1, title: 'Chọn đúng mật mã theo chỉ số list', descriptionVi: 'Kho kiện hàng chứa danh sách [14, 28, 42, 56]. Cổng đang yêu cầu mã 42. Hãy sửa chỉ số trong ngoặc vuông để lấy đúng phần tử thứ 3 trong danh sách!', editorMode: 'fill-blank' },
  { id: 'ch4-lv2', chapterId: 'ch4', order: 2, title: 'Gỡ lỗi vượt chỉ số danh sách', descriptionVi: 'Chương trình thêm 40 vào danh sách kiện hàng [10, 20, 30] rồi cộng tổng để gửi mã 100, nhưng đang gặp lỗi khi duyệt danh sách. Hãy chạy thử, đọc báo lỗi và sửa lại!', editorMode: 'debug' },
  { id: 'ch4-lv3', chapterId: 'ch4', order: 3, title: 'Lưu pha lê vào list & mở khóa bằng max()', descriptionVi: 'Hãy nhặt 3 tinh thể phía trên và cất từng giá trị vào một danh sách bằng .append(). Sau đó tìm giá trị lớn nhất bằng max(vat_pham), đi xuống trạm dữ liệu gửi mã đó để mở cổng về đích!', editorMode: 'free' },
  { id: 'ch5-lv1', chapterId: 'ch5', order: 1, title: 'Hoàn thiện hàm trả về với return', descriptionVi: 'Hàm tinh_ma(x) đã tính sẵn công thức x * 2 + 3 nhưng còn thiếu lệnh return nên trả về None. Hãy điền đúng lệnh return để mở cổng mật mã 17!', editorMode: 'fill-blank' },
  { id: 'ch5-lv2', chapterId: 'ch5', order: 2, title: 'Phân biệt print và return trong hàm', descriptionVi: 'Hàm tinh_nang_luong(muc, he_so) tính đúng số 24 nhưng cổng vẫn không chịu mở! Hãy chạy thử, quan sát giá trị biến ma trong bộ nhớ rồi sửa lại cho đúng.', editorMode: 'debug' },
  { id: 'ch5-lv3', chapterId: 'ch5', order: 3, title: 'Thử thách tổng hợp: Thiết kế hàm mở cổng', descriptionVi: 'Màn tốt nghiệp! Hãy viết hàm tinh_ma_cong(a, b, c) trả về tổng của 3 tham số. Điều khiển Robot đi lên nhặt 2 tinh thể (6 và 9), ghé trạm dữ liệu quét giá trị gốc (5), gọi hàm để tính mật mã 20, gửi mã mở cổng và chạm đích!', editorMode: 'free' },
  { id: 'ch6-lv1', chapterId: 'ch6', order: 1, title: 'Cắt lấy mã bí mật', descriptionVi: 'Trạm dữ liệu phát ra chuỗi "KT-2026-OK", còn cánh cổng chỉ chấp nhận phần năm "2026". Hãy sửa biểu thức cắt lát (slicing) để trích đúng 4 ký tự mật mã!', editorMode: 'fill-blank' },
  { id: 'ch6-lv2', chapterId: 'ch6', order: 2, title: 'Gỡ lỗi chuỗi bất biến & dấu cách thừa', descriptionVi: 'Trạm gửi tín hiệu "  mo-cua  ", cổng yêu cầu chữ in hoa "MO-CUA". Hãy chạy thử đoạn code, đọc lỗi Python báo về chuỗi bất biến rồi sửa lại cho đúng!', editorMode: 'debug' },
  { id: 'ch6-lv3', chapterId: 'ch6', order: 3, title: 'Tách bản tin số với split()', descriptionVi: 'Trạm dữ liệu phát chuỗi "10,25,15". Hãy tách chuỗi theo dấu phẩy bằng .split(","), chuyển từng phần tử sang số nguyên bằng int() để tính tổng (50), gửi mở cổng rồi về đích!', editorMode: 'free' },
  { id: 'ch6-lv4', chapterId: 'ch6', order: 4, title: 'Boss Chương 6: Giải mật thư đảo ngược', descriptionVi: 'Thử thách Boss! Trạm phát bản tin bị nhiễu và đảo ngược "  6202-tobOR  ". Hãy làm sạch khoảng trắng, đảo ngược chuỗi, đổi sang chữ IN HOA thành "ROBOT-2026" để mở cổng, nhặt cúp và về đích!', editorMode: 'free' },
  { id: 'ch7-lv1', chapterId: 'ch7', order: 1, title: 'Tra cứu bảng mật mã màu', descriptionVi: 'Trạm cảm biến trả về tên một màu tinh thể. Hãy điền lệnh tra cứu đúng khóa trong từ điển bang_ma để lấy mật mã mở cổng!', editorMode: 'fill-blank' },
  { id: 'ch7-lv2', chapterId: 'ch7', order: 2, title: 'Tránh sập vì thiếu khóa (KeyError)', descriptionVi: 'Kho hàng có một kiện màu lạ không nằm trong bảng điểm. Hãy chạy thử, quan sát lỗi KeyError rồi sửa cách tra cứu để tính đúng tổng điểm mở cổng!', editorMode: 'debug' },
  { id: 'ch7-lv3', chapterId: 'ch7', order: 3, title: 'Đếm kho tinh thể bằng dict', descriptionVi: 'Đọc danh sách màu kiện hàng từ get_crates(). Dùng từ điển dict để đếm số lượng từng màu, sau đó gửi số lượng lớn nhất (max) qua send_code() để mở cổng và về đích!', editorMode: 'free' },
  { id: 'ch7-lv4', chapterId: 'ch7', order: 4, title: 'Lọc mã trùng với set', descriptionVi: 'Kho hàng chứa nhiều mã kiện bị ghi lặp. Hãy dùng set() lọc ra các mã duy nhất, gửi số lượng mã khác nhau (len) cho cổng bảo mật rồi dẫn Robot về đích!', editorMode: 'free' },
  { id: 'ch7-lv5', chapterId: 'ch7', order: 5, title: '🏆 Boss Chương 7: Kho báu đa trạm', descriptionVi: 'Thử thách tổng hợp Dict + Set + Tuple! Đọc kho báu bằng get_crates(), lọc loại không trùng bằng set(), tra bảng giá (bac: 10, vang: 25, kim_cuong: 50) để tính tổng giá trị các loại duy nhất, mở cổng, nhặt pha lê và về đích!', editorMode: 'free' },
  { id: 'ch8-lv1', chapterId: 'ch8', order: 1, title: 'Hàm có tham số mặc định', descriptionVi: 'Hàm tien_va_nhat(so_buoc=1) được gọi hai lần: lần 1 không truyền đối số (đi 1 bước) và lần 2 truyền 2 (đi 2 bước). Hãy bổ sung giá trị mặc định =1 vào khai báo hàm!', editorMode: 'fill-blank' },
  { id: 'ch8-lv2', chapterId: 'ch8', order: 2, title: 'Đệ quy quên điểm dừng!', descriptionVi: 'Hàm giai_thua(n) dùng để tính mật mã 4! = 24 mở cổng nhưng đang bị tràn ngăn xếp (MAX_CALL_DEPTH). Hãy chạy thử, đọc lỗi rồi bổ sung điểm dừng cho hàm!', editorMode: 'debug' },
  { id: 'ch8-lv3', chapterId: 'ch8', order: 3, title: 'Tính tổng đệ quy tong_den(n)', descriptionVi: 'Quét số n từ trạm dữ liệu (n = 5). Tự viết hàm đệ quy tong_den(n) tính tổng 1 + 2 + ... + n (kết quả 15), gửi mã mở cổng rồi đưa Robot về đích!', editorMode: 'free' },
  { id: 'ch8-lv4', chapterId: 'ch8', order: 4, title: '🏆 Boss Chương 8: Tháp mật mã Fibonacci', descriptionVi: 'Thử thách Boss! Trạm dữ liệu gửi số n = 6. Hãy viết hàm đệ quy fibo(n) tính số Fibonacci thứ n (fibo(6) = 8), gửi mã mở cổng, nhặt pha lê và chạm đích!', editorMode: 'free' },
  { id: 'ch9-lv1', chapterId: 'ch9', order: 1, title: 'Lắp ráp đối tượng Pin năng lượng', descriptionVi: 'Lớp Pin đang thiếu dòng lưu tham số muc_pin vào self.muc_pin trong __init__. Hãy điền đúng dòng gán để đọc pin.muc_pin mở cổng!', editorMode: 'fill-blank' },
  { id: 'ch9-lv2', chapterId: 'ch9', order: 2, title: 'Quên self trong phương thức', descriptionVi: 'Phương thức tang(self, them) trong lớp BoDem đang báo lỗi khi chạy vì truy cập biến không đúng cách. Hãy chạy thử, đọc lỗi rồi sửa lại cho đúng!', editorMode: 'debug' },
  { id: 'ch9-lv3', chapterId: 'ch9', order: 3, title: 'Xây lớp KhoPhaLe', descriptionVi: 'Tự viết lớp KhoPhaLe có thuộc tính self.tong = 0, phương thức them(self, x) cộng dồn x vào self.tong. Đọc danh sách kiện hàng get_crates(), thêm từng số vào đối tượng kho, gửi kho.tong mở cổng và về đích!', editorMode: 'free' },
  { id: 'ch9-lv4', chapterId: 'ch9', order: 4, title: 'Kế thừa RobotVip(Robot)', descriptionVi: 'Lớp cha Robot đã có sẵn. Hãy viết lớp con RobotVip(Robot) ghi đè phương thức tinh_ma(self) trả về self.diem * 2. Quét điểm từ trạm (25), tạo RobotVip(diem), gửi kết quả (50) mở cổng và về đích!', editorMode: 'free' },
  { id: 'ch9-lv5', chapterId: 'ch9', order: 5, title: '🏆 Boss Chương 9: Chỉ huy đội Robot OOP', descriptionVi: 'Thử thách Boss OOP! Thiết kế lớp TramNangLuong(cong_suat) có phương thức san_luong(self) trả về self.cong_suat * 10. Đọc danh sách công suất từ get_crates(), tạo danh sách đối tượng TramNangLuong, tính tổng sản lượng (120) mở cổng, nhặt pha lê và chạm đích!', editorMode: 'free' },
  { id: 'ch10-lv1', chapterId: 'ch10', order: 1, title: 'Đặt cầu chì chống lỗi dữ liệu nhiễu', descriptionVi: 'Kho kiện hàng chứa các chuỗi số lẫn ký tự nhiễu "???". Hãy hoàn thiện dòng except để bắt ValueError và bỏ qua phần tử hỏng khi tính tổng mở cổng!', editorMode: 'fill-blank' },
  { id: 'ch10-lv2', chapterId: 'ch10', order: 2, title: 'Lỗi lệch biên trong Tìm kiếm nhị phân', descriptionVi: 'Kho đã sắp xếp [8, 16, 24, 32, 42] và cần tìm chỉ số của mã 42 (vị trí 4), nhưng thuật toán lại trả về -1! Hãy chạy thử, quan sát biến trai và phai rồi sửa lỗi điều kiện lặp.', editorMode: 'debug' },
  { id: 'ch10-lv3', chapterId: 'ch10', order: 3, title: 'Sắp xếp kho kiện hàng & lấy số trung vị', descriptionVi: 'Kho kiện hàng [40, 10, 50, 20, 30] đang lộn xộn. Hãy dùng Bubble Sort sắp xếp mảng tăng dần, sau đó lấy phần tử chính giữa (trung vị = kho[len(kho) // 2], bằng 30) gửi mở cổng và về đích!', editorMode: 'free' },
  { id: 'ch10-lv4', chapterId: 'ch10', order: 4, title: '🏆 Boss Tổng: Thử thách Tốt nghiệp KT-Learning', descriptionVi: 'Màn tốt nghiệp toàn khóa Python 10 Chương! Kho hàng chứa dữ liệu nhiễu và trùng lặp ["25", "???", "10", "25", "loi", "15"]. Hãy dùng try/except lọc ra các số nguyên hợp lệ, loại trùng bằng set(), tính tổng các số duy nhất (50), mở cổng cuối cùng, nhặt Cúp Tốt Nghiệp và về đích!', editorMode: 'free' },
];

export function getLessonCatalogByChapter(chapterId: string): LessonCatalogItem[] {
  return LESSON_CATALOG.filter((item) => item.chapterId === chapterId).sort(
    (a, b) => a.order - b.order
  );
}

export function getLevelCatalogByChapter(chapterId: string): LevelCatalogItem[] {
  return LEVEL_CATALOG.filter((item) => item.chapterId === chapterId).sort(
    (a, b) => a.order - b.order
  );
}
