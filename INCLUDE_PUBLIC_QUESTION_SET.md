# CẬP NHẬT TÍNH NĂNG XEM BỘ CÂU HỎI CÔNG KHAI

## 📝 Tóm tắt

Đã cập nhật trang **Quản lý Bộ câu hỏi** của giáo viên để cho phép xem không chỉ bộ câu hỏi của mình mà còn có thể xem được các bộ câu hỏi công khai của giáo viên khác (không bị khóa).

## ✨ Thay đổi chính

### 1. API `/api/question-set` (route.ts)

**Thêm parameter mới:** `includePublic`

**Logic mới:**
```typescript
if (teacherId && includePublic) {
  // Giáo viên xem cả bộ câu hỏi của mình + bộ câu hỏi công khai của người khác
  filter.$or = [
    { teacherId: teacherId }, // Tất cả bộ câu hỏi của giáo viên
    { 
      isPublic: true,
      $or: [
        { isLocked: { $exists: false } },
        { isLocked: false }
      ]
    }
  ]
}
```

**Các trường hợp sử dụng:**

1. **`?teacherId=xxx`** (không có includePublic)
   - Chỉ lấy bộ câu hỏi của giáo viên đó
   - Bao gồm cả private và locked

2. **`?teacherId=xxx&includePublic=true`** (MỚI)
   - Lấy bộ câu hỏi của giáo viên
   - + Bộ câu hỏi công khai của người khác (không bị khóa)

3. **`?isPublic=true`**
   - Lấy tất cả bộ câu hỏi công khai
   - Không bị khóa

4. **`?isAdmin=true`**
   - Admin xem tất cả
   - Không filter gì cả

## 🎯 Tính năng hiện có

Sau khi cập nhật, giáo viên có thể:

1. **Xem tất cả (All):**
   - ✅ Bộ câu hỏi của mình (cả public và private)
   - ✅ Bộ câu hỏi công khai của đồng nghiệp (không bị khóa)
   - ❌ Bộ câu hỏi riêng tư của người khác
   - ❌ Bộ câu hỏi công khai bị khóa của người khác

2. **Của tôi (Mine):**
   - ✅ Chỉ bộ câu hỏi của mình
   - ✅ Bao gồm cả public, private, locked

3. **Công khai (Public):**
   - ✅ Tất cả bộ câu hỏi công khai
   - ✅ Của mình + của người khác
   - ❌ Không bao gồm bộ bị khóa

## 📊 Component đã sử dụng

### 1. QuestionSetList.tsx
- **Location:** `src/app/components/question/QuestionSetList.tsx`
- **Đã có sẵn:** Logic filter phía frontend
- **API call:** `?teacherId=${teacherId}&includePublic=true&metadata=true`

### 2. QuestionBankSelector.tsx
- **Location:** `src/app/components/test/QuestionBankSelector.tsx`
- **Đã có sẵn:** Logic filter và sử dụng `includePublic=true`
- **API call:** `?teacherId=${teacherId}&includePublic=true&metadata=true`

### 3. Dashboard
- **Location:** `src/app/(with-sidebar)/dashboard/page.tsx`
- **Không thay đổi:** Chỉ lấy bộ câu hỏi của mình để hiển thị thống kê
- **API call:** `?teacherId=${user.id}` (không có includePublic)

## 🔒 Quyền truy cập

| Loại bộ câu hỏi | Chủ sở hữu | Giáo viên khác | Lưu ý |
|----------------|------------|----------------|-------|
| Private (isPublic=false) | ✅ Xem, sửa, xóa | ❌ Không xem | |
| Public (isPublic=true, isLocked=false) | ✅ Xem, sửa, xóa | ✅ Chỉ xem | Có thể import câu hỏi |
| Public + Locked (isPublic=true, isLocked=true) | ✅ Xem, sửa, xóa | ❌ Không xem | Bị ẩn với người khác |

## 🧪 Test

Đã tạo file test: `test-include-public-api.js`

**Cách chạy:**
1. Thay `YOUR_TEACHER_ID` bằng teacherId thực tế
2. Chạy: `node test-include-public-api.js`

**Test cases:**
- ✅ Lấy chỉ bộ câu hỏi của giáo viên
- ✅ Lấy bộ câu hỏi của giáo viên + công khai
- ✅ Lấy tất cả bộ câu hỏi công khai
- ✅ Kiểm tra logic đúng/sai

## 📝 UI/UX

Giáo viên sẽ thấy:

1. **Card bộ câu hỏi của mình:**
   - Badge: "Công khai" (màu xanh) hoặc "Riêng tư" (màu xám)
   - Hiển thị tên của mình
   - Có nút sửa, xóa, toggle public

2. **Card bộ câu hỏi của người khác:**
   - Badge: "Công khai" (màu xanh)
   - Hiển thị tên giáo viên tạo
   - Chỉ có nút xem chi tiết và tạo bài kiểm tra
   - Không có nút sửa/xóa

## 🔄 Workflow

```
Giáo viên truy cập /question-set
    ↓
Gọi API: /api/question-set?teacherId=xxx&includePublic=true&metadata=true
    ↓
API trả về: [Bộ của mình] + [Bộ công khai không bị khóa]
    ↓
Frontend filter theo tab: All / Mine / Public
    ↓
Hiển thị danh sách với phân biệt "của mình" vs "của người khác"
```

## ✅ Hoàn thành

- [x] Thêm parameter `includePublic` vào API
- [x] Cập nhật logic filter trong API
- [x] Kiểm tra các component sử dụng API
- [x] Tạo file test
- [x] Kiểm tra không có lỗi TypeScript/ESLint
- [x] Tạo tài liệu

## 📚 File liên quan

1. `src/app/api/question-set/route.ts` - API endpoint (ĐÃ SỬA)
2. `src/app/components/question/QuestionSetList.tsx` - Component chính (SẴN SÀN)
3. `src/app/components/test/QuestionBankSelector.tsx` - Selector (SẴN SÀN)
4. `src/app/(with-sidebar)/question-set/page.tsx` - Page wrapper
5. `test-include-public-api.js` - Test script (MỚI TẠO)

## 🚀 Triển khai

Sau khi merge code, giáo viên có thể:
1. Vào trang "Bộ câu hỏi"
2. Chọn tab "Tất cả" để xem cả bộ của mình + bộ công khai
3. Chọn tab "Của tôi" để chỉ xem bộ của mình
4. Chọn tab "Công khai" để xem tất cả bộ công khai
5. Sử dụng bộ câu hỏi công khai để tạo bài kiểm tra

---

**Ngày cập nhật:** 9/12/2024
**Người thực hiện:** GitHub Copilot
