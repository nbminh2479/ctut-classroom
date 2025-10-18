// Test script để kiểm tra tối ưu hoá randomization và submit performance
const axios = require('axios')

const BASE_URL = 'http://localhost:3000'

// Test data
const TEST_CONFIG = {
  testId: '68f3998a8f127ecfb594e500',
  studentId: '687fdce125576e5838e836b6',
  studentName: 'minh',
  testPassword: '1'
}

// Màu sắc cho console
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m'
}

function log(color, message) {
  console.log(`${colors[color]}${message}${colors.reset}`)
}

// 🎲 Test 1: Randomization Test
async function testRandomization() {
  log('cyan', '\n=== 🎲 RANDOMIZATION TEST ===')
  log('yellow', 'Testing if question order is truly random across multiple attempts...')
  
  const attempts = []
  
  try {
    for (let i = 1; i <= 5; i++) {
      log('blue', `\n--- Attempt ${i} ---`)
      
      const response = await axios.post(`${BASE_URL}/api/test/${TEST_CONFIG.testId}/start`, {
        studentId: TEST_CONFIG.studentId,
        studentName: TEST_CONFIG.studentName,
        testPassword: TEST_CONFIG.testPassword,
        forceNewSession: true // Force new session for randomization test
      })
      
      if (response.data.success) {
        const questions = response.data.session?.shuffledQuestions || []
        const questionOrder = questions.map(q => q._id)
        const firstThreeQuestions = questions.slice(0, 3).map(q => ({
          id: q._id,
          question: q.question?.substring(0, 50) + '...'
        }))
        
        attempts.push({
          attempt: i,
          order: questionOrder,
          preview: firstThreeQuestions
        })
        
        log('green', `✅ Attempt ${i} successful`)
        log('white', `First 3 questions: ${firstThreeQuestions.map(q => q.id).join(', ')}`)
        
        // Delay giữa các attempts
        await new Promise(resolve => setTimeout(resolve, 1000))
      } else {
        log('red', `❌ Attempt ${i} failed: ${response.data.error}`)
      }
    }
    
    // Phân tích kết quả randomization
    log('cyan', '\n=== RANDOMIZATION ANALYSIS ===')
    
    if (attempts.length >= 2) {
      let identical = 0
      let different = 0
      
      for (let i = 1; i < attempts.length; i++) {
        const prev = attempts[i-1].order
        const curr = attempts[i].order
        
        const isIdentical = JSON.stringify(prev) === JSON.stringify(curr)
        if (isIdentical) {
          identical++
          log('red', `⚠️  Attempt ${i} vs ${i-1}: IDENTICAL order (BAD)`)
        } else {
          different++
          log('green', `✅ Attempt ${i} vs ${i-1}: DIFFERENT order (GOOD)`)
        }
      }
      
      log('bright', `\n📊 Randomization Results:`)
      log('green', `   ✅ Different orders: ${different}`)
      log('red', `   ❌ Identical orders: ${identical}`)
      
      if (different > identical) {
        log('green', '🎉 RANDOMIZATION WORKING! Questions are properly shuffled')
      } else {
        log('red', '❌ RANDOMIZATION FAILED! Questions have same order')
      }
    }
    
  } catch (error) {
    log('red', `❌ Randomization test error: ${error.message}`)
  }
}

