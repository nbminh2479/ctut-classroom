import { google } from 'googleapis'
import { Readable } from 'stream'

// Decode Google Cloud credentials from base64
const getGoogleCredentials = () => {
  const encodedKey = process.env.GOOGLE_CLOUD_KEY
  if (!encodedKey) {
    throw new Error('GOOGLE_CLOUD_KEY environment variable is not set')
  }
  
  try {
    const decodedKey = Buffer.from(encodedKey, 'base64').toString('utf-8')
    return JSON.parse(decodedKey)
  } catch (error) {
    throw new Error('Failed to decode Google Cloud credentials')
  }
}

// Initialize Google Drive API
export const initializeDrive = () => {
  const credentials = getGoogleCredentials()
  
  const auth = new google.auth.GoogleAuth({
    credentials,
    scopes: [
      'https://www.googleapis.com/auth/drive',
      'https://www.googleapis.com/auth/drive.file'
    ]
  })
  
  return google.drive({ version: 'v3', auth })
}

// Create folder for lesson videos if it doesn't exist
export const createLessonVideoFolder = async (lessonTitle: string, classroomName: string) => {
  try {
    // Use the shared folder ID from environment variable
    const sharedFolderId = process.env.GOOGLE_DRIVE_FOLDER_ID
    if (!sharedFolderId) {
      throw new Error('GOOGLE_DRIVE_FOLDER_ID environment variable is not set')
    }
    
    // Return the shared folder ID - all videos will be uploaded here
    return sharedFolderId
    
  } catch (error: any) {
    console.error('Error accessing shared folder:', error)
    throw new Error('Không thể truy cập thư mục Google Drive đã chia sẻ')
  }
}

// Upload video to Google Drive
export const uploadVideoToDrive = async (
  file: Buffer,
  fileName: string,
  mimeType: string,
  folderId: string,
  lessonTitle?: string
) => {
  const drive = initializeDrive()
  
  try {
    // Add lesson title prefix to filename for better organization
    const prefixedFileName = lessonTitle 
      ? `[${lessonTitle}] ${fileName}`
      : fileName
    
    const fileMetadata = {
      name: prefixedFileName,
      parents: [folderId]
    }
    
    // Convert Buffer to Readable stream
    const stream = new Readable()
    stream.push(file)
    stream.push(null)
    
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
    console.error('Error uploading video to Drive:', error)
    throw error
  }
}

// Delete video from Google Drive
export const deleteVideoFromDrive = async (fileId: string) => {
  const drive = initializeDrive()
  
  try {
    await drive.files.delete({
      fileId
    })
    
    return true
  } catch (error) {
    console.error('Error deleting video from Drive:', error)
    throw error
  }
}

// Get video info from Google Drive
export const getVideoInfo = async (fileId: string) => {
  const drive = initializeDrive()
  
  try {
    const response = await drive.files.get({
      fileId,
      fields: 'id, name, size, webViewLink, webContentLink, createdTime, modifiedTime'
    })
    
    return response.data
  } catch (error) {
    console.error('Error getting video info:', error)
    throw error
  }
}