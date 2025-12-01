# Hướng Dẫn Migration Sang Cloudinary

## Tổng Quan

Dự án đã được tối ưu hóa để sử dụng **Cloudinary** thay vì lưu trữ file trực tiếp trên server và Google Drive. Điều này mang lại nhiều lợi ích:

### Lợi Ích
✅ **Không cần phân quyền Google Drive** - Loại bỏ vấn đề về quyền truy cập phức tạp  
✅ **Tốc độ tải nhanh hơn** - CDN toàn cầu của Cloudinary  
✅ **Tiết kiệm dung lượng server** - File được lưu trên cloud  
✅ **Tự động tối ưu** - Video và hình ảnh được tối ưu tự động  
✅ **Streaming video mượt mà** - Hỗ trợ adaptive bitrate streaming  
✅ **Dễ quản lý** - Dashboard trực quan của Cloudinary  

---

## Các Thay Đổi Chính

### 1. **Tài Liệu Học Tập (Materials)**

#### Trước:
- File lưu tại: `D:\ctut-classroom\uploads\materials\`
- Phải quản lý file system thủ công
- Chiếm dung lượng server

#### Sau:
- File upload lên **Cloudinary**
- Lưu URL và Public ID trong database
- File tạm để OCR được xóa sau khi xử lý xong
- Cấu trúc folder: `ctut-classroom/materials/{classroomId}/{lessonId}/`

**Database Schema Mới:**
```typescript
{
  cloudinaryUrl: string         // URL để truy cập file
  cloudinaryPublicId: string    // ID để xóa/quản lý file
  cloudinaryResourceType: string // 'image' hoặc 'raw'
  // Các field cũ vẫn giữ để tương thích:
  fileName: string
  originalFileName: string
  fileSize: number
  fileType: string
}
```

### 2. **Video Bài Giảng**

#### Trước:
- Upload lên **Google Drive**
- Cần OAuth authentication phức tạp
- Vấn đề về quyền truy cập folder
- Embed qua iframe Google Drive

#### Sau:
- Upload lên **Cloudinary**
- Không cần authentication bổ sung
- Video player HTML5 native
- Streaming tối ưu, adaptive quality
- Cấu trúc folder: `ctut-classroom/videos/{classroomId}/{lessonId}/`

**Database Schema Mới:**
```typescript
{
  cloudinaryUrl: string         // URL streaming video
  cloudinaryPublicId: string    // ID để xóa video
  videoDuration: number         // Thời lượng (seconds)
  metadata: {
    duration: number
    width: number
    height: number
    format: string
  }
}
```

### 3. **Files Đã Xóa/Không Dùng**

Các file liên quan Google Drive không còn được sử dụng (có thể xóa nếu muốn):
- `src/lib/googleDrive.ts` - ❌ Không dùng nữa
- `src/lib/googleOAuth.ts` - ❌ Không dùng nữa
- `src/lib/tokenStorage.ts` - ❌ Không dùng nữa
- `src/lib/fileTokenStorage.ts` - ❌ Không dùng nữa
- `src/components/auth/GoogleDriveAuth.tsx` - ❌ Không dùng nữa

### 4. **Files Mới Tạo**

- ✅ `src/lib/cloudinary.ts` - Utility functions cho Cloudinary

---

## API Endpoints Đã Cập Nhật

### Materials APIs

| Endpoint | Method | Thay Đổi |
|----------|--------|----------|
| `/api/material` | POST | Upload lên Cloudinary thay vì lưu local |
| `/api/material/[id]` | DELETE | Xóa từ Cloudinary thay vì file system |
| `/api/material/[id]/download` | GET | Redirect tới Cloudinary URL |

### Videos APIs

| Endpoint | Method | Thay Đổi |
|----------|--------|----------|
| `/api/lesson/upload-video` | POST | Upload lên Cloudinary thay vì Google Drive |
| `/api/lesson/[id]/videos` | POST | Upload lên Cloudinary, bỏ Google OAuth |
| `/api/lesson/[id]/videos/[videoId]` | DELETE | Xóa từ Cloudinary thay vì Google Drive |

---

## Frontend Components Đã Cập Nhật

### VideoManager.tsx

**Thay đổi chính:**
```tsx
// ❌ Trước: Google Drive iframe
<iframe src={`https://drive.google.com/file/d/${video.driveFileId}/preview`} />

// ✅ Sau: HTML5 video player
<video src={video.cloudinaryUrl} controls />
```

**Loại bỏ:**
- Google Drive authentication check
- GoogleDriveAuth component
- Các state liên quan OAuth

### MaterialManager.tsx

**Không thay đổi gì** - Component này chỉ hiển thị danh sách và download, backend đã xử lý việc redirect đến Cloudinary.

---

## Biến Môi Trường

### Cấu Hình Cloudinary (Đã Có)

```env
CLOUDINARY_CLOUD_NAME=dkdkittvm
CLOUDINARY_API_KEY=729177495142495
CLOUDINARY_API_SECRET=oyOrHDj4g0v_9tcPbZ8_Njv_uSU
```

### Biến Google Drive (Có Thể Xóa)

Các biến sau không còn được sử dụng cho upload video:
```env
# ❌ Không dùng nữa
GOOGLE_DRIVE_FOLDER_ID=...
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
GOOGLE_REDIRECT_URI=...
```

**Lưu ý:** Nếu bạn dùng Google Cloud cho mục đích khác (như AI API), hãy giữ lại `GOOGLE_CLOUD_KEY`.

---

## Quy Trình Upload Mới

### Upload Tài Liệu

1. User chọn file (PDF, DOCX, DOC, JPG, PNG)
2. File được upload lên Cloudinary
3. Lưu URL và Public ID vào database
4. File được lưu tạm vào `temp/materials/` cho OCR
5. OCR xử lý và extract text (cho chatbot)
6. File tạm được xóa sau khi xử lý xong
7. Kết quả OCR lưu vào database

### Upload Video

1. User chọn file video (MP4, AVI, MOV, WMV, WebM)
2. Validate size (max 500MB) và format
3. Upload lên Cloudinary (với chunking cho file lớn)
4. Cloudinary tự động:
   - Tối ưu video quality
   - Tạo streaming URLs
   - Extract metadata (duration, resolution)
5. Lưu URL và metadata vào database
6. Video sẵn sàng để stream ngay lập tức

---

## Migration Data Cũ (Nếu Cần)

Nếu bạn có data cũ cần migrate:

### Tài Liệu Từ `uploads/materials/`

```javascript
// Script migration (tham khảo)
const materials = await db.collection('lesson_materials').find({ filePath: { $exists: true } })

