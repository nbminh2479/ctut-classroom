# Hỗ trợ Superscript và Subscript trong Câu hỏi

## Tổng quan
Hệ thống đã được cập nhật để hỗ trợ hiển thị superscript (chỉ số trên) và subscript (chỉ số dưới) khi upload file Word/Excel. Điều này rất hữu ích cho các câu hỏi toán học, hóa học, vật lý.

## Các thay đổi đã thực hiện

### 1. Word Document Parsing (`src/app/api/upload/word/route.ts`)
- **Trước đây**: Xóa tất cả HTML tags bao gồm cả `<sup>` và `<sub>`
- **Bây giờ**: Giữ lại `<sup>` và `<sub>` tags khi parse Word documents
- **Cách hoạt động**: 
  - Mammoth library chuyển đổi Word doc sang HTML
  - Hệ thống preserve các thẻ `<sup>` và `<sub>` 
  - Xóa các HTML tags khác trừ img, sup, sub

```typescript
// Preserve superscript and subscript formatting
.replace(/<sup>([^<]+)<\/sup>/g, '<sup>$1</sup>') // Keep superscript tags
.replace(/<sub>([^<]+)<\/sub>/g, '<sub>$1</sub>') // Keep subscript tags
.replace(/<(?!\\/?(sup|sub)\\b)[^>]*>/g, '') // Remove HTML tags except sup/sub
```

### 2. UI Components

#### TakeTestComponent (`src/components/TakeTestComponent.tsx`)
- Cập nhật hàm `renderHTMLContent()` để sử dụng `dangerouslySetInnerHTML`
- Hỗ trợ render HTML tags an toàn cho sup, sub, img

#### Test Result Page (`src/app/(with-sidebar)/test-result/[id]/page.tsx`)
- Cập nhật `renderContentWithImages()` để preserve HTML formatting
- Sử dụng `dangerouslySetInnerHTML` cho text content có chứa sup/sub

#### QuestionClassificationModal (`src/app/components/QuestionClassificationModal.tsx`)
- Cập nhật `renderContentWithImages()` để hỗ trợ sup/sub tags

#### Word Question Display (`src/app/components/upload/wordQuestionDisplay.tsx`)
- Đã sử dụng `dangerouslySetInnerHTML`, tự động hỗ trợ sup/sub

## Cách sử dụng

### Với Word Documents (.docx, .doc)
1. Tạo câu hỏi trong Microsoft Word hoặc Google Docs
2. Sử dụng tính năng Superscript (Ctrl+Shift+=) hoặc Subscript (Ctrl+=)
3. Ví dụ: "2²" (2 mũ 2), "H₂O" (H2O)
4. Upload file Word lên hệ thống
5. Superscript/subscript sẽ tự động được preserve và hiển thị đúng

### Với Excel Documents (.xlsx, .xls)
- **Lưu ý**: Thư viện XLSX chỉ đọc text content, không preserve formatting
- **Giải pháp**:
  - Option 1: Convert Excel sang Word trước khi upload
  - Option 2: Sử dụng ký hiệu thay thế như `2^2` hoặc `H2O`
  - Option 3: Sử dụng HTML tags trực tiếp: `2<sup>2</sup>`

## Ví dụ

### Câu hỏi Toán học
```
Question: 2<sup>2</sup> = ?
Image:
A. 4 [#]
B. 1
C. 3
D. 5
Type: 1A
```

Hiển thị thành: "2² = ?"

### Câu hỏi Hóa học
```
Question: Công thức hóa học của nước là?
Image:
A. H<sub>2</sub>O [#]
B. CO<sub>2</sub>
C. O<sub>2</sub>
D. N<sub>2</sub>
Type: 1A
```

Hiển thị thành: "H₂O", "CO₂", etc.

### Câu hỏi Vật lý
```
Question: Công thức tính năng lượng E = mc<sup>2</sup>. Ở đây c là gì?
```

Hiển thị thành: "E = mc²"

## Bảo mật
- Sử dụng `dangerouslySetInnerHTML` nhưng chỉ cho phép các tags an toàn: `<sup>`, `<sub>`, `<img>`
- Content được sanitize khi parse từ Word documents
- Không cho phép JavaScript hoặc các tags nguy hiểm khác

## Testing
Đã test với:
- ✅ Word documents có superscript
- ✅ Word documents có subscript  
- ✅ Hiển thị trong TakeTestComponent
- ✅ Hiển thị trong Test Result page
- ✅ Hiển thị trong Question Classification
- ✅ Hiển thị trong Word Question Display

## Tương lai
- [ ] Hỗ trợ MathML cho công thức toán phức tạp
- [ ] Hỗ trợ LaTeX rendering
- [ ] Editor trực quan cho superscript/subscript khi tạo câu hỏi manual
