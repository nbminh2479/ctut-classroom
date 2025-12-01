import { v2 as cloudinary } from 'cloudinary'

// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
})

/**
 * Upload file to Cloudinary
 * @param file - Buffer of the file to upload
 * @param options - Upload options
 * @returns Upload result with URL and public_id
 */
export const uploadToCloudinary = async (
  file: Buffer,
  options: {
    folder?: string
    resourceType?: 'image' | 'video' | 'raw' | 'auto'
    publicId?: string
    format?: string
  } = {}
) => {
  try {
    const {
      folder = 'ctut-classroom',
      resourceType = 'auto',
      publicId,
      format
    } = options

    // Convert buffer to base64
    const base64File = `data:application/octet-stream;base64,${file.toString('base64')}`

    // Upload to Cloudinary
    const result = await cloudinary.uploader.upload(base64File, {
      folder,
      resource_type: resourceType,
      public_id: publicId,
      format,
      type: 'upload',
      access_mode: 'public',
      // For videos, enable streaming
      ...(resourceType === 'video' && {
        chunk_size: 6000000, // 6MB chunks for large videos
      })
    })

    return {
      publicId: result.public_id,
      url: result.secure_url,
      resourceType: result.resource_type,
      format: result.format,
      size: result.bytes,
      width: result.width,
      height: result.height,
      duration: result.duration, // For videos
      createdAt: result.created_at
    }
  } catch (error) {
    console.error('Error uploading to Cloudinary:', error)
    throw error
  }
}

/**
 * Upload material document to Cloudinary
 */
export const uploadMaterialToCloudinary = async (
  file: Buffer,
  fileName: string,
  lessonId: string,
  classroomId: string
) => {
  try {
    // Determine file type and folder structure
    const fileExtension = fileName.split('.').pop()?.toLowerCase()
    let resourceType: 'image' | 'raw' = 'raw'
    
    // Images can be stored as image type for better optimization
    if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(fileExtension || '')) {
      resourceType = 'image'
    }

    // Create organized folder structure
    const folder = `ctut-classroom/materials/${classroomId}/${lessonId}`
    
    // Generate public ID with timestamp
    const timestamp = Date.now()
    const publicId = `${timestamp}_${fileName.replace(/\.[^/.]+$/, '')}`

    const result = await uploadToCloudinary(file, {
      folder,
      resourceType,
      publicId,
      format: fileExtension
    })

    return result
  } catch (error) {
    console.error('Error uploading material to Cloudinary:', error)
    throw error
  }
}

/**
 * Upload video to Cloudinary
 */
export const uploadVideoToCloudinary = async (
  file: Buffer,
  fileName: string,
  lessonId: string,
  classroomId: string
) => {
  try {
    // Create organized folder structure
    const folder = `ctut-classroom/videos/${classroomId}/${lessonId}`
    
    // Generate public ID with timestamp
    const timestamp = Date.now()
    const publicId = `${timestamp}_${fileName.replace(/\.[^/.]+$/, '')}`

    const result = await uploadToCloudinary(file, {
      folder,
      resourceType: 'video',
      publicId
    })

    return result
  } catch (error) {
    console.error('Error uploading video to Cloudinary:', error)
    throw error
  }
}

/**
 * Delete file from Cloudinary
 */
export const deleteFromCloudinary = async (
  publicId: string,
  resourceType: 'image' | 'video' | 'raw' = 'raw'
) => {
  try {
    const result = await cloudinary.uploader.destroy(publicId, {
      resource_type: resourceType
    })

    return result
  } catch (error) {
    console.error('Error deleting from Cloudinary:', error)
    throw error
  }
}

/**
 * Get file info from Cloudinary
 */
export const getCloudinaryFileInfo = async (
  publicId: string,
  resourceType: 'image' | 'video' | 'raw' = 'raw'
) => {
  try {
    const result = await cloudinary.api.resource(publicId, {
      resource_type: resourceType
    })

    return {
      publicId: result.public_id,
      url: result.secure_url,
      format: result.format,
      size: result.bytes,
      width: result.width,
      height: result.height,
      duration: result.duration,
      createdAt: result.created_at
    }
  } catch (error) {
    console.error('Error getting file info from Cloudinary:', error)
    throw error
  }
}

export default cloudinary
