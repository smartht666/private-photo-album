import React, { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Calendar,
  FolderX,
  ImagePlus,
  Images,
  Trash2,
  Upload,
} from 'lucide-react'
import { useAlbumContext } from '../context/AlbumContext'
import { Photo } from '../types'
import { formatDate } from '../utils/format'
import { downloadPhoto } from '../utils/image'
import { EmptyState } from './EmptyState'
import { PhotoGrid } from './PhotoGrid'
import { PhotoViewer } from './PhotoViewer'

export const AlbumDetail: React.FC = () => {
  const { albumId } = useParams<{ albumId: string }>()
  const navigate = useNavigate()
  const {
    albums,
    loading: albumsLoading,
    getAlbumPhotos,
    deletePhoto,
    deleteAlbum,
    updateAlbum,
    showToast,
  } = useAlbumContext()

  const album = albums.find((a) => a.id === albumId) ?? null
  const [photos, setPhotos] = useState<Photo[]>([])
  const [photosLoading, setPhotosLoading] = useState(true)
  const [viewerIndex, setViewerIndex] = useState<number | null>(null)
  const [confirmDeleteAlbum, setConfirmDeleteAlbum] = useState(false)

  const loadPhotos = useCallback(async () => {
    if (!albumId) return
    setPhotosLoading(true)
    try {
      const list = await getAlbumPhotos(albumId)
      setPhotos(list)
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : '加载照片失败')
    } finally {
      setPhotosLoading(false)
    }
  }, [albumId, getAlbumPhotos, showToast])

  useEffect(() => {
    void loadPhotos()
  }, [loadPhotos])

  const handleDownload = useCallback(
    (photo: Photo) => {
      try {
        downloadPhoto(photo.originalUrl, photo.name, photo.type)
        showToast('success', `开始下载「${photo.name}」`)
      } catch {
        showToast('error', `下载「${photo.name}」失败`)
      }
    },
    [showToast]
  )

  const handleDeletePhoto = useCallback(
    async (photo: Photo) => {
      try {
        await deletePhoto(photo.id)
        setPhotos((prev) => {
          const next = prev.filter((item) => item.id !== photo.id)
          setViewerIndex((curr) => {
            if (curr === null) return null
            if (next.length === 0) return null
            return Math.min(curr, next.length - 1)
          })
          return next
        })
        showToast('info', `已删除照片「${photo.name}」`)
      } catch (err) {
        showToast('error', err instanceof Error ? err.message : '删除照片失败')
      }
    },
    [deletePhoto, showToast]
  )

  const handleSetCover = useCallback(
    async (photo: Photo) => {
      if (!album) return
      try {
        await updateAlbum(album.id, { coverPhoto: photo.thumbnailUrl || photo.originalUrl })
        showToast('success', `已将「${photo.name}」设为相册封面`)
      } catch (err) {
        showToast('error', err instanceof Error ? err.message : '更新封面失败')
      }
    },
    [album, updateAlbum, showToast]
  )

  const handleDeleteAlbum = async () => {
    if (!album) return
    await deleteAlbum(album.id)
    navigate('/')
  }

  if (albumsLoading || photosLoading) {
    return (
      <div className="page">
        <div className="detail-header skeleton-box" style={{ height: 112 }} />
        <div className="photo-grid" style={{ marginTop: 24 }}>
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="photo-card">
              <div className="photo-card__media skeleton-box" />
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (!album) {
    return (
      <div className="page">
        <EmptyState
          icon={<FolderX size={44} />}
          title="相册不存在或已被删除"
          description="请返回相册列表查看其他相册，或重新创建一个新相册。"
          actionLabel="返回相册列表"
          actionTo="/"
          secondaryLabel="创建相册"
          secondaryTo="/create"
        />
      </div>
    )
  }

  return (
    <div className="page">
      <div className="breadcrumb">
        <Link to="/" className="back-link">
          <ArrowLeft size={16} />
          <span>返回相册列表</span>
        </Link>
      </div>

      <section className="detail-header">
        <div className="detail-header__info">
          <h1 className="page-title">{album.title}</h1>
          {album.description && <p className="detail-header__desc">{album.description}</p>}
          <div className="detail-header__meta">
            <span>
              <Images size={14} />共 {photos.length} 张照片
            </span>
            <span>
              <Calendar size={14} />
              更新于 {formatDate(album.updatedAt)}
            </span>
          </div>
        </div>

        <div className="detail-header__actions">
          <Link to={`/upload?albumId=${encodeURIComponent(album.id)}`} className="btn btn--primary">
            <Upload size={16} />
            <span>上传到此相册</span>
          </Link>

          {confirmDeleteAlbum ? (
            <div className="inline-confirm inline-confirm--lg">
              <span>将连同照片一起删除：</span>
              <button
                type="button"
                className="btn btn--danger btn--sm"
                onClick={() => void handleDeleteAlbum()}
              >
                确认删除
              </button>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => setConfirmDeleteAlbum(false)}
              >
                取消
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="btn btn--ghost btn--danger-text"
              onClick={() => setConfirmDeleteAlbum(true)}
            >
              <Trash2 size={16} />
              <span>删除相册</span>
            </button>
          )}
        </div>
      </section>

      {photos.length === 0 ? (
        <EmptyState
          icon={<ImagePlus size={44} />}
          title="这个相册里还没有照片"
          description="支持拖拽或选择多张 JPG、PNG、GIF 照片（单张最大 5MB），系统会自动生成缩略图。"
          actionLabel="立即上传照片"
          actionTo={`/upload?albumId=${encodeURIComponent(album.id)}`}
        />
      ) : (
        <PhotoGrid
          photos={photos}
          coverPhotoUrl={album.coverPhoto}
          onSelect={(index) => setViewerIndex(index)}
          onDownload={handleDownload}
          onDelete={(photo) => void handleDeletePhoto(photo)}
          onSetCover={(photo) => void handleSetCover(photo)}
        />
      )}

      {viewerIndex !== null && (
        <PhotoViewer
          photos={photos}
          currentIndex={viewerIndex}
          coverPhotoUrl={album.coverPhoto}
          onClose={() => setViewerIndex(null)}
          onChangeIndex={setViewerIndex}
          onDownload={handleDownload}
          onDelete={(photo) => void handleDeletePhoto(photo)}
          onSetCover={(photo) => void handleSetCover(photo)}
        />
      )}
    </div>
  )
}
