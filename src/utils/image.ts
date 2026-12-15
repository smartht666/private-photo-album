import {
  ACCEPTED_EXTENSIONS,
  ACCEPTED_MIME_TYPES,
  MAX_FILE_SIZE_BYTES,
  ProcessedPhotoPayload,
  THUMBNAIL_MAX_DIMENSION,
  THUMBNAIL_QUALITY,
  ValidationError,
} from '../types'
import { formatFileSize } from './format'

export interface FileValidationOutcome {
  valid: boolean
  error?: string
}

export function validateImageFile(file: File): FileValidationOutcome {
  const lowerName = file.name.toLowerCase()
  const hasValidExt = ACCEPTED_EXTENSIONS.some((ext) => lowerName.endsWith(ext))
  const hasValidMime = (ACCEPTED_MIME_TYPES as readonly string[]).includes(file.type)

  if (!hasValidMime && !(file.type === '' && hasValidExt)) {
    return {
      valid: false,
      error: '仅支持 JPG、PNG、GIF 格式的图片',
    }
  }

  if (file.size === 0) {
    return {
      valid: false,
      error: '文件内容为空，无法上传',
    }
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: `文件大小 ${formatFileSize(file.size)} 超过单张 5MB 限制`,
    }
  }

  return { valid: true }
}

export function validateImageFiles(files: File[]): {
  validFiles: File[]
  errors: ValidationError[]
} {
  const validFiles: File[] = []
  const errors: ValidationError[] = []

  for (const file of files) {
    const result = validateImageFile(file)
    if (result.valid) {
      validFiles.push(file)
    } else {
      errors.push({
        fileName: file.name,
        reason: result.error ?? '文件校验失败',
      })
    }
  }

  return { validFiles, errors }
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result)
      } else {
        reject(new Error('读取图片数据失败'))
      }
    }
    reader.onerror = () => {
      reject(new Error(`读取文件 ${file.name} 失败`))
    }
    reader.readAsDataURL(file)
  })
}

export function generateThumbnail(
  dataUrl: string,
  mimeType: string,
  maxDimension = THUMBNAIL_MAX_DIMENSION,
  quality = THUMBNAIL_QUALITY
): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => {
      try {
        const { width, height } = img
        if (!width || !height) {
          resolve(dataUrl)
          return
        }

        const scale = Math.min(1, maxDimension / Math.max(width, height))
        const targetWidth = Math.max(1, Math.round(width * scale))
        const targetHeight = Math.max(1, Math.round(height * scale))

        const canvas = document.createElement('canvas')
        canvas.width = targetWidth
        canvas.height = targetHeight
        const ctx = canvas.getContext('2d')

        if (!ctx) {
          resolve(dataUrl)
          return
        }

        ctx.imageSmoothingEnabled = true
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(img, 0, 0, targetWidth, targetHeight)

        // PNG 保留透明通道，JPG/GIF 输出紧凑 JPEG 缩略图以优化网格加载速度
        const outputMime = mimeType === 'image/png' ? 'image/png' : 'image/jpeg'
        const thumbUrl = canvas.toDataURL(outputMime, quality)
        resolve(thumbUrl && thumbUrl.length < dataUrl.length ? thumbUrl : dataUrl)
      } catch {
        resolve(dataUrl)
      }
    }
    img.onerror = () => {
      resolve(dataUrl)
    }
    img.src = dataUrl
  })
}

function yieldToMainThread(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => resolve())
    } else {
      setTimeout(resolve, 0)
    }
  })
}

export async function processPhotoFile(file: File): Promise<ProcessedPhotoPayload> {
  const originalUrl = await fileToBase64(file)
  const inferredType =
    file.type ||
    (file.name.toLowerCase().endsWith('.png')
      ? 'image/png'
      : file.name.toLowerCase().endsWith('.gif')
      ? 'image/gif'
      : 'image/jpeg')

  const thumbnailUrl = await generateThumbnail(originalUrl, inferredType)

  return {
    originalUrl,
    thumbnailUrl,
    name: file.name,
    size: file.size,
    type: inferredType,
  }
}

export async function processPhotoFiles(
  files: File[],
  onProgress?: (completed: number, total: number, currentFileName: string) => void
): Promise<ProcessedPhotoPayload[]> {
  const results: ProcessedPhotoPayload[] = []
  const total = files.length

  for (let i = 0; i < total; i += 1) {
    const file = files[i]
    onProgress?.(i, total, file.name)
    const processed = await processPhotoFile(file)
    results.push(processed)
    onProgress?.(i + 1, total, file.name)
    // 逐张处理后让出主线程，避免多文件 base64 转换与缩略图绘制阻塞 UI
    if (i < total - 1) {
      await yieldToMainThread()
    }
  }

  return results
}

export function base64ToBlob(dataUrl: string, fallbackType = 'application/octet-stream'): Blob {
  const [header, base64Data] = dataUrl.split(',')
  const mimeMatch = header?.match(/data:([^;]+);base64/i)
  const mimeType = mimeMatch?.[1] || fallbackType
  const binaryStr = atob(base64Data || '')
  const len = binaryStr.length
  const bytes = new Uint8Array(len)
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binaryStr.charCodeAt(i)
  }
  return new Blob([bytes], { type: mimeType })
}

export function downloadPhoto(originalUrl: string, fileName: string, mimeType?: string): void {
  const blob = base64ToBlob(originalUrl, mimeType)
  const blobUrl = URL.createObjectURL(blob)

  const link = document.createElement('a')
  link.href = blobUrl
  link.download = fileName || 'photo.jpg'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)

  setTimeout(() => {
    URL.revokeObjectURL(blobUrl)
  }, 1500)
}
