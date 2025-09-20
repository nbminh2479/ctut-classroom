import { google } from 'googleapis'

// OAuth configuration
const OAUTH_CONFIG = {
  clientId: process.env.GOOGLE_CLIENT_ID,
  clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  redirectUri: 'http://localhost:3000/api/auth/google/callback', // Hardcode for debugging
  scopes: [
    'https://www.googleapis.com/auth/drive.file',
    'https://www.googleapis.com/auth/userinfo.profile'
  ]
}

// Initialize OAuth client
export const getOAuthClient = () => {
  return new google.auth.OAuth2(
    OAUTH_CONFIG.clientId,
    OAUTH_CONFIG.clientSecret,
    OAUTH_CONFIG.redirectUri
  )
}

// Generate OAuth URL for user authorization
export const getAuthUrl = () => {
  const oauth2Client = getOAuthClient()
  
  return oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: OAUTH_CONFIG.scopes,
    prompt: 'consent'
  })
}

// Exchange authorization code for tokens
export const getTokensFromCode = async (code: string) => {
  const oauth2Client = getOAuthClient()
  
  try {
    console.log('OAuth config:', {
      clientId: OAUTH_CONFIG.clientId ? 'present' : 'missing',
      clientSecret: OAUTH_CONFIG.clientSecret ? 'present' : 'missing',
      redirectUri: OAUTH_CONFIG.redirectUri
    });
    console.log('Attempting to exchange code:', code.substring(0, 20) + '...');
    
    const { tokens } = await oauth2Client.getToken(code)
    console.log('Token exchange successful');
    return tokens
  } catch (error: any) {
    console.error('Token exchange error:', error);
    console.error('Error details:', error.message);
    throw new Error(`Failed to exchange authorization code for tokens: ${error.message}`)
  }
}

// Upload video using user's OAuth tokens
export const uploadVideoWithOAuth = async (
  tokens: any,
  file: Buffer,
  fileName: string,
  mimeType: string,
  folderId?: string
) => {
  const oauth2Client = getOAuthClient()
  oauth2Client.setCredentials(tokens)
  
  const drive = google.drive({ version: 'v3', auth: oauth2Client })
  
  try {
    const fileMetadata = {
      name: fileName,
      ...(folderId && { parents: [folderId] })
    }
    
    // Use resumable upload for large files
    const fileSize = file.length
    console.log(`Uploading file: ${fileName}, size: ${fileSize} bytes`)
    
    if (fileSize > 5 * 1024 * 1024) { // > 5MB use resumable upload
      return await resumableUpload(drive, fileMetadata, file, mimeType)
    } else {
      return await simpleUpload(drive, fileMetadata, file, mimeType)
    }
    
  } catch (error) {
    console.error('Error uploading video with OAuth:', error)
    throw error
  }
}

// Simple upload for small files
async function simpleUpload(drive: any, fileMetadata: any, file: Buffer, mimeType: string) {
  const stream = require('stream').Readable.from([file])
  
  const media = {
    mimeType,
    body: stream
  }
  
  const response = await drive.files.create({
    requestBody: fileMetadata,
    media,
    fields: 'id, name, size, webViewLink, webContentLink'
  })
  
  // Make file publicly viewable
  await drive.permissions.create({
    fileId: response.data.id!,
    requestBody: {
      role: 'reader',
      type: 'anyone'
    }
  })
  
  return {
    fileId: response.data.id!,
    fileName: response.data.name!,
    size: response.data.size!,
    webViewLink: response.data.webViewLink!,
    webContentLink: response.data.webContentLink!
  }
}

