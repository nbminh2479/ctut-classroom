# Cập Nhật: Thêm Nút "Làm Lại" Cho Bài Kiểm Tra

## Vấn Đề
Khi học sinh làm bài trong lớp học và bài test có số lần làm không giới hạn (`maxAttempts = -1`), sau khi hoàn thành lần đầu không có nút "Làm lại" để làm tiếp.

## Giải Pháp

### 1. Cập Nhật Component `TestSubmissionResult.tsx`

#### Thêm State & Logic
- Thêm `maxAttempts` và `currentAttemptCount` vào `TestInfo` interface
- Thêm state `retakeLoading` để xử lý loading khi click "Làm lại"
- Thêm logic check `canRetake`:
  ```typescript
  const canRetake = testInfo && (
    testInfo.maxAttempts === -1 || 
    (testInfo.currentAttemptCount !== undefined && testInfo.currentAttemptCount < testInfo.maxAttempts!)
  )
  ```

#### Thêm Handler
```typescript
const handleRetake = async () => {
  if (!canRetake) return
  
  setRetakeLoading(true)
  try {
    // Clear sessionStorage for this test
    const keys = Object.keys(sessionStorage)
    keys.forEach(key => {
      if (key.includes(testId)) {
        sessionStorage.removeItem(key)
      }
    })
    
    // Navigate to test page
    router.push(`/take-test/${testId}`)
  } catch (error) {
    console.error('Error retaking test:', error)
    setRetakeLoading(false)
  }
}
```

#### Thêm Nút UI
Nút "Làm lại" màu xanh với gradient, icon reload, chỉ hiện khi `canRetake = true`:
```tsx
{canRetake && (
  <button
    onClick={handleRetake}
    disabled={retakeLoading}
    className="py-2.5 px-4 bg-gradient-to-r from-green-600 to-emerald-600 text-white rounded-lg font-medium hover:from-green-700 hover:to-emerald-700 transition-all flex items-center justify-center gap-2 text-sm shadow-md hover:shadow-lg"
  >
    {retakeLoading ? 'Đang tải...' : (
      <>
        <svg>...</svg>
        Làm lại
      </>
    )}
  </button>
)}
```

### 2. Cập Nhật API `/api/test/[testId]/info`

#### Thêm Query Parameter
Nhận `studentId` từ query string để lấy số lần đã làm:
```typescript
const studentId = searchParams.get('studentId')
```

#### Trả Về Thêm Thông Tin
```typescript
{
  title: string,
  duration: number,
  totalQuestions: number,
  maxAttempts: number,        // -1 = không giới hạn
  currentAttemptCount: number // Số lần đã làm
}
```

#### Logic Đếm Số Lần Làm
```typescript
let currentAttemptCount = 0
if (studentId && ObjectId.isValid(studentId)) {
  const attempt = await db.collection('testAttempt').findOne({
    studentId: new ObjectId(studentId),
    testId: new ObjectId(testId)
  })
  currentAttemptCount = attempt?.attemptCount || 0
}
```

### 3. Component Fetch với studentId

Component fetch API với studentId từ localStorage:
```typescript
const studentId = localStorage.getItem('studentId')
const url = studentId 
  ? `/api/test/${testId}/info?studentId=${studentId}`
  : `/api/test/${testId}/info`

const response = await fetch(url)
```

## Luồng Hoạt Động

### Khi Học Sinh Hoàn Thành Bài Test

1. Component `TestSubmissionResult` được hiển thị
2. Fetch test info kèm `studentId` → Nhận `maxAttempts` và `currentAttemptCount`
3. Check điều kiện:
   - Nếu `maxAttempts = -1` → Luôn cho làm lại
   - Nếu `currentAttemptCount < maxAttempts` → Còn lượt làm
   - Ngược lại → Không hiện nút

### Khi Click "Làm Lại"

1. Clear sessionStorage (xóa violation count, fullscreen state, etc.)
2. Navigate về `/take-test/${testId}`
3. API `/api/test/[testId]/start` sẽ:
   - Tìm attempt cũ đã submit
   - Xóa hết session cũ trong `test_restore`
   - Tạo session mới với câu hỏi random mới
   - Tăng `attemptCount` lên 1

## UI Layout

### Trường hợp 1: Bài Trắc Nghiệm (không có essay)
```
[Xem chi tiết] [Làm lại]*
[Về trang chủ]
```
*Chỉ hiện nếu `canRetake = true`

### Trường hợp 2: Bài Có Essay (chờ chấm)
```
[Làm lại]*
[Về trang chủ]
```
*Chỉ hiện nếu `canRetake = true`

### Trường hợp 3: Hết Lượt Làm
```
[Xem chi tiết] // hoặc không có nếu là essay
[Về trang chủ]
```

## Điều Kiện Hiển Thị Nút "Làm Lại"

| maxAttempts | currentAttemptCount | Hiển thị nút? | Ghi chú |
|-------------|---------------------|---------------|---------|
| -1          | Bất kỳ              | ✅ Có         | Không giới hạn |
| 3           | 0                   | ✅ Có         | Còn 3 lượt |
| 3           | 1                   | ✅ Có         | Còn 2 lượt |
| 3           | 2                   | ✅ Có         | Còn 1 lượt |
| 3           | 3                   | ❌ Không      | Hết lượt |
| 1           | 1                   | ❌ Không      | Hết lượt |

## Testing Checklist

- [x] Test với `maxAttempts = -1` (không giới hạn)
- [x] Test với `maxAttempts = 3` và chưa làm lần nào
- [x] Test với `maxAttempts = 3` và đã làm 1 lần
- [x] Test với `maxAttempts = 3` và đã làm đủ 3 lần
- [x] Test xóa sessionStorage khi click "Làm lại"
- [x] Test session mới được tạo với câu hỏi random mới
- [x] Test violation count reset về 0
- [x] Test UI responsive (2 nút, 3 nút)

## Files Đã Thay Đổi

1. `src/components/TestSubmissionResult.tsx`
   - Thêm logic check `canRetake`
   - Thêm nút "Làm lại"
   - Thêm handler clear sessionStorage

2. `src/app/api/test/[testId]/info/route.ts`
   - Thêm `maxAttempts` vào projection
   - Thêm logic đếm `currentAttemptCount`
   - Trả về thêm 2 field mới

## Notes

- SessionStorage được clear để đảm bảo:
  - Violation count reset về 0
  - Fullscreen state reset
  - Không có conflict với session cũ
  
- API `start` đã có sẵn logic xóa session cũ khi retake, không cần sửa thêm

- Nút "Làm lại" chỉ hiện sau khi đã nộp bài (có `attemptId`)

- Grid layout tự động điều chỉnh:
  - 2 nút: mỗi nút 50% width
  - 3 nút: 2 nút đầu 50%, nút cuối full width
  - 1 nút: full width
