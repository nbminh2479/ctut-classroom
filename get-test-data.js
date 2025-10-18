// Quick script để lấy testId và studentId thực tế từ database
const { MongoClient } = require('mongodb')

const client = new MongoClient('mongodb+srv://nbminhhttt2211031:Nbm9724%40@nguyenbaminh.4cu5r5h.mongodb.net/CTUT-TEST?retryWrites=true&w=majority&appName=NguyenBaMinh')

async function getTestData() {
  try {
    await client.connect()
    const db = client.db('CTUT-TEST')
    
    console.log('🔍 Fetching collections...')
    const collections = await db.listCollections().toArray()
    console.log('Available collections:', collections.map(c => c.name))
    
    console.log('\n🔍 Fetching test data...')
    
    // Thử nhiều collection names
    const testCollections = ['tests', 'test', 'testConfigs', 'Test']
    const userCollections = ['users', 'user', 'students', 'User']
    
    let test = null
    let user = null
    
    // Tìm test
    for (const collName of testCollections) {
      try {
        test = await db.collection(collName).findOne({})
        if (test) {
          console.log(`✅ Found test in collection: ${collName}`)
          break
        }
      } catch (e) {}
    }
    
    // Tìm user
    for (const collName of userCollections) {
      try {
        user = await db.collection(collName).findOne({})
        if (user) {
          console.log(`✅ Found user in collection: ${collName}`)
          break
        }
      } catch (e) {}
    }
    
    if (test && user) {
      console.log('\n📋 TEST CONFIG:')
      console.log(`testId: '${test._id}'`)
      console.log(`studentId: '${user._id}'`)
      console.log(`testName: '${test.testName || 'Unknown'}'`)
      console.log(`userName: '${user.username || user.name || 'Unknown'}'`)
      
      console.log('\n📝 Copy this to test-optimizations.js:')
      console.log(`const TEST_CONFIG = {`)
      console.log(`  testId: '${test._id}',`)
      console.log(`  studentId: '${user._id}',`)
      console.log(`  studentName: '${user.username || user.name || 'Test Student'}',`)
      console.log(`  testPassword: '${test.password || ''}'`)
      console.log(`}`)
      
    } else {
      console.log('❌ No test or user found in database')
      console.log('Make sure you have data in tests and users collections')
    }
    
  } catch (error) {
    console.error('❌ Error:', error.message)
  } finally {
    await client.close()
  }
}

getTestData()