import { MongoClient } from 'mongodb';

async function debugTestData() {
  const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017';
  const client = new MongoClient(uri);
  
  try {
    await client.connect();
    console.log('Connected to MongoDB');
    
    const db = client.db('classroom');
    
    // Lấy tất cả tests
    const tests = await db.collection('test').find({}).limit(5).toArray();
    
    console.log('\n📋 Test Configurations:');
    tests.forEach((test: any, index: number) => {
      console.log(`\n--- Test ${index + 1} ---`);
      console.log(`ID: ${test._id}`);
      console.log(`Title: ${test.title}`);
      console.log(`Total Questions Set: ${test.totalQuestions}`);
      console.log(`Questions Array Length: ${test.questions?.length || 0}`);
      console.log(`Duration: ${test.duration} minutes`);
      
      if (test.questions && test.questions.length > 0) {
        console.log(`First Question Preview: "${test.questions[0]?.question?.substring(0, 50)}..."`);
        console.log(`Question Types: ${test.questions.map((q: any) => q.type).join(', ')}`);
      }
    });
    
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await client.close();
  }
}

export default debugTestData;