import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import { ObjectId } from 'mongodb';
import { uploadVideoToCloudinary } from '@/lib/cloudinary';

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('video') as File;
    const lessonId = formData.get('lessonId') as string;
    
    if (!file) {
      return NextResponse.json(
        { error: 'No video file provided' },
        { status: 400 }
      );
    }

    if (!lessonId) {
      return NextResponse.json(
        { error: 'Lesson ID is required' },
        { status: 400 }
      );
    }

    // Validate file type
    const allowedTypes = ['video/mp4', 'video/avi', 'video/mov', 'video/wmv', 'video/webm'];
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json(
        { error: 'Unsupported file type. Only MP4, AVI, MOV, WMV, WebM are allowed' },
        { status: 400 }
      );
    }

    // Check file size (max 500MB)
    const maxSize = 500 * 1024 * 1024; // 500MB
    if (file.size > maxSize) {
      return NextResponse.json(
        { error: 'File too large. Maximum size is 500MB' },
        { status: 400 }
      );
    }

    // Get lesson info
    const db = await connectDB();
    const lesson = await db.collection('lessons').findOne({ _id: new ObjectId(lessonId) });
    
    if (!lesson) {
      return NextResponse.json(
        { error: 'Lesson not found' },
        { status: 404 }
      );
    }

    // Convert file to buffer
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Upload to Cloudinary
    const uploadResult = await uploadVideoToCloudinary(
      buffer,
      file.name,
      lessonId,
      lesson.classroomId
    );

    // Update lesson in database
    await db.collection('lessons').updateOne(
      { _id: new ObjectId(lessonId) },
      {
        $set: {
          videoUrl: uploadResult.url,
          cloudinaryPublicId: uploadResult.publicId,
          videoFileName: file.name,
          videoSize: uploadResult.size,
          videoDuration: uploadResult.duration,
          updatedAt: new Date()
        }
      }
    );

    return NextResponse.json({
      success: true,
      video: {
        url: uploadResult.url,
        publicId: uploadResult.publicId,
        fileName: file.name,
        size: uploadResult.size,
        duration: uploadResult.duration
      }
    });

  } catch (error) {
    console.error('Video upload error:', error);
    return NextResponse.json(
      { error: 'Failed to upload video', message: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}