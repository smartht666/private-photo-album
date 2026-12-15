import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  CheckCircle2,
  FolderPlus,
  HardDrive,
  Image as ImageIcon,
  Upload,
  X,
} from 'lucide-react'
import { useAlbumContext } from '../context/AlbumContext'
import {
  LOCAL_STORAGE_WARNING_BYTES,
  MAX_FILE_SIZE_BYTES,
  ValidationError,
} from '../types'
import { StorageQuotaError } from '../services/storage'
import { formatFileSize } from '../utils/format'
import { processPhotoFiles, validateImageFiles } from '../utils/image'
import { EmptyState } from './EmptyState'

interface QueuedFile {
  id: string
  file: File
  previewUrl: string
}

export const UploadPhoto: React.FC = () => {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { albums, storageInfo, addPhotosToAlbum, showToast } = useAlbumContext()

  const preselectedAlbumId = searchParams.get('albumId') || ''
  const [selectedAlbumId, setSelectedAlbumId] = useState(preselectedAlbumId)
  const [queuedFiles, setQueuedFiles] = useState<QueuedFile[]>([])
  const [validationErrors, setValidationErrors] = useState<ValidationError[]>([])
  const [isDragging, setIsDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState({ completed: 0, total: 0, fileName: '' })

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const previewUrlsRef = useRef<string[]>([])

  useEffect(() => {
    if (albums.length === 0) return
    const validPreselect = albums.some((a) => a.id === preselectedAlbumId)
    if (validPreselect) {
      setSelectedAlbumId(preselectedAlbumId)
    } else if (!selectedAlbumId || !albums.some((a) => a.id === selectedAlbumId)) {
      setSelectedAlbumId(albums[0].id)
    }
  }, [albums, preselectedAlbumId, selectedAlbumId])

  useEffect(() => {
    return () => {
      for (const url of previewUrlsRef.current) {
        URL.revokeObjectURL(url)
      }
    }
  }, [])

  const queuedTotalBytes = useMemo(
    () => queuedFiles.reduce((sum, item) => sum + item.file.size, 0),
    [queuedFiles]
  )

  const projectedBytes = storageInfo.usedBytes + queuedTotalBytes
  const willExceedWarningLimit = projectedBytes > LOCAL_STORAGE_WARNING_BYTES

  const enqueueFiles = (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList)
    if (incoming.length === 0) return

    const { validFiles, errors } = validateImageFiles(incoming)
    setValidationErrors(errors)

    if (validFiles.length > 0) {
      const nextItems: QueuedFile[] = validFiles.map((file) => {
        const previewUrl =
          typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : ''
        if (previewUrl) {
          previewUrlsRef.current.push(previewUrl)
        }
        return {
          id: `${file.name}_${file.size}_${file.lastModified}_${Math.random().toString(36).slice(2, 7)}`,
          file,
          previewUrl,
        }
      })
      setQueuedFiles((prev) => [...prev, ...nextItems])
    }
  }

  const handleRemoveQueued = (id: string) => {
    setQueuedFiles((prev) => {
      const target = prev.find((item) => item.id === id)
      if (target?.previewUrl) {
        URL.revokeObjectURL(target.previewUrl)
        previewUrlsRef.current = previewUrlsRef.current.filter((u) => u !== target.previewUrl)
      }
      return prev.filter((item) => item.id !== id)
    })
  }

  const handleClearQueue = () => {
    for (const item of queuedFiles) {
      if (item.previewUrl) URL.revokeObjectURL(item.previewUrl)
    }
    previewUrlsRef.current = []
    setQueuedFiles([])
    setValidationErrors([])
  }

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
    if (uploading) return
    enqueueFiles(e.dataTransfer.files)
  }

  const handleUpload = async () => {
    if (!selectedAlbumId) {
      showToast('warning', '请先选择目标相册')
      return
    }
    if (queuedFiles.length === 0) {
      showToast('warning', '请先选择至少一张照片')
      return
    }

    setUploading(true)
    setProgress({ completed: 0, total: queuedFiles.length, fileName: '' })

    try {
      const processed = await processPhotoFiles(
        queuedFiles.map((q) => q.file),
        (completed, total, fileName) => {
          setProgress({ completed, total, fileName })
        }
      )

      await addPhotosToAlbum(selectedAlbumId, processed)
      handleClearQueue()
      showToast('success', `成功上传 ${processed.length} 张照片`)
      navigate(`/albums/${selectedAlbumId}`)
    } catch (err) {
      if (err instanceof StorageQuotaError) {
        showToast('error', err.message)
      } else {
        showToast('error', err instanceof Error ? err.message : '上传照片失败，请重试')
      }
    } finally {
      setUploading(false)
    }
  }

  if (albums.length === 0) {
    return (
      <div className="page page--narrow">
        <div className="page-hero">
          <div>
            <h1 className="page-title">上传照片</h1>
            <p className="page-subtitle">先创建一个相册，再把照片分类上传进去</p>
          </div>
        </div>
        <EmptyState
          icon={<FolderPlus size={44} />}
          title="当前还没有相册"
          description="照片需要归类到相册中管理，请先创建一个相册。"
          actionLabel="去创建相册"
          actionTo="/create"
        />
      </div>
    )
  }

  return (
    <div className="page page--narrow">
      <div className="page-hero">
        <div>
          <h1 className="page-title">上传照片</h1>
          <p className="page-subtitle">
            支持多文件拖拽或点击选择 · 格式：JPG / PNG / GIF · 单张最大{' '}
            {formatFileSize(MAX_FILE_SIZE_BYTES)}
          </p>
        </div>
      </div>

      <div className="alert alert--info" role="note">
        <HardDrive size={18} />
        <div>
          <strong>本地存储容量提示（5MB 提醒阈值）</strong>
          <p>
            当前已使用 {formatFileSize(storageInfo.usedBytes)}，本次待上传{' '}
            {formatFileSize(queuedTotalBytes)}。浏览器本地存储对单站数据有容量限制（localStorage
            约 5MB，当前优先使用{' '}
            {storageInfo.backend === 'indexeddb' ? 'IndexedDB' : 'localStorage'}
            ），请合理控制照片体积并及时下载备份重要原图。
          </p>
        </div>
      </div>

      {willExceedWarningLimit && (
        <div className="alert alert--warning" role="alert">
          <AlertTriangle size={18} />
          <div>
            <strong>预计总占用将超过 5MB（约 {formatFileSize(projectedBytes)}）</strong>
            <p>
              照片将以 base64 保存在本地，同时生成缩略图以优化加载。如果浏览器提示空间不足，请减少单次上传数量或清理旧照片。
            </p>
          </div>
        </div>
      )}

      <div className="panel">
        <div className="form-group">
          <label htmlFor="target-album" className="form-label">
            选择目标相册 <span className="required">*</span>
          </label>
          <div className="album-select-row">
            <select
              id="target-album"
              className="form-control"
              value={selectedAlbumId}
              onChange={(e) => setSelectedAlbumId(e.target.value)}
              disabled={uploading}
            >
              {albums.map((album) => (
                <option key={album.id} value={album.id}>
                  {album.title}（{album.photoCount} 张）
                </option>
              ))}
            </select>
            <Link to="/create" className="btn btn--ghost">
              <FolderPlus size={16} />
              <span>新建相册</span>
            </Link>
          </div>
        </div>

        <div
          className={`dropzone ${isDragging ? 'dropzone--active' : ''} ${
            uploading ? 'dropzone--disabled' : ''
          }`}
          role="button"
          tabIndex={0}
          aria-label="拖拽照片到此处或点击选择照片"
          onClick={() => !uploading && fileInputRef.current?.click()}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === ' ') && !uploading) {
              e.preventDefault()
              fileInputRef.current?.click()
            }
          }}
          onDragOver={(e) => {
            e.preventDefault()
            if (!uploading) setIsDragging(true)
          }}
          onDragLeave={(e) => {
            e.preventDefault()
            setIsDragging(false)
          }}
          onDrop={handleDrop}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".jpg,.jpeg,.png,.gif,image/jpeg,image/png,image/gif"
            multiple
            className="sr-only"
            aria-label="选择照片文件"
            disabled={uploading}
            onChange={(e) => {
              if (e.target.files) {
                enqueueFiles(e.target.files)
              }
              e.target.value = ''
            }}
          />
          <div className="dropzone__icon" aria-hidden="true">
            <Upload size={32} />
          </div>
          <p className="dropzone__title">
            {isDragging ? '松开鼠标即可添加照片' : '将照片拖拽到此处，或点击选择文件'}
          </p>
          <p className="dropzone__hint">
            支持多选批量上传 · JPG / PNG / GIF · 单张不超过 5MB · 自动生成缩略图
          </p>
        </div>

        {validationErrors.length > 0 && (
          <div className="alert alert--danger" role="alert">
            <AlertTriangle size={18} />
            <div>
              <strong>以下文件未通过校验，已自动跳过：</strong>
              <ul className="error-list">
                {validationErrors.map((item, idx) => (
                  <li key={`${item.fileName}_${idx}`}>
                    <code>{item.fileName}</code>：{item.reason}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {queuedFiles.length > 0 && (
          <div className="upload-queue">
            <div className="upload-queue__header">
              <span>
                待上传照片（{queuedFiles.length} 张 · 共 {formatFileSize(queuedTotalBytes)}）
              </span>
              {!uploading && (
                <button type="button" className="btn btn--ghost btn--xs" onClick={handleClearQueue}>
                  清空列表
                </button>
              )}
            </div>

            <ul className="upload-queue__grid">
              {queuedFiles.map((item) => (
                <li key={item.id} className="queue-item">
                  <div className="queue-item__thumb">
                    {item.previewUrl ? (
                      <img src={item.previewUrl} alt={item.file.name} />
                    ) : (
                      <ImageIcon size={24} />
                    )}
                  </div>
                  <div className="queue-item__meta">
                    <span className="queue-item__name" title={item.file.name}>
                      {item.file.name}
                    </span>
                    <span className="queue-item__size">{formatFileSize(item.file.size)}</span>
                  </div>
                  {!uploading && (
                    <button
                      type="button"
                      className="icon-btn queue-item__remove"
                      aria-label={`移除 ${item.file.name}`}
                      onClick={() => handleRemoveQueued(item.id)}
                    >
                      <X size={14} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {uploading && (
          <div className="upload-progress" role="status" aria-live="polite">
            <div className="upload-progress__row">
              <span>正在处理并生成缩略图：{progress.fileName || '准备中...'}</span>
              <span>
                {progress.completed} / {progress.total}
              </span>
            </div>
            <div className="progress-track">
              <div
                className="progress-track__fill"
                style={{
                  width: `${
                    progress.total > 0 ? Math.round((progress.completed / progress.total) * 100) : 0
                  }%`,
                }}
              />
            </div>
          </div>
        )}

        <div className="form-actions">
          <Link to="/" className="btn btn--ghost">
            取消
          </Link>
          <button
            type="button"
            className="btn btn--primary"
            disabled={uploading || queuedFiles.length === 0 || !selectedAlbumId}
            onClick={() => void handleUpload()}
          >
            <CheckCircle2 size={16} />
            <span>
              {uploading
                ? `上传中 (${progress.completed}/${progress.total})...`
                : `开始上传${queuedFiles.length > 0 ? ` (${queuedFiles.length} 张)` : ''}`}
            </span>
          </button>
        </div>
      </div>
    </div>
  )
}
