// Debug script để kiểm tra API response format
const axios = require('axios')

const BASE_URL = 'http://localhost:3000'
const TEST_CONFIG = {
  testId: '68f3992ed57839c672b17759',
  studentId: '687fdce125576e5838e836b6',
  studentName: 'minh',
  testPassword: '1'
}

async function debugAPI() {
  try {
    console.log('🔍 Testing API response format...')
    
    const response = await axios.post(`${BASE_URL}/api/test/${TEST_CONFIG.testId}/start`, {
      studentId: TEST_CONFIG.studentId,
      studentName: TEST_CONFIG.studentName,
      testPassword: TEST_CONFIG.testPassword
    })
    
    console.log('📊 Response status:', response.status)
    console.log('📋 Response data keys:', Object.keys(response.data))
    console.log('📄 Full response:')
    console.log(JSON.stringify(response.data, null, 2))
    
  } catch (error) {
    console.error('❌ API Error:')
    if (error.response) {
      console.log('Status:', error.response.status)
      console.log('Data:', error.response.data)
    } else {
      console.log('Message:', error.message)
    }
  }
}

debugAPI()