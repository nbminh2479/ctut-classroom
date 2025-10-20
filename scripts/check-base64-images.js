// Script to check base64 images in database
const { MongoClient } = require('mongodb');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017';
const client = new MongoClient(MONGODB_URI);

async function checkBase64Images() {
  try {
    await client.connect();
    const db = client.db('CTUT-TEST');
    
    console.log('🔍 Checking for base64 images in database...');
    
    // Check test collection for base64
    console.log('\n📊 Checking test collection...');
    const testWithBase64 = await db.collection('test').aggregate([
      {
        $match: {
          $or: [
            { "questions.question": { $regex: "data:image/" } },
            { "questions.answer1": { $regex: "data:image/" } },
            { "questions.answer2": { $regex: "data:image/" } },
            { "questions.answer3": { $regex: "data:image/" } },
            { "questions.answer4": { $regex: "data:image/" } },
            { "questions.image": { $regex: "data:image/" } }
          ]
        }
      },
      {
        $project: {
          _id: 1,
          title: 1,
          questionsWithBase64: {
            $filter: {
              input: "$questions",
              cond: {
                $or: [
                  { $regexMatch: { input: "$$this.question", regex: "data:image/" } },
                  { $regexMatch: { input: "$$this.answer1", regex: "data:image/" } },
                  { $regexMatch: { input: "$$this.answer2", regex: "data:image/" } },
                  { $regexMatch: { input: "$$this.answer3", regex: "data:image/" } },
                  { $regexMatch: { input: "$$this.answer4", regex: "data:image/" } },
                  { $regexMatch: { input: "$$this.image", regex: "data:image/" } }
                ]
              }
            }
          }
        }
      }
    ]).limit(5).toArray();
    
    if (testWithBase64.length > 0) {
      console.log(`❌ Found ${testWithBase64.length} tests with base64 images:`);
      testWithBase64.forEach(test => {
        console.log(`   Test: ${test.title} (${test._id})`);
        console.log(`   Questions with base64: ${test.questionsWithBase64.length}`);
        
        // Show first base64 size
        const firstQ = test.questionsWithBase64[0];
        if (firstQ) {
          const fields = ['question', 'answer1', 'answer2', 'answer3', 'answer4', 'image'];
          fields.forEach(field => {
            if (firstQ[field] && firstQ[field].includes('data:image/')) {
              const base64Length = firstQ[field].length;
              console.log(`     ${field}: ${base64Length} characters`);
            }
          });
        }
      });
    } else {
      console.log('✅ No base64 images found in test collection');
    }
    
    // Check test_restore collection
    console.log('\n📊 Checking test_restore collection...');
    const sessionWithBase64 = await db.collection('test_restore').find({
      $or: [
        { "shuffledQuestions.question": { $regex: "data:image/" } },
        { "shuffledQuestions.answers": { $regex: "data:image/" } },
        { "selectedAnswers": { $regex: "data:image/" } }
      ]
    }).limit(3).toArray();
    
    if (sessionWithBase64.length > 0) {
      console.log(`❌ Found ${sessionWithBase64.length} sessions with base64:`);
      sessionWithBase64.forEach(session => {
        console.log(`   Session: ${session.sessionId}`);
        console.log(`   Student: ${session.studentId}`);
        
        // Check shuffled questions
        if (session.shuffledQuestions) {
          const questionsWithBase64 = session.shuffledQuestions.filter(q => 
            (q.question && q.question.includes('data:image/')) ||
            (q.answers && JSON.stringify(q.answers).includes('data:image/'))
          );
          if (questionsWithBase64.length > 0) {
            console.log(`     Questions with base64: ${questionsWithBase64.length}`);
            const firstBase64 = questionsWithBase64[0];
            if (firstBase64.question && firstBase64.question.includes('data:image/')) {
              console.log(`       Question length: ${firstBase64.question.length} chars`);
            }
          }
        }
        
        // Check selected answers
        if (session.selectedAnswers) {
          const answersStr = JSON.stringify(session.selectedAnswers);
          if (answersStr.includes('data:image/')) {
            console.log(`     Selected answers with base64: ${answersStr.length} chars`);
          }
        }
      });
    } else {
      console.log('✅ No base64 images found in test_restore collection');
    }
    
    // Check testAttempt collection
    console.log('\n📊 Checking testAttempt collection...');
    const attemptWithBase64 = await db.collection('testAttempt').find({
      "finalAnswers": { $regex: "data:image/" }
    }).limit(3).toArray();
    
    if (attemptWithBase64.length > 0) {
      console.log(`❌ Found ${attemptWithBase64.length} attempts with base64:`);
      attemptWithBase64.forEach(attempt => {
        const answersStr = JSON.stringify(attempt.finalAnswers);
        console.log(`   Attempt: ${attempt._id}`);
        console.log(`   Final answers length: ${answersStr.length} chars`);
      });
    } else {
      console.log('✅ No base64 images found in testAttempt collection');
    }
    
    // Summary
    console.log('\n📈 Summary:');
    console.log(`   Tests with base64: ${testWithBase64.length}`);
    console.log(`   Sessions with base64: ${sessionWithBase64.length}`);
    console.log(`   Attempts with base64: ${attemptWithBase64.length}`);
    
    if (testWithBase64.length > 0 || sessionWithBase64.length > 0 || attemptWithBase64.length > 0) {
      console.log('\n🔧 Recommendations:');
      console.log('   1. Run image migration for existing tests');
      console.log('   2. Clean up old sessions with base64');
      console.log('   3. Update upload APIs to use GridFS from start');
    } else {
      console.log('\n✅ All good! No base64 images found in database');
    }
    
  } catch (error) {
    console.error('❌ Error checking base64 images:', error);
  } finally {
    await client.close();
  }
}

if (require.main === module) {
  checkBase64Images().catch(console.error);
}

module.exports = { checkBase64Images };