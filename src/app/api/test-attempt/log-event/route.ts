import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'

export async function POST(request: NextRequest) {
  try {
    // *** KIỂM TRA CONTENT-TYPE VÀ BODY TRƯỚC KHI PARSE ***
    const contentType = request.headers.get('content-type')
    if (!contentType || !contentType.includes('application/json')) {
      console.log('❌ Invalid content-type:', contentType)
      return NextResponse.json({ 
        success: false, 
        message: 'Content-Type must be application/json' 
      }, { status: 400 })
    }

    // Clone request để đọc body text trước
    const clonedRequest = request.clone()
    const bodyText = await clonedRequest.text()
    
    if (!bodyText || bodyText.trim() === '') {
      console.log('❌ Empty request body')
      return NextResponse.json({ 
        success: false, 
        message: 'Request body is empty' 
      }, { status: 400 })
    }

    console.log('📤 LOG-EVENT Raw body:', bodyText.substring(0, 200))
    
    let eventData
    try {
      eventData = JSON.parse(bodyText)
    } catch (parseError) {
      console.error('❌ JSON Parse Error in log-event:', parseError)
      return NextResponse.json({ 
        success: false, 
        message: 'Invalid JSON format' 
      }, { status: 400 })
    }

    const db = await connectDB()
    
    // Validate required fields
    if (!eventData.attemptId || !eventData.eventType) {
      return NextResponse.json({ 
        success: false, 
        message: 'Missing required fields: attemptId, eventType' 
      }, { status: 400 })
    }
    
    // Log the event (not a violation)
    const logEntry = {
      attemptId: eventData.attemptId,
      eventType: eventData.eventType,
      timestamp: eventData.timestamp || new Date(),
      userAgent: eventData.userAgent,
      deviceFingerprint: eventData.deviceFingerprint,
      note: eventData.note || '',
      metadata: {
        ip: request.headers.get('x-forwarded-for') || 
            request.headers.get('x-real-ip') || 
            'unknown',
        ...eventData.metadata
      }
    }
    
    // Insert into test_attempt_events collection (separate from violations)
    await db.collection('test_attempt_events').insertOne(logEntry)
    
    console.log(`📝 Logged event: ${eventData.eventType} for attempt ${eventData.attemptId}`)
    
    return NextResponse.json({ 
      success: true,
      message: 'Event logged successfully'
    })
    
  } catch (error) {
    console.error('Error logging test attempt event:', error)
    return NextResponse.json({ 
      success: false, 
      message: 'Failed to log event' 
    }, { status: 500 })
  }
}
