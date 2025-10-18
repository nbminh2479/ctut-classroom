// Check question structure từ working test
const { MongoClient, ObjectId } = require('mongodb')

const client = new MongoClient('mongodb+srv://nbminhhttt2211031:Nbm9724%40@nguyenbaminh.4cu5r5h.mongodb.net/CTUT-TEST?retryWrites=true&w=majority&appName=NguyenBaMinh')

async function checkQuestionStructure() {
  try {
    await client.connect()
    const db = client.db('CTUT-TEST')
    
    // Get working test
    const workingTest = await db.collection('test').findOne({ 
      _id: new ObjectId('68958e58ab34e249f9e41704') 
    })
    
    console.log('📋 Working test questions structure:')
    if (workingTest?.questions?.length > 0) {
      const firstQuestion = workingTest.questions[0]
      console.log('First question fields:', Object.keys(firstQuestion))
      console.log('Full question structure:')
      console.log(JSON.stringify(firstQuestion, null, 2))
    }
    
    // Get new test questions
    console.log('\n📋 New test questions structure:')
    const newTest = await db.collection('test').findOne({ 
      _id: new ObjectId('68f3998a8f127ecfb594e500') 
    })
    
    if (newTest?.questions?.length > 0) {
      const firstQuestion = newTest.questions[0]
      console.log('First question fields:', Object.keys(firstQuestion))
      console.log('Full question structure:')
      console.log(JSON.stringify(firstQuestion, null, 2))
    }
    
  } catch (error) {
    console.error('❌ Error:', error.message)
  } finally {
    await client.close()
  }
}

checkQuestionStructure()