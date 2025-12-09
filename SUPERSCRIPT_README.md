# Test Superscript Support

## Tóm tắt thay đổi
Hệ thống đã được cập nhật để hỗ trợ hiển thị **superscript** (chỉ số trên: ²) và **subscript** (chỉ số dưới: ₂) khi upload câu hỏi từ file Word.

## Vấn đề đã giải quyết
- **Trước**: Câu hỏi "2² = ?" hiển thị thành "22 = ?" (mất format số mũ)
- **Sau**: Câu hỏi hiển thị đúng "2² = ?" với số 2 được format như số mũ

## Cách sử dụng

### 1. Tạo câu hỏi trong Word
```
Question: 2² = ?
Image:
A. 4 [#]
B. 1
C. 3
D. 5
Type: 1A
```

Trong Microsoft Word:
- Để tạo superscript: Bôi đen số "2", nhấn `Ctrl + Shift + =`
- Để tạo subscript: Bôi đen ký tự, nhấn `Ctrl + =`

### 2. Upload file Word
- Vào trang tạo bài test
- Chọn upload từ Word
- File sẽ được parse và giữ nguyên format superscript/subscript

### 3. Kiểm tra kết quả
- Xem preview câu hỏi
- Làm bài test
- Xem kết quả - tất cả đều hiển thị đúng format

## Ví dụ sử dụng

### Toán học
- `2² = 4` (2 mũ 2)
- `x³ + y³` (x mũ 3 cộng y mũ 3)
- `10⁻⁵` (10 mũ âm 5)

### Hóa học  
- `H₂O` (nước)
- `CO₂` (carbon dioxide)
- `Fe₂O₃` (sắt(III) oxit)

### Vật lý
- `E = mc²` (công thức Einstein)
- `F = ma` (định luật Newton)

## Test script
Chạy `node test-mammoth-superscript.js` để test parsing superscript từ Word documents.

## Các files đã thay đổi
1. `src/app/api/upload/word/route.ts` - Parse logic giữ lại sup/sub tags
2. `src/components/TakeTestComponent.tsx` - Render HTML với sup/sub
3. `src/app/(with-sidebar)/test-result/[id]/page.tsx` - Hiển thị kết quả
4. `src/app/components/QuestionClassificationModal.tsx` - Classification UI

## Hạn chế
- **Excel files**: Không tự động preserve superscript (cần convert sang Word hoặc dùng HTML tags)
- Chỉ hỗ trợ basic superscript/subscript (không hỗ trợ công thức toán phức tạp - có thể dùng MathML/LaTeX trong tương lai)
