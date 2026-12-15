import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import {
  Album,
  LOCAL_STORAGE_WARNING_BYTES,
  Photo,
  ProcessedPhotoPayload,
  StorageInfo,
  ToastMessage,
} from '../types'
import * as storage from '../services/storage'
import { generateId } from '../utils/format'

interface AlbumContextValue {
  albums: Album[]
  loading: boolean
  storageInfo: StorageInfo
  toasts: ToastMessage[]
  refreshAlbums: () => Promise<void>
  refreshStorageInfo: () => Promise<void>
  createAlbum: (input: { title: string; description: string }) => Promise<Album>
  updateAlbum: (
    albumId: string,
    updates: Partial<Pick<Album, 'title' | 'description' | 'coverPhoto'>>
  ) => Promise<Album>
  deleteAlbum: (albumId: string) => Promise<void>
  getAlbumPhotos: (albumId: string) => Promise<Photo[]>
  addPhotosToAlbum: (
    albumId: string,
    payloads: ProcessedPhotoPayload[]
  ) => Promise<{ photos: Photo[]; album: Album }>
  deletePhoto: (photoId: string) => Promise<Album | null>
  showToast: (type: ToastMessage['type'], text: string) => void
  dismissToast: (id: string) => void
}

const DEFAULT_STORAGE_INFO: StorageInfo = {
  usedBytes: 0,
  warningLimitBytes: LOCAL_STORAGE_WARNING_BYTES,
  isNearLimit: false,
  isOverLimit: false,
  backend: 'indexeddb',
  albumCount: 0,
  photoCount: 0,
}

const AlbumContext = createContext<AlbumContextValue | null>(null)

export function AlbumProvider({ children }: { children: React.ReactNode }) {
  const [albums, setAlbums] = useState<Album[]>([])
  const [loading, setLoading] = useState(true)
  const [storageInfo, setStorageInfo] = useState<StorageInfo>(DEFAULT_STORAGE_INFO)
  const [toasts, setToasts] = useState<ToastMessage[]>([])

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const showToast = useCallback(
    (type: ToastMessage['type'], text: string) => {
      const id = generateId('toast')
      setToasts((prev) => [...prev.slice(-3), { id, type, text }])
      setTimeout(() => {
        dismissToast(id)
      }, 4200)
    },
    [dismissToast]
  )

  const refreshStorageInfo = useCallback(async () => {
    try {
      const info = await storage.getStorageInfo()
      setStorageInfo(info)
    } catch {
      // ignore non-fatal storage estimate error
    }
  }, [])

  const refreshAlbums = useCallback(async () => {
    setLoading(true)
    try {
      const [list, info] = await Promise.all([storage.getAlbums(), storage.getStorageInfo()])
      setAlbums(list)
      setStorageInfo(info)
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : '加载相册失败')
    } finally {
      setLoading(false)
    }
  }, [showToast])

  useEffect(() => {
    void refreshAlbums()
  }, [refreshAlbums])

  const createAlbum = useCallback(
    async (input: { title: string; description: string }) => {
      const created = await storage.createAlbum(input)
      setAlbums((prev) => [created, ...prev])
      await refreshStorageInfo()
      showToast('success', `已创建相册「${created.title}」`)
      return created
    },
    [refreshStorageInfo, showToast]
  )

  const updateAlbum = useCallback(
    async (
      albumId: string,
      updates: Partial<Pick<Album, 'title' | 'description' | 'coverPhoto'>>
    ) => {
      const updated = await storage.updateAlbum(albumId, updates)
      setAlbums((prev) =>
        prev
          .map((item) => (item.id === albumId ? updated : item))
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      )
      return updated
    },
    []
  )

  const deleteAlbum = useCallback(
    async (albumId: string) => {
      const target = albums.find((a) => a.id === albumId)
      await storage.deleteAlbum(albumId)
      setAlbums((prev) => prev.filter((item) => item.id !== albumId))
      await refreshStorageInfo()
      showToast('info', target ? `已删除相册「${target.title}」` : '已删除相册')
    },
    [albums, refreshStorageInfo, showToast]
  )

  const getAlbumPhotos = useCallback(async (albumId: string) => {
    return storage.getPhotosByAlbum(albumId)
  }, [])

  const addPhotosToAlbum = useCallback(
    async (albumId: string, payloads: ProcessedPhotoPayload[]) => {
      const result = await storage.addPhotos(albumId, payloads)
      setAlbums((prev) =>
        prev
          .map((item) => (item.id === albumId ? result.album : item))
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      )
      await refreshStorageInfo()
      return result
    },
    [refreshStorageInfo]
  )

  const deletePhoto = useCallback(
    async (photoId: string) => {
      const updatedAlbum = await storage.deletePhoto(photoId)
      if (updatedAlbum) {
        setAlbums((prev) =>
          prev
            .map((item) => (item.id === updatedAlbum.id ? updatedAlbum : item))
            .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        )
      }
      await refreshStorageInfo()
      return updatedAlbum
    },
    [refreshStorageInfo]
  )

  return (
    <AlbumContext.Provider
      value={{
        albums,
        loading,
        storageInfo,
        toasts,
        refreshAlbums,
        refreshStorageInfo,
        createAlbum,
        updateAlbum,
        deleteAlbum,
        getAlbumPhotos,
        addPhotosToAlbum,
        deletePhoto,
        showToast,
        dismissToast,
      }}
    >
      {children}
    </AlbumContext.Provider>
  )
}

export function useAlbumContext(): AlbumContextValue {
  const ctx = useContext(AlbumContext)
  if (!ctx) {
    throw new Error('useAlbumContext 必须在 AlbumProvider 内部使用')
  }
  return ctx
}
