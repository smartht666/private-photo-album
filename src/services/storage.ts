import {
  Album,
  LOCAL_STORAGE_WARNING_BYTES,
  Photo,
  ProcessedPhotoPayload,
  StorageInfo,
} from '../types'
import { estimateBase64Bytes, generateId } from '../utils/format'

const DB_NAME = 'private-photo-album-db'
const DB_VERSION = 1
const ALBUMS_STORE = 'albums'
const PHOTOS_STORE = 'photos'

const FALLBACK_ALBUMS_NAME = 'private-photo-album:albums'
const FALLBACK_PHOTOS_NAME = 'private-photo-album:photos'

export class StorageQuotaError extends Error {
  constructor(message = '本地存储空间不足（浏览器存储已达上限），请先删除部分照片或下载备份后再试。') {
    super(message)
    this.name = 'StorageQuotaError'
  }
}

function isQuotaError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false
  const e = err as { name?: string; code?: number; message?: string }
  return (
    e.name === 'QuotaExceededError' ||
    e.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    e.code === 22 ||
    e.code === 1014 ||
    (typeof e.message === 'string' && e.message.toLowerCase().includes('quota'))
  )
}

function isIndexedDBAvailable(): boolean {
  try {
    return typeof indexedDB !== 'undefined' && indexedDB !== null
  } catch {
    return false
  }
}

let dbPromise: Promise<IDBDatabase> | null = null

function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)

    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(ALBUMS_STORE)) {
        db.createObjectStore(ALBUMS_STORE, { keyPath: 'id' })
      }
      if (!db.objectStoreNames.contains(PHOTOS_STORE)) {
        const photoStore = db.createObjectStore(PHOTOS_STORE, { keyPath: 'id' })
        photoStore.createIndex('albumId', 'albumId', { unique: false })
      }
    }

    request.onsuccess = () => resolve(request.result)
    request.onerror = () => {
      dbPromise = null
      reject(request.error ?? new Error('无法打开本地 IndexedDB 数据库'))
    }
  })

  return dbPromise
}

export function resetDatabaseConnectionForTests(): void {
  if (dbPromise) {
    dbPromise.then((db) => db.close()).catch(() => {})
    dbPromise = null
  }
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => {
      if (isQuotaError(request.error)) {
        reject(new StorageQuotaError())
      } else {
        reject(request.error ?? new Error('数据库读写失败'))
      }
    }
  })
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => {
      if (isQuotaError(tx.error)) {
        reject(new StorageQuotaError())
      } else {
        reject(tx.error ?? new Error('数据库事务失败'))
      }
    }
    tx.onabort = () => {
      if (isQuotaError(tx.error)) {
        reject(new StorageQuotaError())
      } else {
        reject(tx.error ?? new Error('数据库事务被中止'))
      }
    }
  })
}

// ---------- localStorage Fallback ----------

function lsReadAlbums(): Album[] {
  try {
    const raw = localStorage.getItem(FALLBACK_ALBUMS_NAME)
    return raw ? (JSON.parse(raw) as Album[]) : []
  } catch {
    return []
  }
}

function lsWriteAlbums(albums: Album[]): void {
  try {
    localStorage.setItem(FALLBACK_ALBUMS_NAME, JSON.stringify(albums))
  } catch (err) {
    if (isQuotaError(err)) throw new StorageQuotaError()
    throw err
  }
}

function lsReadPhotos(): Photo[] {
  try {
    const raw = localStorage.getItem(FALLBACK_PHOTOS_NAME)
    return raw ? (JSON.parse(raw) as Photo[]) : []
  } catch {
    return []
  }
}

function lsWritePhotos(photos: Photo[]): void {
  try {
    localStorage.setItem(FALLBACK_PHOTOS_NAME, JSON.stringify(photos))
  } catch (err) {
    if (isQuotaError(err)) throw new StorageQuotaError()
    throw err
  }
}

// ---------- Public API ----------

