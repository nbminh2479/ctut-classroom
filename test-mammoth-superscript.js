const mammoth = require('mammoth');
const fs = require('fs');

/**
 * Script để test khả năng parse superscript và subscript từ Word documents
 * 
 * Hướng dẫn:
 * 1. Tạo một file Word với superscript/subscript (ví dụ: 2², H₂O)
 * 2. Lưu file tại đường dẫn được chỉ định dưới đây
 * 3. Chạy: node test-mammoth-superscript.js
 */

async function testSuperscriptParsing() {
  // Thay đổi đường dẫn này đến file Word của bạn
  const testFilePath = './test-superscript.docx';
  
  if (!fs.existsSync(testFilePath)) {
    console.log('❌ File không tồn tại:', testFilePath);
    console.log('\n📝 Để test, hãy:');
    console.log('1. Tạo file Word với tên "test-superscript.docx"');
    console.log('2. Thêm nội dung có superscript (VD: 2² = 4)');
    console.log('3. Lưu file ở thư mục gốc project');
    console.log('4. Chạy lại script này');
    return;
  }

  try {
    console.log('📄 Đang parse file Word...\n');
    
    // Convert to HTML để preserve formatting
    const result = await mammoth.convertToHtml({ path: testFilePath });
    
    console.log('✅ Parse thành công!\n');
    console.log('=== HTML Output (Raw) ===');
    console.log(result.value);
    console.log('\n');
    
    // Simulate our processing logic
    let processedContent = result.value
      // Preserve superscript and subscript
      .replace(/<sup>([^<]+)<\/sup>/g, '<sup>$1</sup>')
      .replace(/<sub>([^<]+)<\/sub>/g, '<sub>$1</sub>')
      // Remove paragraph tags
      .replace(/<p[^>]*>/g, '\n')
      .replace(/<\/p>/g, '')
      .replace(/<br[^>]*>/g, '\n')
      // Remove other HTML tags except sup/sub/img
      .replace(/<(?!\/?(sup|sub|img)\b)[^>]*>/g, '')
      .replace(/\n+/g, '\n')
      .trim();
    
    console.log('=== Processed Content ===');
    console.log(processedContent);
    console.log('\n');
    
    // Check for superscript/subscript
    const hasSuperscript = processedContent.includes('<sup>');
    const hasSubscript = processedContent.includes('<sub>');
    
    console.log('=== Analysis ===');
    console.log(`Có superscript: ${hasSuperscript ? '✅ Yes' : '❌ No'}`);
    console.log(`Có subscript: ${hasSubscript ? '✅ Yes' : '❌ No'}`);
    
    if (result.messages && result.messages.length > 0) {
      console.log('\n⚠️ Mammoth warnings:');
      result.messages.forEach(msg => console.log('  -', msg.message));
    }
    
    console.log('\n✨ Test hoàn tất!');
    
  } catch (error) {
    console.error('❌ Lỗi khi parse file:', error.message);
  }
}

// Chạy test
testSuperscriptParsing();
