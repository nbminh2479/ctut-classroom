// Test Answer Shuffling
const axios = require('axios')

const BASE_URL = 'http://localhost:3000'
const TEST_CONFIG = {
  testId: '68958e58ab34e249f9e41704', // Working test
  studentId: '687fdce125576e5838e836b6',
  studentName: 'minh',
  testPassword: '1'
}

const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m'
}

function log(color, message) {
  console.log(`${colors[color]}${message}${colors.reset}`)
}

async function testAnswerShuffling() {
  log('cyan', '\n=== 🎲 ANSWER SHUFFLING TEST ===')
  log('yellow', 'Testing if answer order changes each attempt...')
  
  try {
    const attempts = []
    
    for (let i = 1; i <= 3; i++) {
      log('blue', `\n--- Attempt ${i} ---`)
      
      const response = await axios.post(`${BASE_URL}/api/test/${TEST_CONFIG.testId}/start`, {
        studentId: TEST_CONFIG.studentId,
        studentName: TEST_CONFIG.studentName,
        testPassword: TEST_CONFIG.testPassword,
        forceNewSession: true
      })
      
      if (response.data.success && response.data.session?.shuffledQuestions?.length > 0) {
        const question = response.data.session.shuffledQuestions[0]
        const answerOrder = question.answers
        
        attempts.push({
          attempt: i,
          answers: answerOrder,
          question: question.question?.substring(0, 50)
        })
        
        log('green', `✅ Attempt ${i} - Question: ${question.question}`)
        log('white', `   Answer order: [${answerOrder.join(', ')}]`)
        
        // Check if answers are available
        if (answerOrder && answerOrder.length > 0) {
          log('blue', `   First answer: "${answerOrder[0]}"`)
          log('blue', `   Last answer: "${answerOrder[answerOrder.length - 1]}"`)
        }
        
        await new Promise(resolve => setTimeout(resolve, 1000))
      } else {
        log('red', `❌ Attempt ${i} failed`)
      }
    }
    
    // Analyze answer shuffling
    log('cyan', '\n=== ANSWER SHUFFLING ANALYSIS ===')
    
    if (attempts.length >= 2) {
      let identicalOrders = 0
      let differentOrders = 0
      
      for (let i = 1; i < attempts.length; i++) {
        const prev = attempts[i-1].answers
        const curr = attempts[i].answers
        
        const isIdentical = JSON.stringify(prev) === JSON.stringify(curr)
        
        if (isIdentical) {
          identicalOrders++
          log('red', `⚠️  Attempt ${i+1} vs ${i}: IDENTICAL answer order (BAD)`)
          log('white', `   Both: [${prev.join(', ')}]`)
        } else {
          differentOrders++
          log('green', `✅ Attempt ${i+1} vs ${i}: DIFFERENT answer order (GOOD)`)
          log('white', `   Prev: [${prev.join(', ')}]`)
          log('white', `   Curr: [${curr.join(', ')}]`)
        }
      }
      
      log('bright', `\n📊 Answer Shuffling Results:`)
      log('green', `   ✅ Different orders: ${differentOrders}`)
      log('red', `   ❌ Identical orders: ${identicalOrders}`)
      
      if (differentOrders > 0) {
        log('green', '🎉 ANSWER SHUFFLING WORKING! Answer order changes each attempt')
      } else {
        log('red', '❌ ANSWER SHUFFLING FAILED! Answer order stays the same')
      }
    }
    
  } catch (error) {
    log('red', `❌ Test error: ${error.message}`)
  }
}

async function testAnswerMappingScoring() {
  log('cyan', '\n=== 🎯 ANSWER MAPPING SCORING TEST ===')
  log('yellow', 'Testing if shuffled answers still score correctly...')
  
  try {
    // Create new session
    const startResponse = await axios.post(`${BASE_URL}/api/test/${TEST_CONFIG.testId}/start`, {
      studentId: TEST_CONFIG.studentId,
      studentName: TEST_CONFIG.studentName,  
      testPassword: TEST_CONFIG.testPassword,
      forceNewSession: true
    })
    
    if (startResponse.data.success && startResponse.data.session?.shuffledQuestions?.length > 0) {
      const question = startResponse.data.session.shuffledQuestions[0]
      
      log('blue', '📋 Question details:')
      log('white', `   Question: ${question.question}`)
      log('white', `   Shuffled answers: [${question.answers.join(', ')}]`)
      
      // Try to find correct answer in shuffled list
      // Since we know correct answer is "1945", find it in shuffled array
      const correctAnswerText = "1945"
      const shuffledCorrect = question.answers.find(ans => ans === correctAnswerText)
      
      if (shuffledCorrect) {
        log('green', `✅ Found correct answer "${correctAnswerText}" in shuffled list`)
        
        // Submit with shuffled correct answer
        const submitResponse = await axios.post(`${BASE_URL}/api/submit-test`, {
          testId: TEST_CONFIG.testId,
          studentId: TEST_CONFIG.studentId,
          answers: { 0: shuffledCorrect },
          violations: [],
          completedAt: new Date().toISOString(),
          submissionType: 'MANUAL'
        })
        
        log('blue', '\n📊 Submit results:')
        if (submitResponse.data.success) {
          const scoring = submitResponse.data.scoring
          log('white', `   Score: ${scoring.score}/10`)
          log('white', `   Correct: ${scoring.correct}/${scoring.total}`)
          
          if (scoring.score > 0) {
            log('green', '🎉 MAPPING WORKS! Shuffled answer scored correctly')
          } else {
            log('red', '❌ MAPPING FAILED! No score despite correct answer')
          }
        } else {
          log('red', `❌ Submit failed: ${submitResponse.data.error}`)
        }
      } else {
        log('red', `❌ Could not find correct answer "${correctAnswerText}" in shuffled list`)
      }
    }
    
  } catch (error) {
    log('red', `❌ Test error: ${error.message}`)
  }
}

async function runAnswerTests() {
  log('bright', '🧪 ANSWER SHUFFLING TESTS')
  log('white', `Server: ${BASE_URL}`)
  log('white', `Test: ${TEST_CONFIG.testId}`)
  
  await testAnswerShuffling()
  await testAnswerMappingScoring()
  
  log('bright', '\n🏁 ANSWER SHUFFLING TESTS COMPLETED')
}

runAnswerTests()
  .then(() => {
    log('green', '\n✅ All answer shuffling tests completed!')
    process.exit(0)
  })
  .catch((error) => {
    log('red', `\n❌ Tests failed: ${error.message}`)
    process.exit(1)
  })