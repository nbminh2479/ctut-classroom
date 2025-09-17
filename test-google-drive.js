require('dotenv').config({ path: '.env.local' })
const { google } = require('googleapis')

async function createServiceAccountFolder() {
  try {
    console.log('Creating new folder owned by service account...')
    
    // Decode credentials
    const encodedKey = process.env.GOOGLE_CLOUD_KEY
    const decodedKey = Buffer.from(encodedKey, 'base64').toString('utf-8')
    const credentials = JSON.parse(decodedKey)
    
    // Initialize Google Auth
    const auth = new google.auth.GoogleAuth({
      credentials,
      scopes: [
        'https://www.googleapis.com/auth/drive',
        'https://www.googleapis.com/auth/drive.file'
      ]
    })
    
    const drive = google.drive({ version: 'v3', auth })
    
    console.log('Creating folder...')
    
    // Create new folder owned by service account
    const folderMetadata = {
      name: 'CTUT Classroom Videos',
      mimeType: 'application/vnd.google-apps.folder'
    }
    
    const folder = await drive.files.create({
      requestBody: folderMetadata,
      fields: 'id, name, webViewLink'
    })
    
    console.log('Folder created successfully!')
    console.log('Folder ID:', folder.data.id)
    console.log('Folder URL:', folder.data.webViewLink)
    
    // Share folder with your email for access
    await drive.permissions.create({
      fileId: folder.data.id,
      requestBody: {
        role: 'writer',
        type: 'user',
        emailAddress: 'nbminhhttt2211031@student.ctuet.edu.vn' // Your email
      }
    })
    
    console.log('Folder shared with your email.')
    
    // Test upload to this new folder
    console.log('Testing upload to new folder...')
    
    const testContent = 'Test video content for CTUT Classroom'
    const testBuffer = Buffer.from(testContent, 'utf-8')
    
    const fileMetadata = {
      name: '[Test] sample-video.txt',
      parents: [folder.data.id]
    }
    
    const media = {
      mimeType: 'text/plain',
      body: require('stream').Readable.from([testBuffer])
    }
    
    const uploadResponse = await drive.files.create({
      requestBody: fileMetadata,
      media,
      fields: 'id, name, webViewLink'
    })
    
    console.log('Upload successful!')
    console.log('File:', uploadResponse.data)
    
    console.log('\n=== UPDATE YOUR .env.local ===')
    console.log(`GOOGLE_DRIVE_FOLDER_ID=${folder.data.id}`)
    
  } catch (error) {
    console.error('Error:', error.message)
    if (error.response) {
      console.error('Status:', error.response.status)
      console.error('Response:', error.response.data)
    }
  }
}

createServiceAccountFolder()