export async function getAlbums(): Promise<Album[]> {
  if (!isIndexedDBAvailable()) {
    return lsReadAlbums().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  }

  const db = await openDatabase()
  const tx = db.transaction(ALBUMS_STORE, 'readonly')
  const albums = await requestToPromise<Album[]>(tx.objectStore(ALBUMS_STORE).getAll())
  return albums.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

export async function getAlbumById(albumId: string): Promise<Album | null> {
  if (!isIndexedDBAvailable()) {
    return lsReadAlbums().find((a) => a.id === albumId) ?? null
  }

  const db = await openDatabase()
  const tx = db.transaction(ALBUMS_STORE, 'readonly')
  const album = await requestToPromise<Album | undefined>(tx.objectStore(ALBUMS_STORE).get(albumId))
  return album ?? null
}

export async function createAlbum(input: {
  title: string
  description: string
}): Promise<Album> {
  const now = new Date().toISOString()
  const album: Album = {
    id: generateId('album'),
    title: input.title.trim(),
    description: input.description.trim(),
    coverPhoto: null,
    photoCount: 0,
    createdAt: now,
    updatedAt: now,
  }

  if (!isIndexedDBAvailable()) {
    const albums = lsReadAlbums()
    lsWriteAlbums([album, ...albums])
    return album
  }

  const db = await openDatabase()
  const tx = db.transaction(ALBUMS_STORE, 'readwrite')
  tx.objectStore(ALBUMS_STORE).put(album)
  await transactionDone(tx)
  return album
}

export async function updateAlbum(
  albumId: string,
  updates: Partial<Pick<Album, 'title' | 'description' | 'coverPhoto'>>
): Promise<Album> {
  const existing = await getAlbumById(albumId)
  if (!existing) {
    throw new Error('相册不存在')
  }

  const updated: Album = {
    ...existing,
    ...(updates.title !== undefined ? { title: updates.title.trim() } : {}),
    ...(updates.description !== undefined ? { description: updates.description.trim() } : {}),
    ...(updates.coverPhoto !== undefined ? { coverPhoto: updates.coverPhoto } : {}),
    updatedAt: new Date().toISOString(),
  }

  if (!isIndexedDBAvailable()) {
    const albums = lsReadAlbums().map((a) => (a.id === albumId ? updated : a))
    lsWriteAlbums(albums)
    return updated
  }

  const db = await openDatabase()
  const tx = db.transaction(ALBUMS_STORE, 'readwrite')
  tx.objectStore(ALBUMS_STORE).put(updated)
  await transactionDone(tx)
  return updated
}

export async function deleteAlbum(albumId: string): Promise<void> {
  if (!isIndexedDBAvailable()) {
    lsWriteAlbums(lsReadAlbums().filter((a) => a.id !== albumId))
    lsWritePhotos(lsReadPhotos().filter((p) => p.albumId !== albumId))
    return
  }

  const db = await openDatabase()
  const tx = db.transaction([ALBUMS_STORE, PHOTOS_STORE], 'readwrite')
  tx.objectStore(ALBUMS_STORE).delete(albumId)

  const photoStore = tx.objectStore(PHOTOS_STORE)
  const index = photoStore.index('albumId')
  const keys = await requestToPromise<IDBValidKey[]>(index.getAllKeys(albumId))
  for (const key of keys) {
    photoStore.delete(key)
  }

  await transactionDone(tx)
}

export async function getPhotosByAlbum(albumId: string): Promise<Photo[]> {
  if (!isIndexedDBAvailable()) {
    return lsReadPhotos()
      .filter((p) => p.albumId === albumId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }

  const db = await openDatabase()
  const tx = db.transaction(PHOTOS_STORE, 'readonly')
  const index = tx.objectStore(PHOTOS_STORE).index('albumId')
  const photos = await requestToPromise<Photo[]>(index.getAll(albumId))
  return photos.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export async function getAllPhotos(): Promise<Photo[]> {
  if (!isIndexedDBAvailable()) {
    return lsReadPhotos().sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }

  const db = await openDatabase()
  const tx = db.transaction(PHOTOS_STORE, 'readonly')
  const photos = await requestToPromise<Photo[]>(tx.objectStore(PHOTOS_STORE).getAll())
  return photos.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export async function addPhotos(
  albumId: string,
  payloads: ProcessedPhotoPayload[]
): Promise<{ photos: Photo[]; album: Album }> {
  const album = await getAlbumById(albumId)
  if (!album) {
    throw new Error('目标相册不存在')
  }

  const baseTime = Date.now()
  const createdPhotos: Photo[] = payloads.map((payload, idx) => ({
    id: generateId('photo'),
    albumId,
    originalUrl: payload.originalUrl,
    thumbnailUrl: payload.thumbnailUrl,
    name: payload.name,
    size: payload.size,
    type: payload.type,
    createdAt: new Date(baseTime + idx).toISOString(),
  }))

  const latestThumb = createdPhotos[createdPhotos.length - 1]?.thumbnailUrl ?? null
  const updatedAlbum: Album = {
    ...album,
    photoCount: album.photoCount + createdPhotos.length,
    coverPhoto: album.coverPhoto ?? latestThumb,
    updatedAt: new Date().toISOString(),
  }

  if (!isIndexedDBAvailable()) {
    const existingPhotos = lsReadPhotos()
    lsWritePhotos([...createdPhotos, ...existingPhotos])
    const albums = lsReadAlbums().map((a) => (a.id === albumId ? updatedAlbum : a))
    lsWriteAlbums(albums)
    return { photos: createdPhotos, album: updatedAlbum }
  }

  const db = await openDatabase()
  const tx = db.transaction([ALBUMS_STORE, PHOTOS_STORE], 'readwrite')
  const photoStore = tx.objectStore(PHOTOS_STORE)
  for (const photo of createdPhotos) {
    photoStore.put(photo)
  }
  tx.objectStore(ALBUMS_STORE).put(updatedAlbum)
  await transactionDone(tx)

  return { photos: createdPhotos, album: updatedAlbum }
}

export async function deletePhoto(photoId: string): Promise<Album | null> {
  if (!isIndexedDBAvailable()) {
    const photos = lsReadPhotos()
    const target = photos.find((p) => p.id === photoId)
    if (!target) return null
    const remaining = photos.filter((p) => p.id !== photoId)
    lsWritePhotos(remaining)

    const albumPhotos = remaining
      .filter((p) => p.albumId === target.albumId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))

    const albums = lsReadAlbums()
    let updatedAlbum: Album | null = null
    const nextAlbums = albums.map((a) => {
      if (a.id !== target.albumId) return a
      const nextCover =
        a.coverPhoto === target.thumbnailUrl || a.coverPhoto === target.originalUrl
          ? albumPhotos[0]?.thumbnailUrl ?? null
          : a.coverPhoto
      updatedAlbum = {
        ...a,
        photoCount: albumPhotos.length,
        coverPhoto: albumPhotos.length === 0 ? null : nextCover,
        updatedAt: new Date().toISOString(),
      }
      return updatedAlbum
    })
    lsWriteAlbums(nextAlbums)
    return updatedAlbum
  }

  const db = await openDatabase()
  const tx = db.transaction([ALBUMS_STORE, PHOTOS_STORE], 'readwrite')
  const photoStore = tx.objectStore(PHOTOS_STORE)
  const albumStore = tx.objectStore(ALBUMS_STORE)

  const target = await requestToPromise<Photo | undefined>(photoStore.get(photoId))
  if (!target) {
    await transactionDone(tx)
    return null
  }

  photoStore.delete(photoId)

  const album = await requestToPromise<Album | undefined>(albumStore.get(target.albumId))
  let updatedAlbum: Album | null = null

  if (album) {
    const remainingPhotos = (
      await requestToPromise<Photo[]>(photoStore.index('albumId').getAll(target.albumId))
    )
      .filter((p) => p.id !== photoId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))

    const nextCover =
      remainingPhotos.length === 0
        ? null
        : album.coverPhoto === target.thumbnailUrl || album.coverPhoto === target.originalUrl
        ? remainingPhotos[0].thumbnailUrl
        : album.coverPhoto

    updatedAlbum = {
      ...album,
      photoCount: remainingPhotos.length,
      coverPhoto: nextCover,
      updatedAt: new Date().toISOString(),
    }
    albumStore.put(updatedAlbum)
  }

  await transactionDone(tx)
  return updatedAlbum
}

export async function getStorageInfo(): Promise<StorageInfo> {
  const backend = isIndexedDBAvailable() ? 'indexeddb' : 'localstorage'
  const [albums, photos] = await Promise.all([getAlbums(), getAllPhotos()])

  let usedBytes = 0
  for (const photo of photos) {
    usedBytes += estimateBase64Bytes(photo.originalUrl) + estimateBase64Bytes(photo.thumbnailUrl)
  }

  return {
    usedBytes,
    warningLimitBytes: LOCAL_STORAGE_WARNING_BYTES,
    isNearLimit: usedBytes >= LOCAL_STORAGE_WARNING_BYTES * 0.8,
    isOverLimit: usedBytes >= LOCAL_STORAGE_WARNING_BYTES,
    backend,
    albumCount: albums.length,
    photoCount: photos.length,
  }
}
