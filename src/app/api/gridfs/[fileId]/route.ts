import { NextRequest, NextResponse } from 'next/server'
import { getGridFSBucket } from '@/lib/gridfs'
import { ObjectId } from 'mongodb'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ fileId: string }> }
): Promise<Response> {
  try {
    const { fileId } = await params

    if (!ObjectId.isValid(fileId)) {
      return NextResponse.json(
        { error: 'Invalid file ID' },
        { status: 400 }
      )
    }

    const bucket = await getGridFSBucket()
    
    // Get file info first
    const files = await bucket.find({ _id: new ObjectId(fileId) }).toArray()
    
    if (files.length === 0) {
      return NextResponse.json(
        { error: 'File not found' },
        { status: 404 }
      )
    }

    const file = files[0]
    
    // Create a download stream
    const downloadStream = bucket.openDownloadStream(new ObjectId(fileId))
    
    // Convert stream to buffer
    const chunks: Buffer[] = []
    
    return new Promise<Response>((resolve, reject) => {
      downloadStream.on('data', (chunk) => {
        chunks.push(chunk)
      })
      
      downloadStream.on('end', () => {
        const buffer = Buffer.concat(chunks)
        
        // Return the image with proper content type
        resolve(new NextResponse(buffer, {
          status: 200,
          headers: {
            'Content-Type': file.contentType || 'image/png',
            'Content-Length': buffer.length.toString(),
            'Cache-Control': 'public, max-age=31536000, immutable',
          },
        }))
      })
      
      downloadStream.on('error', (error) => {
        console.error('Error reading file from GridFS:', error)
        resolve(NextResponse.json(
          { error: 'Error reading file' },
          { status: 500 }
        ))
      })
    })

  } catch (error) {
    console.error('Error fetching file from GridFS:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
