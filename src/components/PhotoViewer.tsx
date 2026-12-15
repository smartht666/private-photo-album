import React, { useEffect, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Star,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { Photo } from '../types'
import { formatDate, formatFileSize } from '../utils/format'

export interface PhotoViewerProps {
  photos: Photo[]
  currentIndex: number
  coverPhotoUrl?: string | null
  onClose: () => void
  onChangeIndex: (nextIndex: number) => void
  onDownload: (photo: Photo) => void
  onDelete: (photo: Photo) => void
  onSetCover?: (photo: Photo) => void
}

export const PhotoViewer: React.FC<PhotoViewerProps> = ({
  photos,
  currentIndex,
  coverPhotoUrl,
  onClose,
  onChangeIndex,
  onDownload,
  onDelete,
  onSetCover,
}) => {
  const [zoomed, setZoomed] = useState(false)
  const photo = photos[currentIndex]

  useEffect(() => {
    setZoomed(false)
  }, [currentIndex])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      } else if (event.key === 'ArrowLeft' && currentIndex > 0) {
        onChangeIndex(currentIndex - 1)
      } else if (event.key === 'ArrowRight' && currentIndex < photos.length - 1) {
        onChangeIndex(currentIndex + 1)
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
    }
  }, [currentIndex, photos.length, onChangeIndex, onClose])

  if (!photo) return null

  const hasPrev = currentIndex > 0
  const hasNext = currentIndex < photos.length - 1
  const isCover =
    Boolean(coverPhotoUrl) &&
    (coverPhotoUrl === photo.thumbnailUrl || coverPhotoUrl === photo.originalUrl)

  return (
    <div
      className="viewer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`预览照片 ${photo.name}`}
      onClick={onClose}
    >
      <div className="viewer" onClick={(e) => e.stopPropagation()}>
        <header className="viewer__header">
          <div className="viewer__title-group">
            <h2 className="viewer__title" title={photo.name}>
              {photo.name}
            </h2>
            <span className="viewer__counter">
              {currentIndex + 1} / {photos.length}
            </span>
          </div>

          <div className="viewer__actions">
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => setZoomed((z) => !z)}
              aria-label={zoomed ? '还原缩放' : '放大查看'}
            >
              {zoomed ? <ZoomOut size={16} /> : <ZoomIn size={16} />}
              <span className="hide-sm">{zoomed ? '还原' : '放大'}</span>
            </button>
            {onSetCover && !isCover && (
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => onSetCover(photo)}
              >
                <Star size={16} />
                <span className="hide-sm">设为封面</span>
              </button>
            )}
            <button
              type="button"
              className="btn btn--primary btn--sm"
              onClick={() => onDownload(photo)}
            >
              <Download size={16} />
              <span>下载原图</span>
            </button>
            <button
              type="button"
              className="btn btn--danger btn--sm"
              onClick={() => onDelete(photo)}
              aria-label="删除此照片"
            >
              <Trash2 size={16} />
              <span className="hide-sm">删除</span>
            </button>
            <button
              type="button"
              className="icon-btn viewer__close"
              onClick={onClose}
              aria-label="关闭预览"
            >
              <X size={20} />
            </button>
          </div>
        </header>

        <div className="viewer__stage">
          {hasPrev && (
            <button
              type="button"
              className="viewer__nav viewer__nav--prev"
              onClick={() => onChangeIndex(currentIndex - 1)}
              aria-label="上一张"
            >
              <ChevronLeft size={28} />
            </button>
          )}

          <div className={`viewer__canvas ${zoomed ? 'viewer__canvas--zoomed' : ''}`}>
            <img
              src={photo.originalUrl}
              alt={photo.name}
              className="viewer__img"
              onClick={() => setZoomed((z) => !z)}
            />
          </div>

          {hasNext && (
            <button
              type="button"
              className="viewer__nav viewer__nav--next"
              onClick={() => onChangeIndex(currentIndex + 1)}
              aria-label="下一张"
            >
              <ChevronRight size={28} />
            </button>
          )}
        </div>

        <footer className="viewer__footer">
          <span>格式：{photo.type}</span>
          <span>大小：{formatFileSize(photo.size)}</span>
          <span>上传时间：{formatDate(photo.createdAt)}</span>
          <span className="hide-sm">快捷键：← / → 切换 · Esc 关闭</span>
        </footer>
      </div>
    </div>
  )
}
