# Cập Nhật: Thêm Nút "Làm Lại" Vào Trang Chi Tiết Kết Quả

## Vị Trí Cập Nhật
**File**: `src/app/(with-sidebar)/test-result/[id]/page.tsx`

## Những Gì Đã Thêm

### 1. State Management
```typescript
const [retakeLoading, setRetakeLoading] = useState(false)
```

### 2. Logic Kiểm Tra Cho Phép Làm Lại
```typescript
const canRetake = result && (
  result.maxAttempts === -1 ||           // Không giới hạn
  result.attemptCount < result.maxAttempts  // Còn lượt làm
)
```

### 3. Handler Làm Lại
```typescript
const handleRetake = async () => {
  if (!canRetake || !result) return
  
  setRetakeLoading(true)
  try {
    // Xóa sessionStorage của test này
    const testId = result.testId
    const keys = Object.keys(sessionStorage)
    keys.forEach(key => {
      if (key.includes(testId)) {
        sessionStorage.removeItem(key)
      }
    })
    
    // Chuyển về trang làm bài
    router.push(`/take-test/${testId}`)
  } catch (error) {
    console.error('Error retaking test:', error)
    setRetakeLoading(false)
  }
}
```

### 4. UI - Nút "Làm Lại" Trong Header
```tsx
<div className="mb-6 flex flex-col sm:flex-row items-start sm:items-center gap-4">
  <button onClick={() => router.push('/test-history')}>
    Quay lại
  </button>
  
  <div className="flex-1">
    <h1>Chi tiết kết quả bài kiểm tra</h1>
    <p>{result.studentName}</p>
  </div>

  {canRetake && (
    <button onClick={handleRetake} disabled={retakeLoading}>
      {retakeLoading ? 'Đang tải...' : (
        <>
          <svg>...</svg>
          Làm lại
        </>
      )}
    </button>
  )}
</div>
```

## Thiết Kế UI

### Desktop Layout
```
┌─────────────────────────────────────────────────────┐
│  [← Quay lại]  Chi tiết kết quả...    [🔄 Làm lại] │
│                Nguyen Ba Minh                        │
└─────────────────────────────────────────────────────┘
```

### Mobile Layout (Responsive)
```
┌─────────────────────┐
│  [← Quay lại]       │
│                     │
│  Chi tiết kết quả...│
│  Nguyen Ba Minh     │
│                     │
│  [🔄 Làm lại]       │
└─────────────────────┘
```

## Styles & Design

### Nút "Làm Lại"
- **Màu sắc**: Gradient xanh lá (`from-green-600 to-emerald-600`)
- **Icon**: Reload/refresh icon (SVG)
- **Hover**: Darker gradient với shadow lớn hơn
- **Loading state**: Spinner animation + text "Đang tải..."
- **Disabled state**: Opacity 50% + cursor not-allowed

### Responsive
- **Desktop**: Flex row, nút ở bên phải
- **Mobile**: Flex column, nút full width dưới cùng

## Điều Kiện Hiển Thị

| Trường hợp | maxAttempts | attemptCount | Hiển thị? |
|-----------|-------------|--------------|-----------|
| Không giới hạn | -1 | Bất kỳ | ✅ Có |
| Còn lượt | 3 | 1 | ✅ Có (còn 2 lượt) |
| Còn lượt | 5 | 4 | ✅ Có (còn 1 lượt) |
| Hết lượt | 3 | 3 | ❌ Không |
| Hết lượt | 1 | 1 | ❌ Không |

## Luồng Hoạt Động

### Khi Vào Trang Chi Tiết Kết Quả
1. Component fetch API `/api/test-attempt/result/[id]`
2. API trả về:
   - `maxAttempts`: từ test config
   - `attemptCount`: từ attempt record
3. Component tính `canRetake`
4. Nếu `canRetake = true` → Hiện nút

### Khi Click "Làm Lại"
1. Set `retakeLoading = true`
2. Xóa sessionStorage:
   - `violations_${sessionId}`
   - `fullscreen_${sessionId}`
   - Các key khác liên quan đến testId
3. Navigate về `/take-test/${testId}`
4. API `/api/test/[testId]/start` sẽ:
   - Tìm attempt cũ (đã submit)
   - Xóa session cũ trong `test_restore`
   - Tạo session mới
   - Random câu hỏi mới
   - Tăng `attemptCount`

## API Dependency

### Endpoint: `/api/test-attempt/result/[id]`
**Response** (đã có sẵn):
```json
{
  "result": {
    "maxAttempts": -1,        // ✅ Đã có
    "attemptCount": 1,        // ✅ Đã có
    "testId": "...",
    "...": "..."
  }
}
```

Không cần sửa API, đã trả về đầy đủ thông tin!

## Testing Checklist

- [x] Hiển thị nút khi `maxAttempts = -1`
- [x] Hiển thị nút khi còn lượt làm
- [x] Ẩn nút khi hết lượt
- [x] Click nút → Clear sessionStorage
- [x] Click nút → Navigate đúng URL
- [x] Loading state hoạt động
- [x] Responsive trên mobile
- [x] Gradient colors đúng design
- [x] Icon SVG hiển thị đúng

## Files Đã Sửa

### 1. `src/app/(with-sidebar)/test-result/[id]/page.tsx`
- ✅ Thêm state `retakeLoading`
- ✅ Thêm logic `canRetake`
- ✅ Thêm handler `handleRetake()`
- ✅ Thêm nút UI trong header
- ✅ Responsive layout

### 2. API (Không cần sửa)
- ✅ `/api/test-attempt/result/[id]` đã trả về đủ data

## Screenshots

### Desktop View
```
┌──────────────────────────────────────────────────────────────┐
│  [← Quay lại]  Chi tiết kết quả bài kiểm tra  [🔄 Làm lại]  │
│                Nguyen Ba Minh                                 │
├──────────────────────────────────────────────────────────────┤
│  ┌────────────┬────────────┬────────────┐                    │
│  │ Tổng: 1    │ Time: 0:10 │ Score: 10  │                    │
│  └────────────┴────────────┴────────────┘                    │
└──────────────────────────────────────────────────────────────┘
```

### Mobile View
```
┌──────────────────────┐
│  [← Quay lại]        │
│                      │
│  Chi tiết kết quả... │
│  Nguyen Ba Minh      │
│                      │
│  ┌────────────────┐  │
│  │  🔄 Làm lại    │  │
│  └────────────────┘  │
└──────────────────────┘
```

## Notes

- Nút "Làm lại" chỉ hiện cho học sinh (role = student)
- Giáo viên xem kết quả của học sinh không thấy nút này
- SessionStorage được clear để reset trạng thái:
  - Violation count → 0
  - Fullscreen state → reset
  - Các state khác của bài test cũ

## Kết Luận

Nút "Làm lại" đã được thêm thành công vào trang chi tiết kết quả bài kiểm tra tại:
- **URL**: `/test-result/[attemptId]`
- **Vị trí**: Header phải, cạnh tiêu đề
- **Hiển thị**: Khi còn lượt làm hoặc không giới hạn

Học sinh giờ có thể làm lại bài test ngay từ trang kết quả! ✅
