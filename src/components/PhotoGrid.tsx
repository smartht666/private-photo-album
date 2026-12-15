import React, { useEffect, useRef, useState } from 'react'
import { Download, Eye, Star, Trash2 } from 'lucide-react'
import { Photo } from '../types'
import { formatFileSize } from '../utils/format'

export interface PhotoGridProps {
  photos: Photo[]
  coverPhotoUrl?: string | null
  onSelect: (index: number) => void
  onDownload: (photo: Photo) => void
  onDelete: (photo: Photo) => void
  onSetCover?: (photo: Photo) => void
}

interface LazyPhotoCardProps {
  photo: Photo
  index: number
  isCover: boolean
  onSelect: (index: number) => void
  onDownload: (photo: Photo) => void
  onDelete: (photo: Photo) => void
  onSetCover?: (photo: Photo) => void
}

const LazyPhotoCard: React.FC<LazyPhotoCardProps> = ({
  photo,
  index,
  isCover,
  onSelect,
  onDownload,
  onDelete,
  onSetCover,
}) => {
  const cardRef = useRef<HTMLDivElement | null>(null)
  const [inView, setInView] = useState(
    () => typeof IntersectionObserver === 'undefined' || index < 8
  )
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    if (inView) return
    const element = cardRef.current
    if (!element || typeof IntersectionObserver === 'undefined') {
      setInView(true)
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true)
          observer.disconnect()
        }
      },
      { rootMargin: '160px' }
    )

    observer.observe(element)
    return () => observer.disconnect()
  }, [inView])

  return (
    <div ref={cardRef} className="photo-card">
      <button
        type="button"
        className="photo-card__trigger"
        onClick={() => onSelect(index)}
        aria-label={`预览照片 ${photo.name}`}
      >
        <div className="photo-card__media">
          {(!inView || !loaded) && <div className="photo-card__skeleton skeleton-box" />}
          {inView && (
            <img
              src={photo.thumbnailUrl || photo.originalUrl}
              alt={photo.name}
              loading="lazy"
              decoding="async"
              onLoad={() => setLoaded(true)}
              className={`photo-card__img ${loaded ? 'photo-card__img--loaded' : ''}`}
            />
          )}
          {isCover && <span className="photo-card__badge">封面</span>}
          <div className="photo-card__hover-hint" aria-hidden="true">
            <Eye size={20} />
            <span>预览原图</span>
          </div>
        </div>
      </button>

      <div className="photo-card__bar">
        <div className="photo-card__info">
          <span className="photo-card__name" title={photo.name}>
            {photo.name}
          </span>
          <span className="photo-card__size">{formatFileSize(photo.size)}</span>
        </div>

        <div className="photo-card__ops">
          {onSetCover && !isCover && (
            <button
              type="button"
              className="icon-btn"
              title="设为相册封面"
              aria-label={`将 ${photo.name} 设为封面`}
              onClick={() => onSetCover(photo)}
            >
              <Star size={14} />
            </button>
          )}
          <button
            type="button"
            className="icon-btn"
            title="下载原图"
            aria-label={`下载照片 ${photo.name}`}
            onClick={() => onDownload(photo)}
          >
            <Download size={14} />
          </button>
          <button
            type="button"
            className="icon-btn icon-btn--danger"
            title="删除照片"
            aria-label={`删除照片 ${photo.name}`}
            onClick={() => onDelete(photo)}
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>
    </div>
  )
}

export const PhotoGrid: React.FC<PhotoGridProps> = ({
  photos,
  coverPhotoUrl,
  onSelect,
  onDownload,
  onDelete,
  onSetCover,
}) => {
  return (
    <div className="photo-grid" role="list" aria-label="照片列表">
      {photos.map((photo, index) => (
        <div key={photo.id} role="listitem">
          <LazyPhotoCard
            photo={photo}
            index={index}
            isCover={
              Boolean(coverPhotoUrl) &&
              (coverPhotoUrl === photo.thumbnailUrl || coverPhotoUrl === photo.originalUrl)
            }
            onSelect={onSelect}
            onDownload={onDownload}
            onDelete={onDelete}
            onSetCover={onSetCover}
          />
        </div>
      ))}
    </div>
  )
}
