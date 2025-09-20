// Test folder access with OAuth
const { google } = require('googleapis');

async function testFolderAccess() {
  try {
    const oauth2Client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      process.env.GOOGLE_REDIRECT_URI
    );

    console.log('Testing folder access...');
    console.log('Folder ID:', process.env.GOOGLE_DRIVE_FOLDER_ID);
    
    // Note: This test requires OAuth tokens, which we'll get after user authorization
    console.log('OAuth setup ready. Need user authorization to test upload.');
    console.log('Visit: http://localhost:3000/api/auth/google to authorize');
    
  } catch (error) {
    console.error('Error:', error.message);
  }
}

testFolderAccess();