import { NextRequest, NextResponse } from 'next/server'
import { readFileSync } from 'fs'
import path from 'path'

export async function GET(request: NextRequest) {
  try {
    // Đường dẫn đến file mẫu
    const filePath = path.join(process.cwd(), 'sample-questions.xlsx')
    
    // Đọc file
    const fileBuffer = readFileSync(filePath)
    
    // Tạo response với file
    const response = new NextResponse(fileBuffer)
    
    // Set headers để download file
    response.headers.set('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    response.headers.set('Content-Disposition', 'attachment; filename="sample-questions.xlsx"')
    response.headers.set('Content-Length', fileBuffer.length.toString())
    
    return response
  } catch (error) {
    console.error('Error downloading sample file:', error)
    return NextResponse.json(
      { error: 'Không thể tải file mẫu' },
      { status: 500 }
    )
  }
}
