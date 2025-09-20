// Test folder ID validity
require('dotenv').config({ path: '.env.local' });
const { google } = require('googleapis');

async function testFolderId() {
  try {
    console.log('Testing folder ID:', process.env.GOOGLE_DRIVE_FOLDER_ID);
    
    // Test with service account first
    if (process.env.GOOGLE_CLOUD_KEY) {
      const serviceAccount = JSON.parse(Buffer.from(process.env.GOOGLE_CLOUD_KEY, 'base64').toString());
      const auth = new google.auth.GoogleAuth({
        credentials: serviceAccount,
        scopes: ['https://www.googleapis.com/auth/drive.readonly']
      });

      const drive = google.drive({ version: 'v3', auth });
      
      try {
        const response = await drive.files.get({
          fileId: process.env.GOOGLE_DRIVE_FOLDER_ID,
          fields: 'id, name, mimeType, parents, permissions'
        });
        
        console.log('✅ Folder found:', response.data);
        console.log('Folder name:', response.data.name);
        console.log('Folder type:', response.data.mimeType);
        
      } catch (error) {
        console.log('❌ Service account cannot access folder:', error.message);
        console.log('Error code:', error.code);
        
        if (error.code === 404) {
          console.log('💡 This means either:');
          console.log('   1. Folder ID is wrong');
          console.log('   2. Service account has no access to the folder');
          console.log('   3. Folder does not exist');
        }
      }
    }
    
    // Generate test URL
    const folderUrl = `https://drive.google.com/drive/folders/${process.env.GOOGLE_DRIVE_FOLDER_ID}`;
    console.log('\n📁 Check folder manually:');
    console.log('URL:', folderUrl);
    console.log('\n🔧 Instructions:');
    console.log('1. Open the URL above');
    console.log('2. Make sure you can access the folder');
    console.log('3. Check if folder belongs to same account as OAuth credentials');
    
  } catch (error) {
    console.error('Error testing folder:', error.message);
  }
}

testFolderId();