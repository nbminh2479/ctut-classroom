/**
 * Test script cho enhanced shuffle algorithm
 */

// Copy thuật toán shuffle từ API
function shuffleArray(array, seed) {
  const shuffled = [...array]
  
  // Enhanced seed generation with better distribution
  let seedNumber = 0
  for (let i = 0; i < seed.length; i++) {
    seedNumber = (seedNumber * 33 + seed.charCodeAt(i)) % 2147483647
  }
  
  // Add extra entropy from seed length and character distribution
  const seedLength = seed.length
  const seedSum = seed.split('').reduce((sum, char) => sum + char.charCodeAt(0), 0)
  seedNumber = (seedNumber + seedLength * 1009 + seedSum * 1013) % 2147483647
  
  // Multiple RNG passes for better distribution
  let rng1 = Math.abs(seedNumber) % 2147483647
  let rng2 = Math.abs(seedNumber * 48271) % 2147483647
  
  const random = () => {
    rng1 = (rng1 * 16807) % 2147483647
    rng2 = (rng2 * 48271) % 2147483647
    return ((rng1 / 2147483647) + (rng2 / 2147483647)) / 2
  }
  
  // Enhanced Fisher-Yates shuffle with multiple passes for small arrays
  const passes = Math.max(1, Math.ceil(4 / shuffled.length)) // More passes for smaller arrays
  
  for (let pass = 0; pass < passes; pass++) {
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1))
      if (j >= 0 && j < shuffled.length && i >= 0 && i < shuffled.length) {
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
      }
    }
  }
  
  return shuffled
}

// Test với dữ liệu giống như trong log
const testData = {
  studentId: '6895fba3092c3814a80593cd',
  testId: '68ecda54c3daa77c88e3fe53',
  questions: [
    { _id: '68ecda54c3daa77c88e3fe54', question: 'Thủ đô của Việt Nam là gì?' },
    { _id: '68ecda54c3daa77c88e3fe55', question: 'Những phép tính nào sau đây có tổng bằng 10?' },
    { _id: '68ecda54c3daa77c88e3fe56', question: 'Câu hỏi thứ 3' }
  ]
}

console.log('🧪 Testing enhanced shuffle algorithm...\n')

// Test với nhiều attempt khác nhau
for (let attemptNumber = 1; attemptNumber <= 10; attemptNumber++) {
  const randomComponent = Math.random().toString(36).substring(2, 15)
  const timeComponent = Date.now() + Math.floor(Math.random() * 1000) + attemptNumber * 1000
  const questionSeed = `${testData.studentId}_${testData.testId}_attempt_${attemptNumber}_${timeComponent}_${randomComponent}`
  
  const originalIndices = [0, 1, 2] // 3 questions
  const shuffledIndices = shuffleArray(originalIndices, questionSeed)
  const selectedIndex = shuffledIndices[0] // Lấy câu đầu tiên
  const selectedQuestion = testData.questions[selectedIndex]
  
  console.log(`Attempt ${attemptNumber}:`)
  console.log(`  - Shuffled indices: [${shuffledIndices.join(', ')}]`)
  console.log(`  - Selected index: ${selectedIndex}`)
  console.log(`  - Selected question: ${selectedQuestion.question}`)
  console.log(`  - Seed hash: ${questionSeed.substring(0, 40)}...`)
  console.log('')
}

// Test distribution
console.log('📊 Testing distribution over 100 attempts...')
const distribution = { 0: 0, 1: 0, 2: 0 }

for (let i = 0; i < 100; i++) {
  const randomComponent = Math.random().toString(36).substring(2, 15)
  const timeComponent = Date.now() + Math.floor(Math.random() * 1000) + i * 100
  const questionSeed = `${testData.studentId}_${testData.testId}_attempt_${i}_${timeComponent}_${randomComponent}`
  
  const originalIndices = [0, 1, 2]
  const shuffledIndices = shuffleArray(originalIndices, questionSeed)
  const selectedIndex = shuffledIndices[0]
  
  distribution[selectedIndex]++
}

console.log('Distribution results:')
console.log(`  - Question 0: ${distribution[0]}% (${distribution[0]} times)`)
console.log(`  - Question 1: ${distribution[1]}% (${distribution[1]} times)`)
console.log(`  - Question 2: ${distribution[2]}% (${distribution[2]} times)`)

const maxDiff = Math.max(...Object.values(distribution)) - Math.min(...Object.values(distribution))
console.log(`\nMax difference: ${maxDiff}% (should be < 20% for good distribution)`)

if (maxDiff < 20) {
  console.log('✅ Distribution looks good!')
} else {
  console.log('❌ Distribution still needs improvement')
}