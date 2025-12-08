# Hệ Thống Phát Hiện Vi Phạm Khi Làm Bài Kiểm Tra

## Tổng quan

Hệ thống phát hiện và xử lý vi phạm tự động khi học sinh làm bài kiểm tra online, đảm bảo tính minh bạch và công bằng trong quá trình thi.

## Các Tính Năng Chính

### 1. 🔒 Chế độ Fullscreen Bắt buộc
- **Tự động vào fullscreen** khi bắt đầu làm bài (F11)
- **Không thể thoát**: Hệ thống tự động đưa lại fullscreen nếu học sinh cố thoát
- **Lưu trạng thái**: Khi reload trang (F5), tự động khôi phục fullscreen
- **Session persistence**: Trạng thái fullscreen được lưu trong sessionStorage

### 2. 🚫 Chặn Chụp Màn Hình
- **Print Screen**: Chặn nút Print Screen
- **Snipping Tool**: Chặn Win+Shift+S
- **Hiển thị cảnh báo**: Modal glass morphism xuất hiện ngay lập tức
- **Không tính vi phạm**: Modal đã che mất nội dung nên không cần tính vi phạm

### 3. 🔍 Phát Hiện Chuyển Tab
- **Debounce logic**: Chỉ tính vi phạm nếu rời khỏi tab > 1 giây
- **Alt+Tab detection**: Phát hiện cả window blur events
- **Cộng dồn vi phạm**: Mỗi lần chuyển tab tính 1 vi phạm
- **Gửi về server**: Lưu vào database để giáo viên xem
- **Hiển thị modal cảnh báo**: Thông báo số lần vi phạm còn lại

### 4. ⚡ Tự Động Nộp Bài
- **Ngưỡng**: 3 lần vi phạm chuyển tab
- **Tự động submit**: Cưỡng chế nộp bài ngay lập tức
- **Lưu violation count**: Số lần vi phạm lưu trong sessionStorage
- **Tính cả browser close**: Tắt trình duyệt = +1 vi phạm

### 5. 🛡️ Chặn Copy Nội Dung
- **Ctrl+C, Ctrl+X**: Bị vô hiệu hóa
- **Text selection**: Không thể bôi đen text
- **Right-click menu**: Context menu bị chặn
- **Ngoại lệ**: Cho phép copy trong ô input/textarea (câu WRITING)

### 6. 🔐 Khóa Developer Tools
- **F12**: Bị chặn
- **Ctrl+Shift+I**: DevTools bị chặn
- **Ctrl+Shift+J**: Console bị chặn
- **Ctrl+Shift+C**: Inspect bị chặn
- **Ctrl+U**: View Source bị chặn

### 7. 👨‍🏫 Thu Bài Thủ Công (Giáo Viên)
- **Nút "Thu bài ngay"**: Xuất hiện trong tab Violations
- **Xác nhận**: Yêu cầu confirm trước khi thu bài
- **Lưu thông tin**: Ghi nhận teacherId và lý do thu bài
- **Hiển thị trạng thái**: Loading state, success/error feedback

## Cấu Trúc Code

### Components

#### `ExamSecurityMonitor.tsx`
Component chính xử lý tất cả các tính năng bảo mật:
- Fullscreen enforcement
- Screenshot detection
- Tab switch detection
- Violation counting
- Auto-submit logic
- Copy prevention
- DevTools blocking

**Props:**
```typescript
{
  testId: string
  sessionId: string
  studentId: string
  isActive: boolean
  onViolation: (type, count) => void
  onForceSubmit: () => void
}
```

**State Management:**
- `violationCount`: Số lần vi phạm hiện tại
- `isFullscreen`: Trạng thái fullscreen
- SessionStorage: `violations_${sessionId}`, `fullscreen_${sessionId}`

### API Endpoints

#### `POST /api/test-session/violation`
Ghi nhận vi phạm vào database

**Request Body:**
```json
{
  "sessionId": "string",
  "studentId": "string",
  "testId": "string",
  "violationType": "TAB_SWITCH" | "SCREENSHOT" | "BROWSER_CLOSE",
  "violationCount": number,
  "timestamp": "ISO string"
}
```

**Response:**
```json
{
  "success": true,
  "violation": {...},
  "totalViolations": number,
  "shouldAutoSubmit": boolean
}
```

#### `POST /api/test-session/force-submit`
Giáo viên thu bài thủ công

**Request Body:**
```json
{
  "sessionId": "string",
  "studentId": "string",
  "testId": "string",
  "teacherId": "string",
  "reason": "string"
}
```

**Response:**
```json
{
  "success": true,
  "attemptId": "string",
  "score": number | null,
  "violationCount": number,
  "message": "string"
}
```

### Database Schema

#### Collection: `test_restore` (Session data)
```javascript
{
  sessionId: string,
  studentId: ObjectId,
  testId: string,
  violations: [
    {
      type: "TAB_SWITCH" | "SCREENSHOT" | "BROWSER_CLOSE",
      timestamp: Date,
      count: number
    }
  ],
  violationCount: number,
  lastViolationTime: Date,
  shouldAutoSubmit: boolean,
  autoSubmitReason: string
}
```

