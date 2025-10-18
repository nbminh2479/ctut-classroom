const { MongoClient, ObjectId } = require('mongodb');

async function check() {
  const client = new MongoClient('mongodb+srv://nbminhhttt2211031:Nbm9724%40@nguyenbaminh.4cu5r5h.mongodb.net/CTUT-TEST?retryWrites=true&w=majority&appName=NguyenBaMinh');
  await client.connect();
  const db = client.db('CTUT-TEST');
  
  // Find test by ID from the log
  const test = await db.collection('test').findOne({_id: new ObjectId('68f38566131cbf45b3f48267')});
  
  if (test && test.questions) {
    console.log('Questions in test:');
    test.questions.forEach((q, i) => {
      console.log(`Question ${i+1}:`);
      console.log('  question:', q.question);
      console.log('  type:', q.type);
      console.log('  correctAnswer:', q.correctAnswer);
      console.log('  answers:', q.answers);
      console.log('---');
    });
  }
  
  // Check recent test attempt
  const attempt = await db.collection('testAttempt').findOne({testId: '68f38566131cbf45b3f48267'}, {sort: {_id: -1}});
  if (attempt) {
    console.log('\nRecent test attempt:');
    console.log('  score:', attempt.score);
    console.log('  answers:');
    attempt.answers.forEach((a, i) => {
      console.log(`    Answer ${i+1}:`);
      console.log('      questionId:', a.questionId);
      console.log('      selectedAnswer:', a.selectedAnswer);
      console.log('      isCorrect:', a.isCorrect);
      console.log('      questionType:', a.questionType);
    });
  }
  
  await client.close();
}

check().catch(console.error);