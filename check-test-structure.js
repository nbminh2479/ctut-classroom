// Check test structure
const { MongoClient, ObjectId } = require('mongodb')

const client = new MongoClient('mongodb+srv://nbminhhttt2211031:Nbm9724%40@nguyenbaminh.4cu5r5h.mongodb.net/CTUT-TEST?retryWrites=true&w=majority&appName=NguyenBaMinh')

async function checkTestStructure() {
  try {
    await client.connect()
    const db = client.db('CTUT-TEST')
    
    // Get working test structure
    const workingTest = await db.collection('test').findOne({ _id: new ObjectId('68958e58ab34e249f9e41704') })
    console.log('📋 Working test structure:')
    console.log(JSON.stringify(workingTest, null, 2))
    
    // Get new test structure
    console.log('\n📋 New test structure:')
    const newTest = await db.collection('test').findOne({ _id: new ObjectId('68f3992ed57839c672b17759') })
    console.log(JSON.stringify(newTest, null, 2))
    
  } catch (error) {
    console.error('❌ Error:', error.message)
  } finally {
    await client.close()
  }
}

checkTestStructure()