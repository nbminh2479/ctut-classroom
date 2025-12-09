const { MongoClient } = require('mongodb')

const uri = process.env.MONGODB_URI || 'your-mongodb-uri-here'

async function updateScoresPublished() {
  const client = new MongoClient(uri)
  
  try {
    await client.connect()
    console.log('✅ Connected to MongoDB')
    
    const db = client.db('CTUT-TEST')
    const collection = db.collection('testAttempt')
    
    // Count documents without scoresPublished field
    const countWithout = await collection.countDocuments({
      scoresPublished: { $exists: false }
    })
    
    console.log(`📊 Found ${countWithout} documents without scoresPublished field`)
    
    if (countWithout === 0) {
      console.log('✅ All documents already have scoresPublished field')
      return
    }
    
    // Update logic:
    // - If hasEssayQuestions = true AND score !== null => scoresPublished = true (đã chấm xong)
    // - If hasEssayQuestions = true AND score === null => scoresPublished = false (chưa chấm)
    // - If hasEssayQuestions = false => scoresPublished = true (tự động chấm)
    
    // Update documents with essay questions that have been graded
    const result1 = await collection.updateMany(
      {
        scoresPublished: { $exists: false },
        hasEssayQuestions: true,
        score: { $ne: null }
      },
      {
        $set: { scoresPublished: true }
      }
    )
    console.log(`✅ Updated ${result1.modifiedCount} documents with essay questions (graded) => scoresPublished = true`)
    
    // Update documents with essay questions that haven't been graded yet
    const result2 = await collection.updateMany(
      {
        scoresPublished: { $exists: false },
        hasEssayQuestions: true,
        score: null
      },
      {
        $set: { scoresPublished: false }
      }
    )
    console.log(`✅ Updated ${result2.modifiedCount} documents with essay questions (not graded) => scoresPublished = false`)
    
    // Update documents without essay questions (auto-graded)
    const result3 = await collection.updateMany(
      {
        scoresPublished: { $exists: false },
        $or: [
          { hasEssayQuestions: false },
          { hasEssayQuestions: { $exists: false } }
        ]
      },
      {
        $set: { scoresPublished: true }
      }
    )
    console.log(`✅ Updated ${result3.modifiedCount} documents without essay questions => scoresPublished = true`)
    
    // Verify the update
    const finalCount = await collection.countDocuments({
      scoresPublished: { $exists: false }
    })
    
    console.log(`\n📊 Final check: ${finalCount} documents still without scoresPublished field`)
    
    if (finalCount === 0) {
      console.log('🎉 All documents have been successfully updated!')
    }
    
    // Show some statistics
    const stats = await collection.aggregate([
      {
        $group: {
          _id: '$scoresPublished',
          count: { $sum: 1 }
        }
      }
    ]).toArray()
    
    console.log('\n📈 Statistics:')
    stats.forEach(stat => {
      console.log(`  scoresPublished = ${stat._id}: ${stat.count} documents`)
    })
    
  } catch (error) {
    console.error('❌ Error updating documents:', error)
  } finally {
    await client.close()
    console.log('\n✅ Database connection closed')
  }
}

// Run the update
updateScoresPublished()
