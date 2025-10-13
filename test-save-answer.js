/**
 * Script để test API save-answer sau khi fix
 */

const testSaveAnswerAPI = async () => {
  console.log('🧪 Testing save-answer API...\n');
  
  // Test data - thay thế bằng data thực
  const testData = {
    sessionId: 'session_1728855600000_abc123', // Replace with actual sessionId
    studentId: '6745b8aa4d1234567890efgh', // Replace with actual ObjectId
    testId: '6745b8aa4d1234567890abcd', // Replace with actual testId
    questionIndex: 0,
    selectedAnswer: 'A',
    currentQuestionIndex: 0
  };
  
  try {
    console.log('📤 Sending POST request...');
    console.log('Request data:', testData);
    
    const response = await fetch('http://localhost:3000/api/test-session/save-answer', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(testData)
    });
    
    const result = await response.json();
    
    console.log('\n📥 Response:');
    console.log('Status:', response.status);
    console.log('Result:', result);
    
    if (response.ok) {
      console.log('\n✅ Save answer API working correctly!');
    } else {
      console.log('\n❌ Save answer API failed:', result.message || result.error);
      
      // Debug suggestions
      console.log('\n🔧 Debug suggestions:');
      if (result.details?.includes('ObjectId')) {
        console.log('- Check if studentId is a valid ObjectId string');
      }
      if (result.message?.includes('phiên làm bài')) {
        console.log('- Check if session exists in test_restore collection');
        console.log('- Verify sessionId, studentId, testId match exactly');
      }
    }
    
  } catch (error) {
    console.error('\n❌ Request failed:', error.message);
    console.log('\n🔧 Possible issues:');
    console.log('- Server is not running on localhost:3000');
    console.log('- Network connectivity issues');
    console.log('- CORS policy blocking the request');
  }
};

// Test GET endpoint
const testGetSession = async () => {
  console.log('\n🧪 Testing GET session...\n');
  
  const params = new URLSearchParams({
    sessionId: 'session_1728855600000_abc123', // Replace with actual
    studentId: '6745b8aa4d1234567890efgh', // Replace with actual
    testId: '6745b8aa4d1234567890abcd' // Replace with actual
  });
  
  try {
    const response = await fetch(`http://localhost:3000/api/test-session/save-answer?${params}`);
    const result = await response.json();
    
    console.log('GET Response:', {
      status: response.status,
      result
    });
    
  } catch (error) {
    console.error('GET Request failed:', error.message);
  }
};

// Run tests
if (typeof window === 'undefined') {
  // Node.js environment
  const fetch = require('node-fetch');
  
  testSaveAnswerAPI()
    .then(() => testGetSession())
    .catch(console.error);
} else {
  // Browser environment
  console.log('Run these functions in browser console:');
  console.log('- testSaveAnswerAPI()');
  console.log('- testGetSession()');
}

// Export for browser usage
if (typeof window !== 'undefined') {
  window.testSaveAnswerAPI = testSaveAnswerAPI;
  window.testGetSession = testGetSession;
}