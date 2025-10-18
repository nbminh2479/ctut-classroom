// Quick test để xem mapping logs
const axios = require('axios')

async function quickMappingTest() {
  try {
    console.log('🔍 Testing answer mapping with debug logs...')
    
    const testConfig = {
      testId: '68958e58ab34e249f9e41704',
      studentId: '687fdce125576e5838e836b6',
      studentName: 'minh',
      testPassword: '1'
    }
    
    // Start session với answer shuffle
    const startResponse = await axios.post('http://localhost:3000/api/test/' + testConfig.testId + '/start', {
      studentId: testConfig.studentId,
      studentName: testConfig.studentName,
      testPassword: testConfig.testPassword,
      forceNewSession: true
    })
    
    if (startResponse.data.success) {
      const question = startResponse.data.session.shuffledQuestions[0]
      console.log('✅ Got shuffled question:', {
        question: question.question,
        shuffledAnswers: question.answers,
        correctAnswer: 'Should be 1945'
      })
      
      // Submit với đáp án "1945" (regardless of position in shuffled array)
      console.log('\n🎯 Submitting with answer "1945"...')
      
      const submitResponse = await axios.post('http://localhost:3000/api/submit-test', {
        testId: testConfig.testId,
        studentId: testConfig.studentId,
        answers: { 0: "1945" },
        violations: [],
        completedAt: new Date().toISOString(),
        submissionType: 'MANUAL'
      })
      
      console.log('📊 Submit result:', submitResponse.data.scoring)
      
      if (submitResponse.data.scoring?.score > 0) {
        console.log('🎉 SUCCESS! Answer mapping worked correctly')
      } else {
        console.log('❌ FAILED! Check server console for mapping debug logs')
      }
    }
    
  } catch (error) {
    console.error('❌ Error:', error.message)
  }
}

quickMappingTest()