# 📚 HƯỚNG DẪN SỬ DỤNG HỆ THỐNG QUẢN LÝ BỘ CÂU HỎI

## 🎯 Tổng quan

Hệ thống quản lý bộ câu hỏi cho phép giáo viên:
- ✅ Tạo bộ câu hỏi từ file Excel/Word
- ✅ Lưu trữ bộ câu hỏi trong MongoDB (collection: `questionSet`)
- ✅ Chỉnh sửa, cập nhật bộ câu hỏi đã tạo
- ✅ Chia sẻ bộ câu hỏi công khai hoặc giữ riêng tư
- ✅ Hỗ trợ 4 loại câu hỏi: 1A, 2A, Form, Writing
- ✅ Lưu ảnh bằng GridFS (MongoDB)
- ✅ Theo dõi người tạo, ngày giờ tạo/chỉnh sửa

## 📁 Cấu trúc dữ liệu MongoDB

### Collection: `questionSet`

```javascript
{
  _id: ObjectId,
  title: String,                    // Tên bộ câu hỏi
  description: String,              // Mô tả chi tiết
  subject: String,                  // Môn học (Toán, Lý, Hóa, ...)
  tags: Array<String>,              // Tags để tìm kiếm
  isPublic: Boolean,                // Công khai hay riêng tư
  isLocked: Boolean,                // Khóa chỉnh sửa
  teacherId: String,                // ID người tạo
  createdBy: String,                // ID người tạo (alias)
  createdAt: Date,                  // Ngày tạo
  updatedAt: Date,                  // Ngày cập nhật gần nhất
  totalQuestions: Number,           // Tổng số câu hỏi
  questions: Array<Question>        // Mảng câu hỏi
}
```

### Cấu trúc Question theo từng loại

#### 1️⃣ Câu hỏi 1A (Một đáp án đúng)
```javascript
{
  _id: ObjectId,
  questionText: String,
  type: "1A",
  answer: ["Đáp án A", "Đáp án B", "Đáp án C", "Đáp án D"],
  correctAnswer: "Đáp án B",        // String - đáp án đúng
  level: "understand",              // understand, apply, analyze
  subject: String,
  difficulty: "medium",             // easy, medium, hard
  image: String                     // URL hoặc base64
}
```

#### 2️⃣ Câu hỏi 2A (Nhiều đáp án đúng)
```javascript
{
  _id: ObjectId,
  questionText: String,
  type: "2A",
  answer: ["2+8", "4+6", "5+5", "1+9"],
  correctAnswer: ["2+8", "5+5"],   // Array - nhiều đáp án đúng
  level: "understand",
  subject: String,
  difficulty: "medium",
  image: String
}
```

#### 3️⃣ Câu hỏi Form (Điền khuyết)
```javascript
{
  _id: ObjectId,
  questionText: String,
  type: "Form",
  answer: [],                       // Không có đáp án lựa chọn
  formAnswer: "8, tám, Tám, TÁM",  // String - các đáp án chấp nhận, phân tách bằng dấu phẩy
  correctAnswer: "",                // Rỗng
  level: "understand",
  subject: String,
  difficulty: "medium",
  image: String
}
```

#### 4️⃣ Câu hỏi Writing (Tự luận)
```javascript
{
  _id: ObjectId,
  questionText: String,
  type: "Writing",
  answer: [],                       // Không có đáp án lựa chọn
  correctAnswer: "",                // Rỗng - chấm thủ công
  formAnswer: "",                   // Rỗng
  level: "understand",
  subject: String,
  difficulty: "medium",
  image: String
}
```

## 🚀 Cách sử dụng

### 1. Truy cập trang Quản lý Bộ câu hỏi
- URL: `/question-set`
- Yêu cầu: Đăng nhập với tài khoản giáo viên

### 2. Tạo bộ câu hỏi mới

#### Bước 1: Upload file
- Click nút **"Tạo bộ câu hỏi mới"**
- Chọn upload từ Excel hoặc Word
- File được parse tự động

#### Bước 2: Điền thông tin
```
✅ Tên bộ câu hỏi* (bắt buộc)
✅ Môn học* (bắt buộc)
⚪ Mô tả (tùy chọn)
⚪ Tags (tùy chọn, phân cách bằng dấu phẩy)
⚪ Công khai (checkbox)
```

#### Bước 3: Lưu
- Click **"Lưu bộ câu hỏi"**
- Hệ thống tự động:
  - Lưu vào MongoDB collection `questionSet`
  - Ghi nhận teacherId, createdAt, updatedAt
  - Upload ảnh vào GridFS (nếu có)

