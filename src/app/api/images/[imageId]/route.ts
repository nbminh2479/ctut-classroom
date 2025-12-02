import { NextRequest, NextResponse } from 'next/server'
import { downloadFileFromGridFS } from '@/lib/gridfs'

// GET - Stream image from GridFS for inline display
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ imageId: string }> }
) {
  try {
    const { imageId } = await params

    if (!imageId) {
      return NextResponse.json({
        error: 'Missing image ID',
        message: 'Thiếu ID ảnh'
      }, { status: 400 })
    }

    // Download image from GridFS
    const fileData = await downloadFileFromGridFS(imageId)

    // Verify it's an image
    const isImage = fileData.mimeType.startsWith('image/') || 
                   ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml'].includes(fileData.mimeType)

    if (!isImage) {
      return NextResponse.json({
        error: 'Not an image file',
        message: 'File này không phải là ảnh'
      }, { status: 400 })
    }

    // Stream image with proper headers for inline display
    return new NextResponse(fileData.stream as any, {
      headers: {
        'Content-Type': fileData.mimeType,
        'Content-Length': fileData.size.toString(),
        'Cache-Control': 'public, max-age=31536000', // Cache for 1 year
        'ETag': `"${imageId}"`,
        // No Content-Disposition for inline display
      }
    })

  } catch (error) {
    console.error('❌ Error streaming image:', error)
    
    // Return a placeholder image or error response
    return NextResponse.json({
      error: 'Image not found',
      message: 'Không tìm thấy ảnh'
    }, { status: 404 })
  }
}