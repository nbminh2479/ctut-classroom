import { NextRequest, NextResponse } from 'next/server'
import { MongoClient } from 'mongodb'
import { validateAdminAccess } from '@/lib/auth'

type ServiceStatus = 'healthy' | 'warning' | 'missing' | 'error'

type SystemStatusItem = {
  key: string
  label: string
  status: ServiceStatus
  detail: string
}

async function checkMongoStatus(uri?: string): Promise<SystemStatusItem> {
  if (!uri) {
    return {
      key: 'MONGODB_URI',
      label: 'MongoDB',
      status: 'missing',
      detail: 'Chưa cấu hình biến môi trường'
    }
  }

  if (!uri.startsWith('mongodb://') && !uri.startsWith('mongodb+srv://')) {
    return {
      key: 'MONGODB_URI',
      label: 'MongoDB',
      status: 'error',
      detail: 'Sai định dạng URI'
    }
  }

  const client = new MongoClient(uri, {
    serverSelectionTimeoutMS: 3000,
    connectTimeoutMS: 3000
  })

  try {
    await client.connect()
    await client.db('admin').command({ ping: 1 })
    return {
      key: 'MONGODB_URI',
      label: 'MongoDB',
      status: 'healthy',
      detail: 'Kết nối cơ sở dữ liệu thành công',
     
    }
  } catch {
    return {
      key: 'MONGODB_URI',
      label: 'MongoDB',
      status: 'error',
      detail: 'Không thể kết nối tới MongoDB',
      
    }
  } finally {
    await client.close().catch(() => undefined)
  }
}

function checkSecretStatus(key: string, label: string, value?: string): SystemStatusItem {
  if (!value) {
    return {
      key,
      label,
      status: 'missing',
      detail: 'Chưa cấu hình biến môi trường'
    }
  }

  if (value.length < 12) {
    return {
      key,
      label,
      status: 'warning',
      detail: 'Đã cấu hình nhưng có vẻ quá ngắn',
     
    }
  }

  return {
    key,
    label,
    status: 'healthy',
    detail: 'Đã cấu hình và sẵn sàng sử dụng',
    
  }
}

export async function GET(request: NextRequest) {
  const authResult = validateAdminAccess(request)
  if (!authResult.valid) {
    return NextResponse.json(
      { message: authResult.error },
      { status: authResult.status || 401 }
    )
  }

  const [mongoStatus] = await Promise.all([
    checkMongoStatus(process.env.MONGODB_URI)
  ])

  const services: SystemStatusItem[] = [
    mongoStatus,
    checkSecretStatus('AI_API_KEY', 'AI API', process.env.AI_API_KEY),
    checkSecretStatus('CLOUDINARY_API_KEY', 'Cloudinary API', process.env.CLOUDINARY_API_KEY)
  ]

  return NextResponse.json({
    success: true,
    checkedAt: new Date().toISOString(),
    services,
    summary: {
      total: services.length,
      healthy: services.filter(service => service.status === 'healthy').length,
      warning: services.filter(service => service.status === 'warning').length,
      missing: services.filter(service => service.status === 'missing').length,
      error: services.filter(service => service.status === 'error').length
    }
  })
}