for (const material of materials) {
  const filePath = material.filePath
  const fileBuffer = fs.readFileSync(filePath)
  
  // Upload to Cloudinary
  const result = await uploadMaterialToCloudinary(
    fileBuffer,
    material.originalFileName,
    material.lessonId,
    material.classroomId
  )
  
  // Update database
  await db.collection('lesson_materials').updateOne(
    { _id: material._id },
    {
      $set: {
        cloudinaryUrl: result.url,
        cloudinaryPublicId: result.publicId,
        cloudinaryResourceType: result.resourceType
      },
      $unset: { filePath: "" }
    }
  )
  
  // Optional: Delete local file
  // fs.unlinkSync(filePath)
}
```

### Video Từ Google Drive

```javascript
// Videos from Google Drive need to be re-uploaded
// hoặc có thể giữ nguyên data cũ, chỉ áp dụng cho video mới
const videos = await db.collection('lesson_videos').find({ driveFileId: { $exists: true } })

// Option 1: Mark old videos for manual re-upload
await db.collection('lesson_videos').updateMany(
  { driveFileId: { $exists: true } },
  { $set: { needsReupload: true, legacy: true } }
)

// Option 2: Download from Google Drive and re-upload to Cloudinary
// (Cần implement download logic từ Google Drive)
```

---

## Testing

### Test Upload Tài Liệu

1. Vào trang lesson bất kỳ
2. Click "Thêm tài liệu"
3. Upload file PDF/DOCX/Image
4. Kiểm tra:
   - ✅ File upload thành công
   - ✅ OCR processing hoạt động
   - ✅ Download file từ Cloudinary
   - ✅ Preview file (nếu là image)

### Test Upload Video

1. Vào trang lesson bất kỳ
2. Click "Đăng video"
3. Upload file video
4. Kiểm tra:
   - ✅ Upload progress hiển thị
   - ✅ Video player hiển thị đúng
   - ✅ Video streaming mượt
   - ✅ Metadata (duration, size) đúng
   - ✅ Nút "Xem toàn màn hình" hoạt động

---

## Troubleshooting

### Lỗi Upload

**Lỗi: "Failed to upload to Cloudinary"**
- Kiểm tra Cloudinary credentials trong `.env.local`
- Verify API key chưa bị revoke trên Cloudinary dashboard
- Check network/firewall có block Cloudinary API không

**Lỗi: "File too large"**
- Materials: Max 10MB
- Videos: Max 500MB
- Nếu cần tăng, update validation trong API routes

### Lỗi Streaming

**Video không play được**
- Kiểm tra `cloudinaryUrl` có đúng format không
- Verify file format được Cloudinary support
- Check browser console có lỗi CORS không

**OCR không hoạt động**
- OCR vẫn dùng Gemini AI API (không đổi)
- File tạm vẫn được tạo để OCR xử lý
- Kiểm tra `AI_API_KEY` trong `.env.local`

---

## Performance & Limits

### Cloudinary Free Tier

- **Storage:** 25 GB
- **Bandwidth:** 25 GB/month
- **Transformations:** 25,000/month
- **Videos:** 30 mins storage

### Khuyến Nghị

- Compress video trước khi upload (Handbrake, FFmpeg)
- Sử dụng PDF thay vì scanned images khi có thể
- Monitor usage qua Cloudinary dashboard
- Upgrade plan khi cần thiết

---

## Next Steps

### Tính Năng Có Thể Thêm

1. **Video Thumbnails** - Tự động tạo từ Cloudinary
2. **Image Transformation** - Resize, crop on-the-fly
3. **Video Transcoding** - Multiple quality levels
4. **Subtitle Support** - Upload .vtt files
5. **Progress Resume** - Chunked upload với resume capability
6. **Batch Upload** - Upload nhiều files cùng lúc

### Clean Up

Sau khi test kỹ, có thể:
1. Xóa folder `uploads/materials/` (backup trước)
2. Xóa các Google Drive related files
3. Remove Google OAuth dependencies khỏi `package.json`
4. Clean up unused environment variables

---

## Support

Nếu có vấn đề:
1. Check logs trong browser console
2. Check server logs (terminal running `npm run dev`)
3. Verify Cloudinary dashboard để xem file có upload lên không
4. Review API responses trong Network tab

---

**Ngày Migration:** December 1, 2025  
**Version:** 2.0 - Cloudinary Integration
