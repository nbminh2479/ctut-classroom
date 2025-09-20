// Test Google Drive API access
const { google } = require('googleapis');

// Test with OAuth credentials
async function testGoogleDriveAccess() {
  console.log('Testing Google Drive API access...');
  
  try {
    // OAuth configuration
    const oauth2Client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      process.env.GOOGLE_REDIRECT_URI
    );

    // Test with service account (if available)
    let auth;
    if (process.env.GOOGLE_CLOUD_KEY) {
      const serviceAccount = JSON.parse(Buffer.from(process.env.GOOGLE_CLOUD_KEY, 'base64').toString());
      auth = new google.auth.GoogleAuth({
        credentials: serviceAccount,
        scopes: ['https://www.googleapis.com/auth/drive.file']
      });
    } else {
      console.log('No service account found, OAuth required');
      return;
    }

    const drive = google.drive({ version: 'v3', auth });
    
    // Test folder access
    const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID;
    if (folderId) {
      console.log(`Testing access to folder: ${folderId}`);
      
      const response = await drive.files.get({
        fileId: folderId,
        fields: 'id, name, permissions'
      });
      
      console.log('✅ Folder access successful:', response.data);
    }

    // Test file listing
    const listResponse = await drive.files.list({
      q: `'${folderId}' in parents`,
      fields: 'files(id, name)'
    });
    
    console.log('✅ Files in folder:', listResponse.data.files);
    
  } catch (error) {
    console.error('❌ Error accessing Google Drive:', error.message);
    
    if (error.code === 403) {
      console.log('🔧 Possible solutions:');
      console.log('1. Enable Google Drive API in Google Cloud Console');
      console.log('2. Check service account permissions');
      console.log('3. Verify folder access permissions');
    }
  }
}

testGoogleDriveAccess();