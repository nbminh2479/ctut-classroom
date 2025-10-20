// MongoDB Performance Optimization Script
// Tối ưu indexes và queries cho CTUT-TEST database

const { MongoClient } = require('mongodb');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017';
const client = new MongoClient(MONGODB_URI);

async function optimizeDatabase() {
  try {
    await client.connect();
    const db = client.db('CTUT-TEST');
    
    console.log('🚀 Starting database optimization...');
    
    // ============ TEST COLLECTION ============
    console.log('📊 Optimizing test collection...');
    
    // Index for test lookup by testId
    await db.collection('test').createIndex(
      { _id: 1 },
      { background: true, name: 'test_id_index' }
    );
    
    // Index for teacher's tests
    await db.collection('test').createIndex(
      { teacherId: 1, createdAt: -1 },
      { background: true, name: 'teacher_tests_index' }
    );
    
    // Index for active tests
    await db.collection('test').createIndex(
      { isActive: 1, startDate: 1, endDate: 1 },
      { background: true, name: 'active_tests_index' }
    );
    
    // ============ TEST_RESTORE COLLECTION ============
    console.log('📊 Optimizing test_restore collection...');
    
    // Index for session lookup (most important for performance)
    await db.collection('test_restore').createIndex(
      { studentId: 1, testId: 1, status: 1 },
      { background: true, name: 'session_lookup_index' }
    );
    
    // Index for session cleanup
    await db.collection('test_restore').createIndex(
      { sessionId: 1 },
      { background: true, name: 'session_id_index' }
    );
    
    // Index for TTL (automatic cleanup)
    await db.collection('test_restore').createIndex(
      { expiresAt: 1 },
      { background: true, expireAfterSeconds: 0, name: 'session_ttl_index' }
    );
    
    // Index for submitted sessions cleanup
    await db.collection('test_restore').createIndex(
      { isSubmitted: 1, studentId: 1, testId: 1 },
      { background: true, name: 'submitted_cleanup_index' }
    );
    
    // ============ TESTATTEMPT COLLECTION ============
    console.log('📊 Optimizing testAttempt collection...');
    
    // Index for test results lookup
    await db.collection('testAttempt').createIndex(
      { testId: 1, studentId: 1, isSubmitted: 1 },
      { background: true, name: 'test_results_index' }
    );
    
    // Index for submission time queries
    await db.collection('testAttempt').createIndex(
      { submittedAt: -1, testId: 1 },
      { background: true, name: 'submission_time_index' }
    );
    
    // Index for student's test history
    await db.collection('testAttempt').createIndex(
      { studentId: 1, submittedAt: -1 },
      { background: true, name: 'student_history_index' }
    );
    
    // ============ USERS COLLECTION ============
    console.log('📊 Optimizing users collection...');
    
    // Index for user login
    await db.collection('users').createIndex(
      { email: 1 },
      { background: true, unique: true, name: 'user_email_index' }
    );
    
    // Index for role-based queries
    await db.collection('users').createIndex(
      { role: 1, isActive: 1 },
      { background: true, name: 'user_role_index' }
    );
    
    // ============ GRIDFS FILES ============
    console.log('📊 Optimizing GridFS collections...');
    
    // GridFS files index (usually automatic but ensure it exists)
    await db.collection('student_files.files').createIndex(
      { filename: 1, uploadDate: -1 },
      { background: true, name: 'gridfs_files_index' }
    );
    
    // GridFS chunks index (usually automatic)
    await db.collection('student_files.chunks').createIndex(
      { files_id: 1, n: 1 },
      { background: true, name: 'gridfs_chunks_index' }
    );
    
    // ============ QUERY OPTIMIZATION ============
    console.log('🔧 Testing query performance...');
    
    // Test session lookup query (most critical)
    const sessionLookupStart = Date.now();
    await db.collection('test_restore').find({
      studentId: { $exists: true },
      testId: { $exists: true },
      status: { $in: ['ACTIVE', 'PAUSED'] }
    }).limit(1).toArray();
    const sessionLookupTime = Date.now() - sessionLookupStart;
    
    // Test submission lookup query
    const submissionLookupStart = Date.now();
    await db.collection('testAttempt').find({
      studentId: { $exists: true },
      testId: { $exists: true },
      isSubmitted: true
    }).limit(1).toArray();
    const submissionLookupTime = Date.now() - submissionLookupStart;
    
    console.log('📈 Query performance results:');
    console.log(`   Session lookup: ${sessionLookupTime}ms`);
    console.log(`   Submission lookup: ${submissionLookupTime}ms`);
    
    // ============ COLLECTION STATS ============
    console.log('📊 Collection statistics:');
    
    const collections = ['test', 'test_restore', 'testAttempt', 'users'];
    for (const collName of collections) {
      try {
        const stats = await db.collection(collName).stats();
        console.log(`   ${collName}: ${stats.count} documents, ${Math.round(stats.size / 1024 / 1024 * 100) / 100} MB`);
      } catch (error) {
        console.log(`   ${collName}: Collection not found or empty`);
      }
    }
    
    // ============ CLEANUP SUGGESTIONS ============
    console.log('🧹 Cleanup suggestions:');
    
    // Find old submitted sessions that should be cleaned up
    const oldSessions = await db.collection('test_restore').countDocuments({
      isSubmitted: true,
      submittedAt: { $lt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } // 7 days old
    });
    
    if (oldSessions > 0) {
      console.log(`   - ${oldSessions} old submitted sessions can be cleaned up`);
    }
    
    // Find orphaned GridFS files
    const gridfsFiles = await db.collection('student_files.files').countDocuments();
    console.log(`   - ${gridfsFiles} GridFS files in storage`);
    
    console.log('✅ Database optimization complete!');
    console.log('🎯 Expected performance improvements:');
    console.log('   - Faster test start (session lookup)');
    console.log('   - Faster submission processing');
    console.log('   - Automatic cleanup of expired sessions');
    console.log('   - Better query performance overall');
    
  } catch (error) {
    console.error('❌ Database optimization failed:', error);
  } finally {
    await client.close();
  }
}

// Run optimization
if (require.main === module) {
  optimizeDatabase().catch(console.error);
}

module.exports = { optimizeDatabase };