### 3. Chỉnh sửa bộ câu hỏi

#### Cách 1: Upload lại file mới
- Click nút **"Sửa"** trên card bộ câu hỏi
- Upload file Excel/Word mới
- Cập nhật thông tin
- Click **"Cập nhật bộ câu hỏi"**

#### Cách 2: Chỉnh sửa thông tin
- Click **"Sửa"**
- Thay đổi title, description, subject, tags, isPublic
- Click **"Cập nhật"**

### 4. Xem chi tiết bộ câu hỏi
- Click nút **"Xem"** trên card
- Hiển thị:
  - Thông tin bộ câu hỏi
  - Danh sách tất cả câu hỏi với đáp án
  - Phân loại theo type (1A, 2A, Form, Writing)

### 5. Quản lý trạng thái

#### Công khai/Riêng tư
- Click icon 🌍/🔒 trên card
- Toggle giữa public và private
- Cập nhật `isPublic` và `updatedAt`

#### Xóa bộ câu hỏi
- Click nút 🗑️ trên card
- Xác nhận trong modal
- Xóa vĩnh viễn khỏi database

## 📝 Định dạng file Excel

### Cột bắt buộc
```
Question    | Câu hỏi (bắt buộc)
Type        | Loại câu hỏi: 1A, 2A, Form, Writing (tùy chọn - tự động phát hiện)
```

### Cột theo loại câu hỏi

#### 1A và 2A:
```
Answer1     | Đáp án A
Answer2     | Đáp án B
Answer3     | Đáp án C
Answer4     | Đáp án D
CorrectAnswer | Đáp án đúng
              - 1A: "Hà Nội"
              - 2A: "2+8[#]5+5" (phân tách bằng [#])
```

#### Form:
```
CorrectAnswer | Các đáp án chấp nhận, phân tách bằng [#]
              VD: "8[#]tám[#]Tám[#]TÁM"
```

#### Writing:
```
(Không cần Answer1-4, CorrectAnswer)
Chỉ cần Question và Type=Writing
```

### Cột tùy chọn
```
Image       | URL ảnh hoặc để trống
Level       | understand, apply, analyze
Subject     | Môn học
Difficulty  | easy, medium, hard
```

### Ví dụ file Excel:

