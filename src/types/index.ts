export interface Album {
  id: string
  title: string
  description: string
  coverPhoto: string | null
  photoCount: number
  createdAt: string
  updatedAt: string
}

export interface Photo {
  id: string
  albumId: string
  originalUrl: string  // base64
  thumbnailUrl: string // base64 缩略图
  name: string
  size: number
  type: string
  createdAt: string
}

export interface StorageInfo {
  usedBytes: number
  warningLimitBytes: number
  isNearLimit: boolean
  isOverLimit: boolean
  backend: 'indexeddb' | 'localstorage'
  albumCount: number
  photoCount: number
}

export interface ValidationError {
  fileName: string
  reason: string
}

export interface ProcessedPhotoPayload {
  originalUrl: string
  thumbnailUrl: string
  name: string
  size: number
  type: string
}

export interface ToastMessage {
  id: string
  type: 'success' | 'error' | 'warning' | 'info'
  text: string
}

export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024 // 5MB
export const LOCAL_STORAGE_WARNING_BYTES = 5 * 1024 * 1024 // 5MB 本地存储提醒阈值
export const THUMBNAIL_MAX_DIMENSION = 480
export const THUMBNAIL_QUALITY = 0.78

export const ACCEPTED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/gif'] as const
export const ACCEPTED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.gif'] as const
