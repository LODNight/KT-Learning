import type { ChapterMeta } from '@/types/content';

export const CHAPTERS: ChapterMeta[] = [
  {
    id: 'ch1',
    order: 1,
    title: 'Biến & Kiểu dữ liệu',
    subtitleVi: 'Đặt tên giá trị và điều khiển bước đầu cho Robot',
    descriptionVi:
      'Làm quen với biến như những chiếc hộp có nhãn, phân biệt số, chuỗi, đúng/sai và dùng phép tính đơn giản để dẫn Robot tới đích.',
    accentColor: '#3b82f6',
    concepts: ['Biến (=)', 'int / float / str / bool', 'print()', '//, %, ép kiểu'],
  },
  {
    id: 'ch2',
    order: 2,
    title: 'Điều kiện if / elif / else',
    subtitleVi: 'Giúp Robot tự quan sát và chọn đường đi thông minh',
    descriptionVi:
      'Học cách kiểm tra tình huống trước mặt bằng biểu thức so sánh, toán tử logic and / or / not để Robot tự rẽ nhánh linh hoạt.',
    accentColor: '#8b5cf6',
    concepts: ['if / elif / else', 'So sánh == != < >', 'and / or / not', 'is_blocked()'],
  },
  {
    id: 'ch3',
    order: 3,
    title: 'Vòng lặp for / while',
    subtitleVi: 'Tự động hóa khu vườn xanh của Robot chỉ với vài dòng mã',
    descriptionVi:
      'Cùng Robot chăm sóc Khu vườn xanh, bạn sẽ làm chủ vòng lặp for, while, continue / break và vòng lặp lồng để tự động hóa công việc lặp lại.',
    accentColor: '#f59e0b',
    concepts: ['for ... in range()', 'while điều kiện', 'continue / break', 'Vòng lặp lồng'],
  },
  {
    id: 'ch4',
    order: 4,
    title: 'Danh sách list',
    subtitleVi: 'Quản lý nhiều kiện hàng và giải mã theo thứ tự',
    descriptionVi:
      'Gom nhiều giá trị vào một danh sách gọn gàng, truy cập bằng chỉ số bắt đầu từ 0, thêm/bớt phần tử với append() / pop() và duyệt bằng vòng lặp.',
    accentColor: '#10b981',
    concepts: ['Chỉ số [0], [-1]', 'append() & pop()', 'sum() / min() / max()', 'Slicing & List 2D'],
  },
  {
    id: 'ch5',
    order: 5,
    title: 'Hàm def & return',
    subtitleVi: 'Đóng gói logic tái sử dụng như một kỹ sư thực thụ',
    descriptionVi:
      'Chia bài toán lớn thành các hàm nhỏ rõ ràng, truyền tham số đầu vào và trả kết quả về bằng return để giải những thử thách tổng hợp.',
    accentColor: '#ec4899',
    concepts: ['def & tham số', 'return giá trị', 'Phạm vi biến cục bộ', 'Hàm gọi hàm & nhiều return'],
  },
  {
    id: 'ch6',
    order: 6,
    title: 'Chuỗi nâng cao & Slicing',
    subtitleVi: 'Cắt lát, làm sạch và giải mã bản tin văn bản cho Robot',
    descriptionVi:
      'Làm chủ kỹ thuật cắt lát chuỗi [a:b:c], đảo ngược [::-1], biến đổi với strip() / upper() / replace() và chuyển đổi giữa chuỗi với danh sách bằng split() / join().',
    accentColor: '#06b6d4',
    concepts: ['Slicing [a:b], [::-1]', 'strip() / upper() / replace()', 'split() & join()', 'Phân tích bản tin'],
  },
  {
    id: 'ch7',
    order: 7,
    title: 'Từ điển dict, Tuple & Set',
    subtitleVi: 'Tra cứu siêu tốc theo khóa và lọc trùng thông minh',
    descriptionVi:
      'Làm chủ 3 cấu trúc dữ liệu cốt lõi của Python: từ điển Key–Value (dict), bộ tọa độ bất biến (tuple) và tập hợp không trùng (set).',
    accentColor: '#6366f1',
    concepts: ['dict {k: v}', '.get() & .items()', 'tuple (x, y)', 'unpacking', 'set()', '.add()'],
  },
  {
    id: 'ch8',
    order: 8,
    title: 'Hàm nâng cao & Đệ quy',
    subtitleVi: 'Tham số mặc định và tư duy chia nhỏ bài toán trên Call Stack',
    descriptionVi:
      'Nâng cấp kỹ năng viết hàm với tham số mặc định, phạm vi biến cục bộ/toàn cục và quan sát tháp Call Stack 2.5D khi hàm tự gọi chính nó (đệ quy).',
    accentColor: '#f43f5e',
    concepts: ['Tham số mặc định', 'Local vs Global', 'Đệ quy (Recursion)', 'Base Case', 'Call Stack'],
  },
  {
    id: 'ch9',
    order: 9,
    title: 'Lập trình Hướng đối tượng (OOP)',
    subtitleVi: 'Thiết kế bản vẽ class, tạo đối tượng và kế thừa thông minh',
    descriptionVi:
      'Đóng gói dữ liệu và hành động vào lớp class với __init__, từ khóa self, phương thức đối tượng và kế thừa class Con(Cha).',
    accentColor: '#8b5cf6',
    concepts: ['class & object', '__init__(self)', 'Tương tác đối tượng', 'Kế thừa class Con(Cha)'],
  },
  {
    id: 'ch10',
    order: 10,
    title: 'Xử lý lỗi try/except & Thuật toán',
    subtitleVi: 'Lập trình an toàn và tư duy tìm kiếm, sắp xếp dữ liệu',
    descriptionVi:
      'Hoàn thiện hành trình Python với cầu chì bắt lỗi try / except, thuật toán Tìm kiếm Nhị phân (Binary Search) và Sắp xếp nổi bọt (Bubble Sort).',
    accentColor: '#10b981',
    concepts: ['try / except', 'Quét tìm cực trị', 'Binary Search', 'Bubble Sort'],
  },
];
