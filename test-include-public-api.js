/**
 * Test script để kiểm tra API question-set với includePublic=true
 * 
 * Script này sẽ test các trường hợp:
 * 1. Lấy bộ câu hỏi của giáo viên (không includePublic) - chỉ lấy của mình
 * 2. Lấy bộ câu hỏi của giáo viên + công khai (includePublic=true) - lấy của mình + công khai không bị khóa
 * 3. Lấy tất cả bộ câu hỏi công khai (isPublic=true) - lấy tất cả công khai không bị khóa
 */

const BASE_URL = 'http://localhost:3000'

async function testQuestionSetAPI() {
  console.log('🧪 BẮT ĐẦU TEST API QUESTION-SET\n')
  
  // Thay teacherId này bằng ID thực tế của giáo viên trong database
  const teacherId = 'YOUR_TEACHER_ID' // TODO: Thay bằng teacherId thực tế
  
  try {
    // Test 1: Lấy chỉ bộ câu hỏi của giáo viên
    console.log('📋 Test 1: Lấy chỉ bộ câu hỏi của giáo viên')
    const response1 = await fetch(`${BASE_URL}/api/question-set?teacherId=${teacherId}&metadata=true`)
    const data1 = await response1.json()
    console.log(`   ✅ Kết quả: ${data1.length} bộ câu hỏi`)
    console.log(`   📊 Chi tiết:`)
    data1.forEach((qs, index) => {
      console.log(`      ${index + 1}. "${qs.title}" - ${qs.isPublic ? 'Công khai' : 'Riêng tư'} - Teacher: ${qs.teacherName}`)
    })
    console.log()
    
    // Test 2: Lấy bộ câu hỏi của giáo viên + công khai
    console.log('📋 Test 2: Lấy bộ câu hỏi của giáo viên + công khai (includePublic=true)')
    const response2 = await fetch(`${BASE_URL}/api/question-set?teacherId=${teacherId}&includePublic=true&metadata=true`)
    const data2 = await response2.json()
    console.log(`   ✅ Kết quả: ${data2.length} bộ câu hỏi`)
    console.log(`   📊 Chi tiết:`)
    const myQuestions = data2.filter(qs => qs.teacherId === teacherId)
    const publicQuestions = data2.filter(qs => qs.teacherId !== teacherId && qs.isPublic)
    console.log(`      - Của tôi: ${myQuestions.length} bộ`)
    console.log(`      - Công khai của người khác: ${publicQuestions.length} bộ`)
    data2.forEach((qs, index) => {
      const isMine = qs.teacherId === teacherId
      const icon = isMine ? '👤' : '🌍'
      console.log(`      ${index + 1}. ${icon} "${qs.title}" - ${qs.isPublic ? 'Công khai' : 'Riêng tư'} - Teacher: ${qs.teacherName}${qs.isLocked ? ' [KHÓA]' : ''}`)
    })
    console.log()
    
    // Test 3: Lấy tất cả bộ câu hỏi công khai
    console.log('📋 Test 3: Lấy tất cả bộ câu hỏi công khai (isPublic=true)')
    const response3 = await fetch(`${BASE_URL}/api/question-set?isPublic=true&metadata=true`)
    const data3 = await response3.json()
    console.log(`   ✅ Kết quả: ${data3.length} bộ câu hỏi`)
    console.log(`   📊 Chi tiết:`)
    data3.forEach((qs, index) => {
      console.log(`      ${index + 1}. "${qs.title}" - Teacher: ${qs.teacherName}${qs.isLocked ? ' [KHÓA]' : ''}`)
    })
    console.log()
    
    // Kiểm tra logic
    console.log('🔍 KIỂM TRA LOGIC:')
    console.log(`   ✓ Test 1 (chỉ của mình): ${data1.length} bộ`)
    console.log(`   ✓ Test 2 (của mình + công khai): ${data2.length} bộ`)
    console.log(`   ✓ Test 2 phải >= Test 1: ${data2.length >= data1.length ? '✅ ĐÚNG' : '❌ SAI'}`)
    console.log(`   ✓ Số bộ công khai trong Test 2: ${publicQuestions.length}`)
    console.log(`   ✓ Test 2 không có bộ bị khóa của người khác: ${data2.filter(qs => qs.teacherId !== teacherId && qs.isLocked).length === 0 ? '✅ ĐÚNG' : '❌ SAI'}`)
    console.log()
    
    console.log('✅ HOÀN THÀNH TEST')
    
  } catch (error) {
    console.error('❌ LỖI:', error.message)
  }
}

// Chạy test
testQuestionSetAPI()
