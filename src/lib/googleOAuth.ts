import { google } from 'googleapis'

// OAuth configuration
const OAUTH_CONFIG = {
  clientId: process.env.GOOGLE_CLIENT_ID,
  clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  redirectUri: process.env.GOOGLE_REDIRECT_URI || 
    (process.env.NODE_ENV === 'production' 
      ? `${process.env.VERCEL_URL || 'https://your-app.vercel.app'}/api/auth/google/callback`
      : 'http://localhost:3000/api/auth/google/callback'),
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
    const { tokens } = await oauth2Client.getToken(code)
    return tokens
  } catch (error) {
    throw new Error('Failed to exchange authorization code for tokens')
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
    
    // Convert Buffer to Readable stream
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
    
  } catch (error) {
    console.error('Error uploading video with OAuth:', error)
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