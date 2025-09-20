import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'
import { uploadVideoWithOAuth, createUserVideoFolder } from '@/lib/googleOAuth'
import { getUserTokens, setUserTokens } from '@/lib/tokenStorage'
import { loadTokensFromFile } from '@/lib/fileTokenStorage'

interface RouteParams {
  params: Promise<{ id: string }>
}

// GET - Fetch videos for a lesson
export async function GET(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    const { id } = await params

    if (!ObjectId.isValid(id)) {
      return NextResponse.json(
        { error: 'ID bài học không hợp lệ' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const videosCollection = db.collection('lesson_videos')

    const videos = await videosCollection
      .find({ lessonId: id })
      .sort({ uploadedAt: -1 })
      .toArray()

    return NextResponse.json({
      videos: videos.map(video => ({
        ...video,
        _id: video._id.toString()
      }))
    })
  } catch (error) {
    console.error('Error fetching lesson videos:', error)
    return NextResponse.json(
      { error: 'Lỗi server khi tải video' },
      { status: 500 }
    )
  }
}

// POST - Upload video for a lesson
export async function POST(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    const { id } = await params

    if (!ObjectId.isValid(id)) {
      return NextResponse.json(
        { error: 'ID bài học không hợp lệ' },
        { status: 400 }
      )
    }

    const formData = await request.formData()
    const videoFile = formData.get('video') as File
    const title = formData.get('title') as string
    const description = formData.get('description') as string
    const uploadedBy = formData.get('uploadedBy') as string

    if (!videoFile) {
      return NextResponse.json(
        { error: 'Vui lòng chọn file video' },
        { status: 400 }
      )
    }

    if (!title) {
      return NextResponse.json(
        { error: 'Vui lòng nhập tiêu đề video' },
        { status: 400 }
      )
    }

    // Validate file type
    const allowedTypes = ['video/mp4', 'video/avi', 'video/mov', 'video/wmv', 'video/webm']
    if (!allowedTypes.includes(videoFile.type)) {
      return NextResponse.json(
        { error: 'Định dạng file không được hỗ trợ. Chỉ chấp nhận: MP4, AVI, MOV, WMV, WebM' },
        { status: 400 }
      )
    }

    // Check file size (max 500MB)
    const maxSize = 500 * 1024 * 1024 // 500MB
    if (videoFile.size > maxSize) {
      return NextResponse.json(
        { error: 'File video quá lớn. Vui lòng chọn file nhỏ hơn 500MB' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const lessonsCollection = db.collection('lessons')
    const classroomsCollection = db.collection('classrooms')
    const videosCollection = db.collection('lesson_videos')

    // Get lesson info
    const lesson = await lessonsCollection.findOne({ _id: new ObjectId(id) })
    if (!lesson) {
      return NextResponse.json(
        { error: 'Không tìm thấy bài học' },
        { status: 404 }
      )
    }

    // Get classroom info
    const classroom = await classroomsCollection.findOne({ _id: new ObjectId(lesson.classroomId) })
    if (!classroom) {
      return NextResponse.json(
        { error: 'Không tìm thấy lớp học' },
        { status: 404 }
      )
    }

    try {
      // Upload to Google Drive
      const videoBuffer = Buffer.from(await videoFile.arrayBuffer())
      
      // Get actual user ID from Google auth cookie (optional for this flow)
      let userId = request.cookies.get('google_user_id')?.value;
      
      console.log('🔍 Debug - Available cookies:', {
        google_user_id: userId ? 'present' : 'missing',
        google_access_token: request.cookies.get('google_access_token')?.value ? 'present' : 'missing',
        google_refresh_token: request.cookies.get('google_refresh_token')?.value ? 'present' : 'missing'
      });
      
      // If no Google userId, generate a temporary one based on session or request
      if (!userId) {
        // Option 1: Use a session-based temp ID (for demo)
        userId = `temp-${Date.now()}`;
        console.log(`🆔 Generated temporary userId: ${userId}`);
      } else {
        console.log(`👤 Existing Google User ID: ${userId}`);
      }
      
      // Get user's OAuth tokens from storage or cookies or file
      let userTokens = getUserTokens(userId)
      
      // If no tokens in memory, try to get from cookies
      if (!userTokens) {
        const accessToken = request.cookies.get('google_access_token')?.value
        const refreshToken = request.cookies.get('google_refresh_token')?.value
        
        if (accessToken || refreshToken) {
          userTokens = {
            access_token: accessToken,
            refresh_token: refreshToken
          }
          // Store back in memory for this session
          setUserTokens(userId, userTokens)
        }
      }
      
      // If still no tokens, try to load from file
      if (!userTokens) {
        userTokens = loadTokensFromFile(userId)
        if (userTokens) {
          setUserTokens(userId, userTokens) // Store in memory
        }
      }
      
      if (!userTokens || !userTokens.access_token) {
        console.log('❌ No Google Drive tokens found - user needs to authorize Google Drive');
        return NextResponse.json(
          { 
            error: 'Để upload video, bạn cần authorize Google Drive.',
            authUrl: '/api/auth/google',
            message: 'Click vào đây để kết nối với Google Drive của bạn',
            requiresGoogleAuth: true
          },
          { status: 401 }
        )
      }

      // Create folder structure and upload to Google Drive
      // Each teacher uploads to their own Drive with organized folder structure
      const folderId = await createUserVideoFolder(userTokens, lesson.title, classroom.name)
      
      if (!folderId) {
        return NextResponse.json(
          { error: 'Không thể tạo folder trong Google Drive' },
          { status: 500 }
        )
      }
      
      const uploadResult = await uploadVideoWithOAuth(
        userTokens,
        videoBuffer,
        `[${lesson.title}] ${videoFile.name}`, // Add lesson title prefix
        videoFile.type,
        folderId
      )

      // Save video info to database
      const videoData = {
        lessonId: id,
        classroomId: lesson.classroomId,
        title: title.trim(),
        description: description?.trim() || '',
        fileName: videoFile.name,
        originalFileName: videoFile.name,
        fileSize: videoFile.size,
        fileType: videoFile.type,
        driveFileId: uploadResult.fileId,
        webViewLink: uploadResult.webViewLink,
        webContentLink: uploadResult.webContentLink,
        uploadedBy,
        uploadedAt: new Date().toISOString(),
        isProcessed: true,
        metadata: {
          duration: null, // Will be extracted later
          resolution: null,
          format: videoFile.type.split('/')[1]
        }
      }

      const result = await videosCollection.insertOne(videoData)

      return NextResponse.json({
        message: 'Upload video thành công',
        video: {
          ...videoData,
          _id: result.insertedId.toString()
        }
      }, { status: 201 })

    } catch (uploadError: any) {
      console.error('Error uploading video to Google Drive:', uploadError)
      
      // Handle specific Google Drive API errors
      if (uploadError.message?.includes('Google Drive API chưa được kích hoạt')) {
        return NextResponse.json(
          { error: 'Google Drive API chưa được kích hoạt. Vui lòng liên hệ admin để kích hoạt API.' },
          { status: 503 }
        )
      }
      
      if (uploadError.status === 403) {
        return NextResponse.json(
          { error: 'Không có quyền truy cập Google Drive. Vui lòng kiểm tra cấu hình API.' },
          { status: 403 }
        )
      }
      
      return NextResponse.json(
        { error: 'Lỗi khi upload video lên Google Drive' },
        { status: 500 }
      )
    }

  } catch (error) {
    console.error('Error in video upload:', error)
    return NextResponse.json(
      { error: 'Lỗi server khi upload video' },
      { status: 500 }
    )
  }
}