// ⚡ Test 2: Submit Performance Test
async function testSubmitPerformance() {
  log('cyan', '\n=== ⚡ SUBMIT PERFORMANCE TEST ===')
  log('yellow', 'Testing submit API speed with different answer sizes...')
  
  try {
    // Tạo test session trước
    log('blue', '📝 Creating test session...')
    const startResponse = await axios.post(`${BASE_URL}/api/test/${TEST_CONFIG.testId}/start`, {
      studentId: TEST_CONFIG.studentId,
      studentName: TEST_CONFIG.studentName,
      testPassword: TEST_CONFIG.testPassword,
      forceNewSession: true // Force new session for performance test
    })
    
    if (!startResponse.data.success) {
      log('red', `❌ Failed to start test: ${startResponse.data.error}`)
      return
    }
    
    const questions = startResponse.data.session?.shuffledQuestions || []
    log('green', `✅ Test started with ${questions.length} questions`)
    
    // Test cases với số lượng answers khác nhau
    const testCases = [
      { name: 'Small (5 answers)', answerCount: 5 },
      { name: 'Medium (10 answers)', answerCount: 10 },
      { name: 'Large (20 answers)', answerCount: Math.min(20, questions.length) },
      { name: 'Full test', answerCount: questions.length }
    ]
    
    for (const testCase of testCases) {
      log('blue', `\n--- Testing ${testCase.name} ---`)
      
      // Tạo mock answers
      const answers = {}
      for (let i = 0; i < testCase.answerCount; i++) {
        if (questions[i]) {
          const question = questions[i]
          if (question.type === '1A' && question.answers?.length > 0) {
            // Chọn đáp án đầu tiên cho 1A
            answers[i] = question.answers[0]
          } else if (question.type === '2A' && question.answers?.length > 0) {
            // Chọn 2 đáp án đầu cho 2A
            answers[i] = question.answers.slice(0, 2)
          } else {
            // Default answer
            answers[i] = 'Test answer'
          }
        }
      }
      
      // Đo thời gian submit
      const submitStart = Date.now()
      
      try {
        const submitResponse = await axios.post(`${BASE_URL}/api/submit-test`, {
          testId: TEST_CONFIG.testId,
          studentId: TEST_CONFIG.studentId,
          answers: answers,
          violations: [],
          completedAt: new Date().toISOString(),
          submissionType: 'MANUAL'
        })
        
        const submitTime = Date.now() - submitStart
        
        if (submitResponse.data.success) {
          const scoring = submitResponse.data.scoring
          const performance = submitResponse.data.performance
          
          log('green', `✅ Submit successful in ${submitTime}ms`)
          log('white', `   📊 Score: ${scoring.score}/10`)
          log('white', `   ✓ Correct: ${scoring.correct}/${scoring.total}`)
          log('white', `   📝 Answered: ${scoring.answered}/${scoring.total}`)
          
          if (performance) {
            log('white', `   ⏱️  Server time: ${performance.totalTime}ms`)
          }
          
          // Đánh giá performance
          if (submitTime < 1000) {
            log('green', '🚀 EXCELLENT performance (< 1s)')
          } else if (submitTime < 3000) {
            log('yellow', '⚡ GOOD performance (< 3s)')
          } else if (submitTime < 5000) {
            log('yellow', '⚠️  ACCEPTABLE performance (< 5s)')
          } else {
            log('red', '🐌 SLOW performance (> 5s)')
          }
          
        } else {
          log('red', `❌ Submit failed: ${submitResponse.data.error}`)
        }
        
      } catch (submitError) {
        const submitTime = Date.now() - submitStart
        log('red', `❌ Submit error after ${submitTime}ms: ${submitError.message}`)
      }
      
      // Delay giữa các test
      await new Promise(resolve => setTimeout(resolve, 1500))
    }
    
  } catch (error) {
    log('red', `❌ Performance test error: ${error.message}`)
  }
}

// 🎯 Test 3: Quick Randomization Check
async function quickRandomCheck() {
  log('cyan', '\n=== 🎯 QUICK RANDOM CHECK ===')
  log('yellow', 'Quick test to see first question in 3 consecutive attempts...')
  
  try {
    for (let i = 1; i <= 3; i++) {
      const response = await axios.post(`${BASE_URL}/api/test/${TEST_CONFIG.testId}/start`, {
        studentId: TEST_CONFIG.studentId,
        studentName: TEST_CONFIG.studentName,
        testPassword: TEST_CONFIG.testPassword,
        forceNewSession: true // Force new session
      })
      
      if (response.data.success && response.data.session?.shuffledQuestions?.length > 0) {
        const firstQuestion = response.data.session.shuffledQuestions[0]
        log('blue', `Attempt ${i}: First question ID = ${firstQuestion._id}`)
        log('white', `   Question: ${firstQuestion.question?.substring(0, 60)}...`)
      }
      
      await new Promise(resolve => setTimeout(resolve, 500))
    }
  } catch (error) {
    log('red', `❌ Quick check error: ${error.message}`)
  }
}

// Main test runner
async function runAllTests() {
  log('bright', '🧪 STARTING OPTIMIZATION TESTS')
  log('white', `Testing server at: ${BASE_URL}`)
  log('white', `Test ID: ${TEST_CONFIG.testId}`)
  log('white', `Student ID: ${TEST_CONFIG.studentId}`)
  
  try {
    // Test 1: Quick check
    await quickRandomCheck()
    
    // Test 2: Full randomization test
    await testRandomization()
    
    // Test 3: Performance test
    await testSubmitPerformance()
    
    log('bright', '\n🏁 ALL TESTS COMPLETED')
    
  } catch (error) {
    log('red', `❌ Test runner error: ${error.message}`)
  }
}

// Chạy tests
if (require.main === module) {
  log('bright', 'Starting optimization tests...')
  log('yellow', 'Make sure your server is running on http://localhost:3000')
  log('yellow', 'Update TEST_CONFIG with real testId and studentId')
  
  runAllTests()
    .then(() => {
      log('green', '\n✅ Test script completed')
      process.exit(0)
    })
    .catch((error) => {
      log('red', `\n❌ Test script failed: ${error.message}`)
      process.exit(1)
    })
}

module.exports = {
  testRandomization,
  testSubmitPerformance,
  quickRandomCheck,
  runAllTests
}