| Question | Type | Answer1 | Answer2 | Answer3 | Answer4 | CorrectAnswer | Image |
|----------|------|---------|---------|---------|---------|---------------|-------|
| Thủ đô Việt Nam là gì? | 1A | Hà Nội | TP.HCM | Đà Nẵng | Huế | Hà Nội | |
| Phép tính nào bằng 10? | 2A | 2+8 | 4+6 | 5+5 | 1+9 | 2+8[#]5+5 | |
| 2 + 2 + 2 + 2 = ? | Form | | | | | 8[#]tám[#]Tám | |
| Viết đoạn văn về mùa xuân | Writing | | | | | | |

## 🎨 Giao diện người dùng

### Trang danh sách
- **Header**: Tiêu đề + nút "Tạo bộ câu hỏi mới"
- **Grid Cards**: Hiển thị các bộ câu hỏi
  - Title, Subject
  - Số câu hỏi
  - Trạng thái: 🌍 Công khai / 🔒 Riêng tư
  - Tags
  - Ngày tạo
  - Actions: 👁️ Xem | ✏️ Sửa | 🌍🔒 Toggle | 🗑️ Xóa

### Form tạo/sửa
- **Upload Section**: 
  - 📊 Excel Upload
  - 📝 Word Upload
- **Thông tin**:
  - Input: Tên bộ câu hỏi
  - Select: Môn học
  - Input: Tags
  - Textarea: Mô tả
  - Checkbox: Công khai
- **Thống kê**:
  - Tổng số câu
  - Số câu 1A, 2A, Form, Writing
- **Actions**: ❌ Hủy | 💾 Lưu/Cập nhật

## 🔧 API Endpoints

### 1. POST /api/question-set
Tạo hoặc cập nhật bộ câu hỏi

**Request Body (JSON):**
```json
{
  "title": "Bộ câu hỏi Toán lớp 10",
  "description": "Chương 1 - Hàm số",
  "subject": "Toán",
  "tags": "chương 1, hàm số",
  "isPublic": true,
  "createdBy": "teacher_user_id",
  "questionSetId": "optional_for_update",
  "questions": [
    {
      "question": "2 + 2 = ?",
      "type": "1A",
      "answer": ["2", "3", "4", "5"],
      "correctAnswer": "4",
      "level": "understand"
    }
  ]
}
```

**Response:**
```json
{
  "message": "Tạo bộ câu hỏi thành công",
  "questionSetId": "507f1f77bcf86cd799439011",
  "totalQuestions": 10,
  "created": true
}
```

### 2. GET /api/question-set
Lấy danh sách bộ câu hỏi

**Query Parameters:**
```
teacherId     - ID giáo viên (lấy bộ câu hỏi của giáo viên)
questionSetId - ID bộ câu hỏi cụ thể (lấy chi tiết)
metadata      - true/false (chỉ lấy metadata, không lấy questions)
```

**Response:**
```json
[
  {
    "_id": "507f1f77bcf86cd799439011",
    "title": "Bộ câu hỏi Toán lớp 10",
    "subject": "Toán",
    "totalQuestions": 10,
    "isPublic": true,
    "teacherName": "Nguyễn Văn A",
    "createdAt": "2024-01-01T00:00:00.000Z",
    "questions": []  // Rỗng nếu metadata=true
  }
]
```

### 3. DELETE /api/question-set/[id]
Xóa bộ câu hỏi

**Query Parameters:**
```
teacherId - ID giáo viên (để verify ownership)
```

**Response:**
```json
{
  "message": "Xóa bộ câu hỏi thành công"
}
```

### 4. PATCH /api/question-set/[id]/toggle-public
Toggle trạng thái công khai/riêng tư

**Request Body:**
```json
{
  "teacherId": "teacher_user_id"
}
```

**Response:**
```json
{
  "message": "Cập nhật trạng thái thành công",
  "isPublic": true
}
```

## 📊 Components

### 1. QuestionSetManager
**Đường dẫn**: `src/app/components/question/QuestionSetManager.tsx`

**Props:**
```typescript
{
  teacherId: string
  teacherName: string
  existingQuestionSet?: {
    _id: string
    title: string
    description?: string
    subject: string
    tags?: string[]
    isPublic: boolean
    questions: Question[]
  }
  onSuccess?: (questionSetId: string) => void
  onCancel?: () => void
}
```

**Chức năng:**
- Upload file Excel/Word
- Điền thông tin bộ câu hỏi
- Lưu/Cập nhật vào database
- Hiển thị thống kê câu hỏi

### 2. QuestionSetList
**Đường dẫn**: `src/app/components/question/QuestionSetList.tsx`

**Props:**
```typescript
{
  teacherId: string
  teacherName: string
}
```

**Chức năng:**
- Hiển thị danh sách bộ câu hỏi
- CRUD operations
- Toggle public/private
- View chi tiết

### 3. ExcelUploader (Đã cải tiến)
**Cải tiến:**
- ✅ Hỗ trợ type Writing
- ✅ Auto-detect type từ dữ liệu
- ✅ Parse formAnswer cho type Form
- ✅ Hướng dẫn 4 loại câu hỏi

## 🔒 Bảo mật

### Ownership Verification
- Chỉ teacherId tạo bộ câu hỏi mới có quyền:
  - Chỉnh sửa
  - Xóa
  - Toggle public/private

### Access Control
- Bộ câu hỏi `isPublic: true`: Mọi giáo viên xem được
- Bộ câu hỏi `isPublic: false`: Chỉ người tạo xem được

## 📈 Tính năng nâng cao (Tương lai)

- [ ] Import bộ câu hỏi từ giáo viên khác
- [ ] Clone bộ câu hỏi
- [ ] Export ra Excel/Word
- [ ] Lịch sử chỉnh sửa (version control)
- [ ] Chia sẻ với nhóm giáo viên cụ thể
- [ ] Gắn thẻ tự động bằng AI
- [ ] Phân tích độ khó câu hỏi

## 🐛 Troubleshooting

### Lỗi: "Không thể upload file"
- Kiểm tra format file (phải là .xlsx hoặc .docx)
- Kiểm tra cột Question có dữ liệu
- Kiểm tra CorrectAnswer đúng format

### Lỗi: "Không tìm thấy bộ câu hỏi"
- Verify teacherId đúng
- Kiểm tra questionSetId hợp lệ
- Kiểm tra quyền truy cập (public/private)

### Lỗi: "Không thể cập nhật"
- Verify ownership (chỉ người tạo mới sửa được)
- Kiểm tra connection MongoDB
- Check field isLocked = false

## 📞 Hỗ trợ

- Email: support@classroom.edu.vn
- Docs: /docs/question-set
- Demo: /demo/question-set
