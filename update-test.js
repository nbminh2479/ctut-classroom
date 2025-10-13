require('dotenv').config({ path: '.env.local' });
const { MongoClient, ObjectId } = require('mongodb');

(async () => {
  try {
    const client = new MongoClient(process.env.MONGODB_URI);
    await client.connect();
    const db = client.db('CTUT-TEST');
    
    // Update the test to allow unlimited attempts
    const result = await db.collection('test').updateOne(
      { _id: new ObjectId('68ecc7919b0ca59635b746eb') },
      { $set: { maxAttempts: -1 } }
    );
    
    console.log('✅ Updated test maxAttempts to unlimited (-1):', result.modifiedCount);
    
    await client.close();
  } catch (error) {
    console.error('❌ Error:', error.message);
  }
})();