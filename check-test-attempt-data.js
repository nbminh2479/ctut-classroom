const { MongoClient, ObjectId } = require('mongodb')

async function checkTestAttemptData() {
  const client = new MongoClient(process.env.MONGODB_URI || 'mongodb://localhost:27017/CTUT-TEST')
  
  try {
    await client.connect()
    console.log('✅ Connected to MongoDB\n')
    
    const db = client.db('CTUT-TEST')
    
    // 1. Check testAttempt collection
    console.log('📊 Checking testAttempt collection...')
    const attempts = await db.collection('testAttempt').find({}).limit(3).toArray()
    
    console.log(`Found ${attempts.length} attempts\n`)
    
    if (attempts.length > 0) {
      const attempt = attempts[0]
      console.log('Sample attempt structure:')
      console.log('- _id:', attempt._id)
      console.log('- studentId:', attempt.studentId)
      console.log('- testId:', attempt.testId)
      console.log('- studentName:', attempt.studentName)
      console.log('- score:', attempt.score)
      console.log('- totalScore:', attempt.totalScore)
      console.log('- isSubmitted:', attempt.isSubmitted)
      console.log('- isGraded:', attempt.isGraded)
      console.log('- submitTime:', attempt.submitTime)
      console.log('- Has shuffledQuestions:', !!attempt.shuffledQuestions)
      console.log('- Has questions:', !!attempt.questions)
      console.log('- Has answers:', !!attempt.answers)
      
      if (attempt.shuffledQuestions) {
        console.log('- Number of shuffledQuestions:', attempt.shuffledQuestions.length)
        console.log('- First question type:', attempt.shuffledQuestions[0]?.type || attempt.shuffledQuestions[0]?.questionType)
      }
      
      if (attempt.answers) {
        console.log('- Number of answers:', Object.keys(attempt.answers).length)
      }
      
      console.log('\n')
    }
    
    // 2. Check users collection
    console.log('👥 Checking users collection...')
    const users = await db.collection('users').find({}).limit(3).toArray()
    console.log(`Found ${users.length} users`)
    
    if (users.length > 0) {
      console.log('Sample user:')
      console.log('- _id:', users[0]._id)
      console.log('- name:', users[0].name)
      console.log('- email:', users[0].email)
      console.log('\n')
    }
    
    // 3. Check test collection
    console.log('📝 Checking test collection...')
    const tests = await db.collection('test').find({}).limit(3).toArray()
    console.log(`Found ${tests.length} tests`)
    
    if (tests.length > 0) {
      console.log('Sample test:')
      console.log('- _id:', tests[0]._id)
      console.log('- testName:', tests[0].testName)
      console.log('- Number of questions:', tests[0].questions?.length || 0)
      console.log('\n')
    }
    
    // 4. Try to match attempt with user
    if (attempts.length > 0 && users.length > 0) {
      console.log('🔗 Checking data relationships...')
      const attempt = attempts[0]
      const matchingUser = await db.collection('users').findOne({ 
        _id: new ObjectId(attempt.studentId) 
      })
      
      if (matchingUser) {
        console.log('✅ Successfully matched attempt with user:')
        console.log('  Attempt studentId:', attempt.studentId)
        console.log('  User _id:', matchingUser._id)
        console.log('  User name:', matchingUser.name)
      } else {
        console.log('❌ Could not match attempt with user')
        console.log('  Attempt studentId:', attempt.studentId)
      }
    }
    
  } catch (error) {
    console.error('❌ Error:', error)
  } finally {
    await client.close()
    console.log('\n✅ Connection closed')
  }
}

checkTestAttemptData()
