import { beforeEach, describe, expect, it } from 'vitest'
import {
  addPhotos,
  createAlbum,
  deleteAlbum,
  deletePhoto,
  getAlbumById,
  getAlbums,
  getPhotosByAlbum,
  getStorageInfo,
  resetDatabaseConnectionForTests,
  updateAlbum,
} from '../services/storage'

const SAMPLE_ORIG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
const SAMPLE_THUMB = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AVN//2Q=='

async function clearIndexedDb(): Promise<void> {
  resetDatabaseConnectionForTests()
  await new Promise<void>((resolve) => {
    const req = indexedDB.deleteDatabase('private-photo-album-db')
    req.onsuccess = () => resolve()
    req.onerror = () => resolve()
    req.onblocked = () => resolve()
  })
}

describe('storage service (IndexedDB)', () => {
  beforeEach(async () => {
    await clearIndexedDb()
  })

  it('creates, lists, updates, and deletes albums', async () => {
    const created = await createAlbum({ title: '旅行日记', description: '海边与山脉' })
    expect(created.id).toMatch(/^album_/)
    expect(created.photoCount).toBe(0)
    expect(created.coverPhoto).toBeNull()

    const albums = await getAlbums()
    expect(albums).toHaveLength(1)
    expect(albums[0].title).toBe('旅行日记')

    const updated = await updateAlbum(created.id, { title: '2026 旅行日记' })
    expect(updated.title).toBe('2026 旅行日记')

    await deleteAlbum(created.id)
    expect(await getAlbumById(created.id)).toBeNull()
    expect(await getAlbums()).toHaveLength(0)
  })

  it('adds multiple photos, syncs coverPhoto & photoCount, and cleans up on delete', async () => {
    const album = await createAlbum({ title: '家庭相册', description: '' })

    const { photos, album: updatedAlbum } = await addPhotos(album.id, [
      {
        originalUrl: SAMPLE_ORIG,
        thumbnailUrl: SAMPLE_THUMB,
        name: 'one.png',
        size: 1024,
        type: 'image/png',
      },
      {
        originalUrl: SAMPLE_ORIG,
        thumbnailUrl: SAMPLE_THUMB,
        name: 'two.png',
        size: 2048,
        type: 'image/png',
      },
    ])

    expect(photos).toHaveLength(2)
    expect(updatedAlbum.photoCount).toBe(2)
    expect(updatedAlbum.coverPhoto).toBe(SAMPLE_THUMB)

    const fetchedPhotos = await getPhotosByAlbum(album.id)
    expect(fetchedPhotos).toHaveLength(2)

    const afterDeleteOne = await deletePhoto(photos[0].id)
    expect(afterDeleteOne?.photoCount).toBe(1)
    expect(afterDeleteOne?.coverPhoto).toBe(SAMPLE_THUMB)

    const afterDeleteTwo = await deletePhoto(photos[1].id)
    expect(afterDeleteTwo?.photoCount).toBe(0)
    expect(afterDeleteTwo?.coverPhoto).toBeNull()
  })

  it('calculates storage usage across albums and photos', async () => {
    const album = await createAlbum({ title: '测试存储', description: '' })
    await addPhotos(album.id, [
      {
        originalUrl: SAMPLE_ORIG,
        thumbnailUrl: SAMPLE_THUMB,
        name: 'sample.png',
        size: 500,
        type: 'image/png',
      },
    ])

    const info = await getStorageInfo()
    expect(info.backend).toBe('indexeddb')
    expect(info.albumCount).toBe(1)
    expect(info.photoCount).toBe(1)
    expect(info.usedBytes).toBeGreaterThan(0)
    expect(info.isOverLimit).toBe(false)
  })
})
