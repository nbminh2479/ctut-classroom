import { NextRequest, NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'

export async function GET() {
  try {
    let result = 'Testing PDF parse and upload directory:\n'
    
    // Check upload directory
    const uploadsDir = path.join(process.cwd(), 'uploads', 'materials')
    result += `Upload directory: ${uploadsDir}\n`
    
    try {
      const dirExists = fs.existsSync(uploadsDir)
      result += `Directory exists: ${dirExists}\n`
      
      if (dirExists) {
        const files = fs.readdirSync(uploadsDir)
        result += `Files in directory: ${files.length}\n`
        
        const pdfFiles = files.filter(file => file.toLowerCase().endsWith('.pdf'))
        result += `PDF files found: ${pdfFiles.length}\n`
        
        if (pdfFiles.length > 0) {
          result += `First PDF: ${pdfFiles[0]}\n`
          
          const filePath = path.join(uploadsDir, pdfFiles[0])
          const fileExists = fs.existsSync(filePath)
          result += `First PDF exists: ${fileExists}\n`
          
          if (fileExists) {
            const stats = fs.statSync(filePath)
            result += `File size: ${stats.size} bytes\n`
          }
        }
      }
    } catch (error) {
      result += `❌ Directory check failed: ${error instanceof Error ? error.message : error}\n`
    }
    
    // Test pdf-parse import
    result += '\nTesting PDF parse availability:\n'
    
    try {
      const pdfParse = await import('pdf-parse')
      result += '✅ Dynamic import successful\n'
      result += `Module: ${typeof pdfParse}\n`
      result += `Default: ${typeof pdfParse.default}\n`
      
      if (typeof (pdfParse.default || pdfParse) === 'function') {
        result += '✅ Module is callable\n'
      } else {
        result += '❌ Module is not callable\n'
      }
    } catch (error) {
      result += `❌ Dynamic import failed: ${error instanceof Error ? error.message : error}\n`
    }
    
    try {
      const pdfParse = require('pdf-parse')
      result += '✅ CommonJS require successful\n'
      result += `Module: ${typeof pdfParse}\n`
      
      if (typeof pdfParse === 'function') {
        result += '✅ Required module is callable\n'
      } else {
        result += '❌ Required module is not callable\n'
      }
    } catch (error) {
      result += `❌ CommonJS require failed: ${error instanceof Error ? error.message : error}\n`
    }
    
    return NextResponse.json({ 
      message: 'PDF Parse and Directory Test', 
      result,
      uploadsDir,
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    return NextResponse.json({ 
      error: 'Test failed', 
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 })
  }
}
