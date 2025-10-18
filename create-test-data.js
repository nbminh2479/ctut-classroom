// Tạo test data với nhiều câu hỏi để test randomization
const { MongoClient, ObjectId } = require('mongodb')

const client = new MongoClient('mongodb+srv://nbminhhttt2211031:Nbm9724%40@nguyenbaminh.4cu5r5h.mongodb.net/CTUT-TEST?retryWrites=true&w=majority&appName=NguyenBaMinh')

async function createTestWithManyQuestions() {
  try {
    await client.connect()
    const db = client.db('CTUT-TEST')
    
    console.log('🔍 Creating test with multiple questions...')
    
    // Tạo nhiều câu hỏi theo format của working test
    const questions = []
    for (let i = 1; i <= 10; i++) {
      questions.push({
        id: new ObjectId().toString(),
        question: `Câu hỏi số ${i}: Đây là câu hỏi test randomization?`,
        answer: [`Đáp án A${i}`, `Đáp án B${i}`, `Đáp án C${i}`, `Đáp án D${i}`],
        correctAnswer: `Đáp án A${i}`,
        level: 'understand',
        subject: 'test',
        difficulty: 'medium',
        _id: new ObjectId()
      })
    }
    
    // Tạo test config theo format của working test
    const testConfig = {
      _id: new ObjectId(),
      title: 'Randomization Test',
      description: 'Test để kiểm tra randomization với nhiều câu hỏi',
      password: '1',
      duration: 15,
      maxAttempts: -1,
      allowReview: true,
      startDate: null,
      endDate: null,
      totalQuestions: 10,
      questionDistribution: null,
      randomizeQuestions: true,
      showResults: true,
      passingScore: 0,
      isPublic: false,
      createdBy: '687fdce125576e5838e836b6',
      sourceQuestionSetId: null,
      questions: questions, // Embedded questions như working test
      createdAt: new Date(),
      updatedAt: new Date()
    }
    
    const testResult = await db.collection('test').insertOne(testConfig)
    console.log(`✅ Created test with ID: ${testResult.insertedId}`)
    
    console.log('\n📝 New TEST_CONFIG for randomization testing:')
    console.log(`const TEST_CONFIG = {`)
    console.log(`  testId: '${testResult.insertedId}',`)
    console.log(`  studentId: '687fdce125576e5838e836b6',`)
    console.log(`  studentName: 'minh',`)
    console.log(`  testPassword: '1'`)
    console.log(`}`)
    
  } catch (error) {
    console.error('❌ Error:', error.message)
  } finally {
    await client.close()
  }
}

createTestWithManyQuestions()