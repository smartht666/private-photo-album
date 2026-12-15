import React, { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  Calendar,
  FolderPlus,
  Image as ImageIcon,
  Images,
  Search,
  Trash2,
  Upload,
} from 'lucide-react'
import { useAlbumContext } from '../context/AlbumContext'
import { formatDate, formatFileSize } from '../utils/format'
import { EmptyState } from './EmptyState'

export const AlbumList: React.FC = () => {
  const { albums, loading, storageInfo, deleteAlbum } = useAlbumContext()
  const [query, setQuery] = useState('')
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)

  const filteredAlbums = useMemo(() => {
    const keyword = query.trim().toLowerCase()
    if (!keyword) return albums
    return albums.filter(
      (album) =>
        album.title.toLowerCase().includes(keyword) ||
        album.description.toLowerCase().includes(keyword)
    )
  }, [albums, query])

  const handleConfirmDelete = async (e: React.MouseEvent, albumId: string) => {
    e.preventDefault()
    e.stopPropagation()
    await deleteAlbum(albumId)
    setConfirmDeleteId(null)
  }

  return (
    <div className="page">
      <div className="page-hero">
        <div>
          <h1 className="page-title">我的相册</h1>
          <p className="page-subtitle">
            所有照片均安全保存在本地浏览器中 · 共 {storageInfo.albumCount} 个相册，
            {storageInfo.photoCount} 张照片
          </p>
        </div>
        <div className="page-hero__actions">
          <Link to="/upload" className="btn btn--secondary">
            <Upload size={16} />
            <span>上传照片</span>
          </Link>
          <Link to="/create" className="btn btn--primary">
            <FolderPlus size={16} />
            <span>新建相册</span>
          </Link>
        </div>
      </div>

      {(storageInfo.isNearLimit || storageInfo.isOverLimit) && (
        <div
          className={`alert ${storageInfo.isOverLimit ? 'alert--danger' : 'alert--warning'}`}
          role="alert"
        >
          <AlertTriangle size={18} />
          <div>
            <strong>
              {storageInfo.isOverLimit
                ? '本地存储已超过 5MB 建议上限'
                : '本地存储即将接近 5MB 建议上限'}
            </strong>
            <p>
              当前已占用 {formatFileSize(storageInfo.usedBytes)}（
              {storageInfo.backend === 'indexeddb'
                ? 'IndexedDB 可继续存储，但建议定期下载备份或清理大体积原图'
                : 'localStorage 存在 5MB 容量上限，继续上传可能失败，请先清理部分照片'}
              ）。
            </p>
          </div>
        </div>
      )}

      {albums.length > 0 && (
        <div className="toolbar">
          <div className="search-box">
            <Search size={16} className="search-box__icon" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索相册名称或描述..."
              aria-label="搜索相册"
              className="search-box__input"
            />
          </div>
          <span className="toolbar__meta">
            显示 {filteredAlbums.length} / {albums.length} 个相册
          </span>
        </div>
      )}

      {loading ? (
        <div className="album-grid" aria-label="加载中">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="album-card album-card--skeleton">
              <div className="album-card__cover skeleton-box" />
              <div className="album-card__body">
                <div className="skeleton-line skeleton-line--lg" />
                <div className="skeleton-line skeleton-line--sm" />
              </div>
            </div>
          ))}
        </div>
      ) : albums.length === 0 ? (
        <EmptyState
          icon={<Images size={44} />}
          title="还没有任何相册"
          description="创建你的第一个分类相册，开始整理并私密珍藏照片吧。"
          actionLabel="创建第一个相册"
          actionTo="/create"
        />
      ) : filteredAlbums.length === 0 ? (
        <EmptyState
          icon={<Search size={40} />}
          title="未找到匹配的相册"
          description={`没有找到包含「${query.trim()}」的相册，换个关键词试试。`}
          actionLabel="清除搜索"
          onAction={() => setQuery('')}
        />
      ) : (
        <div className="album-grid">
          {filteredAlbums.map((album) => {
            const isDeleting = confirmDeleteId === album.id
            return (
              <article key={album.id} className="album-card">
                <Link to={`/albums/${album.id}`} className="album-card__link">
                  <div className="album-card__cover">
                    {album.coverPhoto ? (
                      <img
                        src={album.coverPhoto}
                        alt={album.title}
                        loading="lazy"
                        className="album-card__img"
                      />
                    ) : (
                      <div className="album-card__placeholder">
                        <ImageIcon size={34} />
                        <span>暂无封面</span>
                      </div>
                    )}
                    <span className="album-card__count">{album.photoCount} 张</span>
                  </div>

                  <div className="album-card__body">
                    <h2 className="album-card__title" title={album.title}>
                      {album.title}
                    </h2>
                    <p className="album-card__desc">
                      {album.description || '暂无相册描述'}
                    </p>
                    <div className="album-card__footer">
                      <span className="album-card__date">
                        <Calendar size={13} />
                        {formatDate(album.updatedAt)}
                      </span>
                    </div>
                  </div>
                </Link>

                <div className="album-card__actions">
                  {isDeleting ? (
                    <div className="inline-confirm">
                      <span>确认删除？</span>
                      <button
                        type="button"
                        className="btn btn--danger btn--xs"
                        onClick={(e) => void handleConfirmDelete(e, album.id)}
                      >
                        删除
                      </button>
                      <button
                        type="button"
                        className="btn btn--ghost btn--xs"
                        onClick={(e) => {
                          e.preventDefault()
                          e.stopPropagation()
                          setConfirmDeleteId(null)
                        }}
                      >
                        取消
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="icon-btn icon-btn--danger"
                      title="删除相册"
                      aria-label={`删除相册 ${album.title}`}
                      onClick={(e) => {
                        e.preventDefault()
                        e.stopPropagation()
                        setConfirmDeleteId(album.id)
                      }}
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