#### Collection: `testAttempt` (Submitted tests)
```javascript
{
  studentId: ObjectId,
  testId: ObjectId,
  violations: [...],
  violationCount: number,
  submissionType: "manual" | "auto" | "teacher_forced",
  forcedBy: string, // teacherId if force-submitted
  forceReason: string
}
```

## Luồng Hoạt Động

### Khi Học Sinh Bắt Đầu Làm Bài

1. Component `ExamSecurityMonitor` được mount với `isActive=true`
2. Tự động request fullscreen
3. Load `violationCount` từ sessionStorage (nếu có)
4. Attach tất cả event listeners:
   - `visibilitychange`, `blur`, `focus`
   - `keydown`, `keyup` (Print Screen, F12, etc.)
   - `copy`, `cut`, `contextmenu`
   - `beforeunload`

### Khi Phát Hiện Vi Phạm Chuyển Tab

1. Event `visibilitychange` hoặc `blur` fired
2. Set timeout 1 giây để debounce
3. Nếu user không quay lại sau 1s:
   - Increment `violationCount`
   - Save to sessionStorage
   - Show modal cảnh báo
   - Call API `/api/test-session/violation`
   - Update database
4. Nếu `violationCount >= 3`:
   - Trigger `onForceSubmit()`
   - Tự động nộp bài

### Khi Giáo Viên Thu Bài Thủ Công

1. Giáo viên vào tab "Violations" trong TestDetailModal
2. Thấy danh sách học sinh có vi phạm
3. Click nút "Thu bài ngay"
4. Confirm dialog xuất hiện
5. Nếu confirm:
   - Call API `/api/test-session/force-submit`
   - API tính điểm và lưu vào `testAttempt`
   - Update session status = 'SUBMITTED'
   - Reload page để cập nhật UI

## Cách Sử Dụng

### Tích Hợp Vào Component

```tsx
import ExamSecurityMonitor from '@/components/ExamSecurityMonitor'

function TakeTestComponent({ testId, sessionData }) {
  const handleViolation = (type, count) => {
    console.log(`Violation: ${type}, Count: ${count}`)
  }

  const handleForceSubmit = async () => {
    // Submit logic here
    await handleManualSubmit()
  }

  return (
    <>
      {/* Your test UI */}
      
      <ExamSecurityMonitor
        testId={testId}
        sessionId={sessionData.sessionId}
        studentId={sessionData.studentId}
        isActive={!submissionResult}
        onViolation={handleViolation}
        onForceSubmit={handleForceSubmit}
      />
    </>
  )
}
```

### Xem Vi Phạm (Giáo Viên)

1. Vào trang quản lý bài kiểm tra
2. Click vào bài kiểm tra cần xem
3. Chọn tab "Vi phạm" (Violations)
4. Xem danh sách học sinh vi phạm
5. Click "Thu bài ngay" nếu cần

## Debugging

### Development Mode
Component có debug counter hiển thị ở góc dưới trái:
```
Vi phạm: 2/3 | Fullscreen: ✅
```

### Console Logs
- `✅ Entered fullscreen mode`
- `⚠️ Tab switched away or minimized`
- `🚨 User stayed away - recording violation`
- `📸 Screenshot attempt detected`
- `🚫 F12 blocked`
- `📤 Tab switch violation reported: 1`

### SessionStorage Keys
- `violations_${sessionId}`: Số lần vi phạm
- `fullscreen_${sessionId}`: Trạng thái fullscreen

## Lưu Ý Quan Trọng

### Browser Compatibility
- **Fullscreen API**: Hỗ trợ hầu hết trình duyệt hiện đại
- **sessionStorage**: IE 8+
- **visibilitychange**: IE 10+

### Security Limitations
- Không thể chặn screenshot bằng camera/điện thoại khác
- Không thể chặn 100% DevTools (có thể mở trước khi vào trang)
- User có thể tắt JavaScript (nhưng sẽ không load được trang)

### Performance
- Event listeners được cleanup khi component unmount
- Debounce logic giảm số lần call API
- sessionStorage thay vì liên tục query database

## Troubleshooting

### Vấn đề: Fullscreen không hoạt động
**Nguyên nhân**: Browser yêu cầu user interaction
**Giải pháp**: Đảm bảo fullscreen được request sau khi user click/interact

### Vấn đề: Vi phạm không được lưu
**Nguyên nhân**: API call failed hoặc session không tồn tại
**Giải pháp**: Check console logs, verify sessionId và studentId

### Vấn đề: Thu bài thủ công không hoạt động
**Nguyên nhân**: Session đã submit hoặc không tồn tại
**Giải pháp**: Kiểm tra status của session trong database

## Future Improvements

- [ ] Thêm face recognition để phát hiện người khác làm thay
- [ ] Ghi âm màn hình học sinh (với consent)
- [ ] AI detection cho copy-paste từ nguồn khác
- [ ] Multiple monitors detection
- [ ] Proctoring dashboard real-time cho giáo viên

## License

Internal use only - CTUT Classroom System
