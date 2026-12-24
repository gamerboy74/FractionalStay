import { NextRequest, NextResponse } from 'next/server'
import axios from 'axios'
import FormData from 'form-data'
import { DYNAMIC_ROUTE_CONFIG } from '@/lib/api-utils'
import { rateLimit } from '@/lib/rate-limit'
import { logger } from '@/lib/logger'
import { sanitizeError, createErrorResponse } from '@/lib/api-errors'

export const runtime = 'nodejs'

// Disable Next.js caching - IPFS upload is a write operation
export const dynamic = DYNAMIC_ROUTE_CONFIG.dynamic
export const revalidate = DYNAMIC_ROUTE_CONFIG.revalidate
export const fetchCache = DYNAMIC_ROUTE_CONFIG.fetchCache

// ENV
const PINATA_JWT = process.env.PINATA_JWT!
const GATEWAY = process.env.NEXT_PUBLIC_PINATA_GATEWAY || 'gateway.pinata.cloud'
const PINATA_GROUP_ID = process.env.PINATA_GROUP_ID || '888c0f02-952a-4c45-97a9-4d67036df61c'

// Upload a single File (Browser File) → Pinata IPFS
interface UploadOptions {
  propertyName?: string
  fileType?: string
  index?: number
  groupId?: string
  fieldName?: string
}

async function uploadWebFile(file: File, options: UploadOptions = {}) {
  const buffer = Buffer.from(await file.arrayBuffer())
  
  // Extract file extension
  const fileExt = file.name.split('.').pop() || ''
  const baseName = file.name.replace(/\.[^/.]+$/, '')
  
  // Generate descriptive filename
  let fileName: string
  if (options.propertyName && options.fileType) {
    const sanitizedPropertyName = options.propertyName.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase()
    const sanitizedFileType = options.fileType.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase()
    
    if (options.index !== undefined) {
      fileName = `${sanitizedPropertyName}-${sanitizedFileType}-${options.index + 1}.${fileExt}`
    } else {
      fileName = `${sanitizedPropertyName}-${sanitizedFileType}.${fileExt}`
    }
  } else {
    // Fallback to original naming if no property context
    const fieldName = options.fieldName || 'file'
    fileName = `${fieldName}-${Date.now()}-${file.name}`
  }

  const form = new FormData()
  form.append("file", buffer, {
    filename: fileName,
    contentType: file.type || 'application/octet-stream'
  })
  
  // Build metadata with keyvalues
  const keyvalues: Record<string, string> = {
    uploadDate: new Date().toISOString(),
  }
  
  if (options.propertyName) {
    keyvalues.propertyName = options.propertyName
  }
  if (options.fileType) {
    keyvalues.fileType = options.fileType
  }
  if (options.index !== undefined) {
    keyvalues.index = options.index.toString()
  }
  if (options.fieldName) {
    keyvalues.field = options.fieldName
  }
  
  form.append("pinataMetadata", JSON.stringify({
    name: fileName,
    keyvalues
  }))
  
  // Add pinataOptions with group_id if provided
  const pinataOptions: any = {
    cidVersion: 1,
  }
  
  const groupId = options.groupId || PINATA_GROUP_ID
  if (groupId) {
    pinataOptions.group_id = groupId
  }
  
  form.append("pinataOptions", JSON.stringify(pinataOptions))

  const res = await axios.post(
    "https://api.pinata.cloud/pinning/pinFileToIPFS",
    form,
    { 
      headers: { Authorization: `Bearer ${PINATA_JWT}`, ...form.getHeaders() },
      timeout: 120000, // 2 minute timeout
      maxContentLength: Infinity,
      maxBodyLength: Infinity,
    }
  )

  return {
    ipfsHash: res.data.IpfsHash,
    ipfsUrl: `ipfs://${res.data.IpfsHash}`,
    gatewayUrl: `https://${GATEWAY}/ipfs/${res.data.IpfsHash}`,
    timestamp: res.data.Timestamp
  }
}

