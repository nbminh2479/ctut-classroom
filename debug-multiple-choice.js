import { MongoClient } from 'mongodb';

const client = new MongoClient(process.env.MONGODB_URI || 'mongodb://localhost:27017/CTUT-TEST');

async function debugMultipleChoiceData() {
  try {
    await client.connect();
    console.log('🔍 Connected to MongoDB for debugging...');
    
    const db = client.db('CTUT-TEST');
    
    // Find recent test sessions with selectedAnswers
    const sessions = await db.collection('test_restore')
      .find({ 
        selectedAnswers: { $exists: true } 
      })
      .sort({ _id: -1 })
      .limit(5)
      .toArray();

    console.log('📊 Recent test sessions:', sessions.length);
    
    sessions.forEach((session, index) => {
      console.log(`\n--- Session ${index + 1} ---`);
      console.log('Session ID:', session.sessionId);
      console.log('Student ID:', session.studentId);
      console.log('Selected Answers:', JSON.stringify(session.selectedAnswers, null, 2));
      
      // Analyze each answer
      Object.entries(session.selectedAnswers || {}).forEach(([questionIndex, answer]) => {
        console.log(`Question ${questionIndex}:`, {
          type: typeof answer,
          value: answer,
          isArray: Array.isArray(answer),
          parsed: typeof answer === 'string' ? (() => {
            try {
              return JSON.parse(answer);
            } catch {
              return 'Cannot parse';
            }
          })() : 'Not string'
        });
      });
    });
    
  } catch (error) {
    console.error('❌ Debug error:', error);
  } finally {
    await client.close();
  }
}

debugMultipleChoiceData();