// Resumable upload for large files
async function resumableUpload(drive: any, fileMetadata: any, file: Buffer, mimeType: string) {
  const { google } = require('googleapis')
  
  try {
    // Initialize resumable upload
    const response = await drive.files.create({
      requestBody: fileMetadata,
      media: {
        mimeType,
        body: require('stream').Readable.from([file])
      },
      fields: 'id, name, size, webViewLink, webContentLink',
      uploadType: 'resumable'
    })
    
    // Make file publicly viewable
    await drive.permissions.create({
      fileId: response.data.id!,
      requestBody: {
        role: 'reader',
        type: 'anyone'
      }
    })
    
    return {
      fileId: response.data.id!,
      fileName: response.data.name!,
      size: response.data.size!,
      webViewLink: response.data.webViewLink!,
      webContentLink: response.data.webContentLink!
    }
    
  } catch (error) {
    console.error('Resumable upload error:', error)
    throw error
  }
}

// Create or get user's own folder for lesson videos
export const createUserVideoFolder = async (tokens: any, lessonTitle: string, classroomName: string) => {
  const oauth2Client = getOAuthClient()
  oauth2Client.setCredentials(tokens)
  
  const drive = google.drive({ version: 'v3', auth: oauth2Client })
  
  try {
    // Create a folder structure: CTUT Videos > Classroom Name > Lesson
    const rootFolderName = 'CTUT Videos'
    const classroomFolderName = classroomName
    const lessonFolderName = lessonTitle
    
    // Check if root folder exists
    let rootFolderId = null
    const rootSearch = await drive.files.list({
      q: `name='${rootFolderName}' and mimeType='application/vnd.google-apps.folder' and trashed=false`,
      fields: 'files(id, name)'
    })
    
    if (rootSearch.data.files && rootSearch.data.files.length > 0) {
      rootFolderId = rootSearch.data.files[0].id
    } else {
      // Create root folder
      const rootFolder = await drive.files.create({
        requestBody: {
          name: rootFolderName,
          mimeType: 'application/vnd.google-apps.folder'
        },
        fields: 'id'
      })
      rootFolderId = rootFolder.data.id!
    }
    
    // Check if classroom folder exists
    let classroomFolderId = null
    const classroomSearch = await drive.files.list({
      q: `name='${classroomFolderName}' and mimeType='application/vnd.google-apps.folder' and parents in '${rootFolderId}' and trashed=false`,
      fields: 'files(id, name)'
    })
    
    if (classroomSearch.data.files && classroomSearch.data.files.length > 0) {
      classroomFolderId = classroomSearch.data.files[0].id
    } else {
      // Create classroom folder
      const classroomFolder = await drive.files.create({
        requestBody: {
          name: classroomFolderName,
          mimeType: 'application/vnd.google-apps.folder',
          parents: [rootFolderId!]
        },
        fields: 'id'
      })
      classroomFolderId = classroomFolder.data.id!
    }
    
    console.log(`📁 Using user's own Drive folder structure`)
    console.log(`📚 Path: ${rootFolderName}/${classroomFolderName}`)
    
    return classroomFolderId
    
  } catch (error: any) {
    console.error('Error creating user folder:', error)
    throw new Error('Không thể tạo thư mục trong Drive của bạn')
  }
}

// Check if user has access to the shared folder
export const checkFolderAccess = async (tokens: any, folderId: string) => {
  const oauth2Client = getOAuthClient()
  oauth2Client.setCredentials(tokens)
  
  const drive = google.drive({ version: 'v3', auth: oauth2Client })
  
  try {
    const response = await drive.files.get({
      fileId: folderId,
      fields: 'id, name, mimeType, permissions'
    })
    
    console.log('✅ Folder access confirmed:', response.data.name);
    return true
  } catch (error: any) {
    console.error('❌ Cannot access folder:', error.message);
    if (error.code === 404) {
      throw new Error('Folder không tồn tại hoặc bạn không có quyền truy cập. Vui lòng liên hệ admin để được cấp quyền.')
    }
    throw error
  }
}

// Delete video using OAuth
export const deleteVideoWithOAuth = async (tokens: any, fileId: string) => {
  const oauth2Client = getOAuthClient()
  oauth2Client.setCredentials(tokens)
  
  const drive = google.drive({ version: 'v3', auth: oauth2Client })
  
  try {
    await drive.files.delete({
      fileId
    })
    
    return true
  } catch (error) {
    console.error('Error deleting video with OAuth:', error)
    throw error
  }
}