// Upload JSON → Pinata
async function uploadJson(jsonObj: any) {
  const res = await axios.post(
    "https://api.pinata.cloud/pinning/pinJSONToIPFS",
    jsonObj,
    {
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${PINATA_JWT}`
      },
      timeout: 60000, // 1 minute timeout for JSON
    }
  )
  return {
    ipfsHash: res.data.IpfsHash,
    ipfsUrl: `ipfs://${res.data.IpfsHash}`,
    gatewayUrl: `https://${GATEWAY}/ipfs/${res.data.IpfsHash}`,
    timestamp: res.data.Timestamp
  }
}

// POST: Upload single file
export async function POST(request: NextRequest) {
  try {
    // Rate limiting
    const rateLimitResult = await rateLimit(request, { routeType: 'UPLOAD' })
    if (!rateLimitResult.success) {
      return NextResponse.json(
        {
          error: 'Too many requests',
          message: 'Rate limit exceeded. Please try again later.',
          retryAfter: Math.ceil((rateLimitResult.reset - Date.now()) / 1000),
        },
        {
          status: 429,
          headers: {
            'X-RateLimit-Limit': rateLimitResult.limit.toString(),
            'X-RateLimit-Remaining': rateLimitResult.remaining.toString(),
            'X-RateLimit-Reset': rateLimitResult.reset.toString(),
            'Retry-After': Math.ceil(
              (rateLimitResult.reset - Date.now()) / 1000
            ).toString(),
          },
        }
      )
    }

    const formData = await request.formData()
    const file = formData.get('file') as File
    
    if (!file) {
      return createErrorResponse('No file provided', 400, undefined, 'VALIDATION_ERROR')
    }

    // Extract optional metadata from form data
    const propertyName = formData.get('propertyName') as string | null
    const fileType = formData.get('fileType') as string | null
    const indexStr = formData.get('index') as string | null
    const groupId = formData.get('groupId') as string | null
    
    const options: UploadOptions = {
      fieldName: 'single-file',
    }
    
    if (propertyName) options.propertyName = propertyName
    if (fileType) options.fileType = fileType
    if (indexStr) options.index = parseInt(indexStr, 10)
    if (groupId) options.groupId = groupId

    const result = await uploadWebFile(file, options)
    
    return NextResponse.json({
      success: true,
      ipfsHash: result.ipfsHash,
      ipfsUrl: result.ipfsUrl,
      gatewayUrl: result.gatewayUrl,
      timestamp: result.timestamp,
    })
  } catch (error: unknown) {
    logger.error('IPFS upload error', error)
    const sanitizedError = sanitizeError(error)
    return createErrorResponse(
      'Failed to upload to IPFS',
      500,
      sanitizedError,
      'UPLOAD_ERROR'
    )
  }
}

// PUT: Upload multiple files
export async function PUT(request: NextRequest) {
  try {
    // Rate limiting
    const rateLimitResult = await rateLimit(request, { routeType: 'UPLOAD' })
    if (!rateLimitResult.success) {
      return NextResponse.json(
        {
          error: 'Too many requests',
          message: 'Rate limit exceeded. Please try again later.',
          retryAfter: Math.ceil((rateLimitResult.reset - Date.now()) / 1000),
        },
        {
          status: 429,
          headers: {
            'X-RateLimit-Limit': rateLimitResult.limit.toString(),
            'X-RateLimit-Remaining': rateLimitResult.remaining.toString(),
            'X-RateLimit-Reset': rateLimitResult.reset.toString(),
            'Retry-After': Math.ceil(
              (rateLimitResult.reset - Date.now()) / 1000
            ).toString(),
          },
        }
      )
    }

    const formData = await request.formData()
    const files = formData.getAll('files') as File[]
    
    if (!files || files.length === 0) {
      return createErrorResponse('No files provided', 400, undefined, 'VALIDATION_ERROR')
    }

    // Extract optional metadata from form data
    const propertyName = formData.get('propertyName') as string | null
    const fileType = formData.get('fileType') as string | null
    const groupId = formData.get('groupId') as string | null

    // Upload all files to IPFS with property context
    const uploadPromises = files.map((file, index) => {
      const options: UploadOptions = {
        fieldName: `file-${index}`,
      }
      
      if (propertyName) options.propertyName = propertyName
      if (fileType) options.fileType = fileType
      options.index = index
      if (groupId) options.groupId = groupId
      
      return uploadWebFile(file, options)
    })
    const uploads = await Promise.all(uploadPromises)
    
    // Return array of IPFS hashes
    return NextResponse.json({
      success: true,
      files: uploads.map((upload, index) => ({
        filename: files[index].name,
        ipfsHash: upload.ipfsHash,
        ipfsUrl: upload.ipfsUrl,
        gatewayUrl: upload.gatewayUrl,
        timestamp: upload.timestamp,
      }))
    })
  } catch (error: unknown) {
    logger.error('Multiple IPFS upload error', error)
    const sanitizedError = sanitizeError(error)
    return createErrorResponse(
      'Failed to upload files to IPFS',
      500,
      sanitizedError,
      'UPLOAD_ERROR'
    )
  }
}

// PATCH: Upload JSON metadata
export async function PATCH(request: NextRequest) {
  try {
    // Rate limiting
    const rateLimitResult = await rateLimit(request, { routeType: 'UPLOAD' })
    if (!rateLimitResult.success) {
      return NextResponse.json(
        {
          error: 'Too many requests',
          message: 'Rate limit exceeded. Please try again later.',
          retryAfter: Math.ceil((rateLimitResult.reset - Date.now()) / 1000),
        },
        {
          status: 429,
          headers: {
            'X-RateLimit-Limit': rateLimitResult.limit.toString(),
            'X-RateLimit-Remaining': rateLimitResult.remaining.toString(),
            'X-RateLimit-Reset': rateLimitResult.reset.toString(),
            'Retry-After': Math.ceil(
              (rateLimitResult.reset - Date.now()) / 1000
            ).toString(),
          },
        }
      )
    }

    const body = await request.json()
    
    if (!body || typeof body !== 'object') {
      return createErrorResponse('Invalid JSON data', 400, undefined, 'VALIDATION_ERROR')
    }

    const result = await uploadJson(body)
    
    return NextResponse.json({
      success: true,
      ipfsHash: result.ipfsHash,
      ipfsUrl: result.ipfsUrl,
      gatewayUrl: result.gatewayUrl,
      timestamp: result.timestamp,
    })
  } catch (error: unknown) {
    logger.error('JSON IPFS upload error', error)
    const sanitizedError = sanitizeError(error)
    return createErrorResponse(
      'Failed to upload JSON to IPFS',
      500,
      sanitizedError,
      'UPLOAD_ERROR'
    )
  }
}
