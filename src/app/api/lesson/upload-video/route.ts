import { NextRequest, NextResponse } from 'next/server';
import { uploadVideoWithOAuth } from '@/lib/googleOAuth';
import { connectDB } from '@/lib/mongodb';
import { ObjectId } from 'mongodb';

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

    // Get tokens from cookies
    const accessToken = request.cookies.get('google_access_token')?.value;
    const refreshToken = request.cookies.get('google_refresh_token')?.value;

    if (!accessToken) {
      return NextResponse.json(
        { error: 'Google authorization required' },
        { status: 401 }
      );
    }

    // Convert file to buffer
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Upload to Google Drive
    const tokens = {
      access_token: accessToken,
      refresh_token: refreshToken
    };

    const uploadResult = await uploadVideoWithOAuth(
      tokens,
      buffer,
      file.name,
      file.type,
      process.env.GOOGLE_DRIVE_FOLDER_ID
    );

    // Update lesson in database
    const db = await connectDB();
    await db.collection('lessons').updateOne(
      { _id: new ObjectId(lessonId) },
      {
        $set: {
          videoUrl: uploadResult.webViewLink,
          videoFileId: uploadResult.fileId,
          videoFileName: uploadResult.fileName,
          videoSize: uploadResult.size,
          updatedAt: new Date()
        }
      }
    );

    return NextResponse.json({
      success: true,
      video: {
        url: uploadResult.webViewLink,
        fileId: uploadResult.fileId,
        fileName: uploadResult.fileName,
        size: uploadResult.size
      }
    });

  } catch (error) {
    console.error('Video upload error:', error);
    return NextResponse.json(
      { error: 'Failed to upload video' },
      { status: 500 }
    );
  }
}