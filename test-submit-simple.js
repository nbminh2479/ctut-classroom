// Simple submit test to check server logs
const axios = require('axios')

async function testSubmitWithLogs() {
  try {
    console.log('🔍 Testing submit to see server logs...')
    
    // Use working test  
    const testConfig = {
      testId: '68958e58ab34e249f9e41704',
      studentId: '687fdce125576e5838e836b6',
      studentName: 'minh',
      testPassword: '1'
    }
    
    // Start session
    const startResponse = await axios.post('http://localhost:3000/api/test/' + testConfig.testId + '/start', {
      studentId: testConfig.studentId,
      studentName: testConfig.studentName,
      testPassword: testConfig.testPassword,
      forceNewSession: true
    })
    
    if (startResponse.data.success) {
      console.log('✅ Test started, now submitting with real answer...')
      
      // Submit với đáp án đúng "1945"
      const submitResponse = await axios.post('http://localhost:3000/api/submit-test', {
        testId: testConfig.testId,
        studentId: testConfig.studentId,
        answers: { 0: "1945" }, // Đáp án đúng
        violations: [],
        completedAt: new Date().toISOString(),
        submissionType: 'MANUAL'
      })
      
      console.log('📊 Submit result:', {
        success: submitResponse.data.success,
        score: submitResponse.data.scoring?.score,
        correct: submitResponse.data.scoring?.correct,
        total: submitResponse.data.scoring?.total
      })
      
      if (submitResponse.data.scoring?.score > 0) {
        console.log('🎉 SCORING WORKS! Got score:', submitResponse.data.scoring.score)
      } else {
        console.log('❌ Scoring still not working, check server logs')
      }
    }
    
  } catch (error) {
    console.error('❌ Error:', error.message)
    if (error.response) {
      console.log('Response:', error.response.data)
    }
  }
}

testSubmitWithLogs()