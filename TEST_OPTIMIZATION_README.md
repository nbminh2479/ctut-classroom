# Test Optimization Script

Script này test 2 tối ưu hoá chính:
1. **Randomization** - Kiểm tra xem câu hỏi có thực sự random không
2. **Submit Performance** - Đo thời gian submit

## Cách sử dụng:

### 1. Cập nhật Test Config
Sửa file `test-optimizations.js`, phần `TEST_CONFIG`:

```javascript
const TEST_CONFIG = {
  testId: 'YOUR_REAL_TEST_ID',      // Thay bằng testId thật
  studentId: 'YOUR_REAL_STUDENT_ID', // Thay bằng studentId thật  
  studentName: 'Test Student',
  testPassword: 'YOUR_PASSWORD'      // Nếu có password
}
```

### 2. Cài đặt dependencies
```bash
npm install axios
```

### 3. Chạy test
```bash
node test-optimizations.js
```

## Kết quả mong đợi:

### ✅ Randomization Test PASS:
- Mỗi attempt có thứ tự câu hỏi khác nhau
- "Different orders" > "Identical orders"
- Message: "🎉 RANDOMIZATION WORKING!"

### ✅ Performance Test PASS:
- Submit time < 1s: 🚀 EXCELLENT
- Submit time < 3s: ⚡ GOOD  
- Submit time < 5s: ⚠️ ACCEPTABLE
- Submit time > 5s: 🐌 SLOW (cần tối ưu thêm)

## Troubleshooting:

1. **404 Error**: Sửa testId và studentId trong TEST_CONFIG
2. **Connection Error**: Đảm bảo server đang chạy trên port 3000
3. **Authentication Error**: Kiểm tra test password nếu có

## Output màu sắc:
- 🟢 Green: Success/Good performance
- 🟡 Yellow: Warning/Info
- 🔴 Red: Error/Bad performance  
- 🔵 Blue: Progress/Steps
- 🟣 Cyan: Test sections