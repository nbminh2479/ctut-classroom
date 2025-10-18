// Debug enrichment function
const { MongoClient, ObjectId } = require('mongodb')

const client = new MongoClient('mongodb+srv://nbminhhttt2211031:Nbm9724%40@nguyenbaminh.4cu5r5h.mongodb.net/CTUT-TEST?retryWrites=true&w=majority&appName=NguyenBaMinh')

async function debugEnrichment() {
  try {
    await client.connect()
    const db = client.db('CTUT-TEST')
    
    const testId = '68f3998a8f127ecfb594e500'
    
    // 1. Check test_restore data
    console.log('🔍 1. Checking test_restore data...')
    const restoreData = await db.collection('test_restore').findOne({
      testId: testId
    })
    
    if (restoreData?.shuffledQuestions?.length > 0) {
      const firstQ = restoreData.shuffledQuestions[0]
      console.log('First shuffled question structure:', {
        _id: firstQ._id,
        question: firstQ.question?.substring(0, 50),
        correctAnswer: firstQ.correctAnswer,
        allFields: Object.keys(firstQ)
      })
    }
    
    // 2. Check original test data  
    console.log('\n🔍 2. Checking original test data...')
    const originalTest = await db.collection('test').findOne({
      _id: new ObjectId(testId)
    })
    
    if (originalTest?.questions?.length > 0) {
      const firstOrigQ = originalTest.questions[0]
      console.log('First original question structure:', {
        _id: firstOrigQ._id,
        id: firstOrigQ.id,
        question: firstOrigQ.question?.substring(0, 50),
        correctAnswer: firstOrigQ.correctAnswer,
        answer: firstOrigQ.answer,
        allFields: Object.keys(firstOrigQ)
      })
    }
    
    // 3. Test matching logic
    if (restoreData?.shuffledQuestions && originalTest?.questions) {
      console.log('\n🔍 3. Testing ID matching...')
      const shuffledQ = restoreData.shuffledQuestions[0]
      const matchedOriginal = originalTest.questions.find(origQ => 
        origQ._id?.toString() === shuffledQ._id?.toString() ||
        origQ.id === shuffledQ._id
      )
      
      console.log('Match result:', {
        shuffledId: shuffledQ._id,
        matchedOriginalId: matchedOriginal?._id || matchedOriginal?.id,
        matched: !!matchedOriginal,
        matchedCorrectAnswer: matchedOriginal?.correctAnswer,
        matchedAnswer: matchedOriginal?.answer
      })
    }
    
  } catch (error) {
    console.error('❌ Error:', error.message)
  } finally {
    await client.close()
  }
}

debugEnrichment()