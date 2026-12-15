import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, FolderPlus } from 'lucide-react'
import { useAlbumContext } from '../context/AlbumContext'

const TITLE_MAX_LEN = 50
const DESC_MAX_LEN = 200

interface FormErrors {
  title?: string
  description?: string
  submit?: string
}

export const CreateAlbum: React.FC = () => {
  const navigate = useNavigate()
  const { albums, createAlbum } = useAlbumContext()

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [errors, setErrors] = useState<FormErrors>({})
  const [submitting, setSubmitting] = useState(false)

  const validate = (nextTitle: string, nextDesc: string): FormErrors => {
    const nextErrors: FormErrors = {}
    const trimmedTitle = nextTitle.trim()
    const trimmedDesc = nextDesc.trim()

    if (!trimmedTitle) {
      nextErrors.title = '请输入相册名称'
    } else if (trimmedTitle.length > TITLE_MAX_LEN) {
      nextErrors.title = `相册名称不能超过 ${TITLE_MAX_LEN} 个字符`
    } else if (
      albums.some((album) => album.title.toLowerCase() === trimmedTitle.toLowerCase())
    ) {
      nextErrors.title = '已存在同名相册，请换一个名称'
    }

    if (trimmedDesc.length > DESC_MAX_LEN) {
      nextErrors.description = `相册描述不能超过 ${DESC_MAX_LEN} 个字符`
    }

    return nextErrors
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const formErrors = validate(title, description)
    setErrors(formErrors)

    if (Object.keys(formErrors).length > 0) return

    setSubmitting(true)
    try {
      const created = await createAlbum({ title, description })
      navigate(`/albums/${created.id}`)
    } catch (err) {
      setErrors({
        submit: err instanceof Error ? err.message : '创建相册失败，请重试',
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="page page--narrow">
      <div className="breadcrumb">
        <Link to="/" className="back-link">
          <ArrowLeft size={16} />
          <span>返回相册列表</span>
        </Link>
      </div>

      <div className="page-hero">
        <div>
          <h1 className="page-title">创建分类相册</h1>
          <p className="page-subtitle">为你的旅行、生活或灵感建立专属本地相册</p>
        </div>
      </div>

      <form className="panel form" onSubmit={(e) => void handleSubmit(e)} noValidate>
        <div className="form-group">
          <div className="form-label-row">
            <label htmlFor="album-title" className="form-label">
              相册名称 <span className="required">*</span>
            </label>
            <span className="char-count">
              {title.trim().length} / {TITLE_MAX_LEN}
            </span>
          </div>
          <input
            id="album-title"
            type="text"
            className={`form-control ${errors.title ? 'form-control--error' : ''}`}
            placeholder="例如：2026 夏日旅行、猫咪日常..."
            value={title}
            maxLength={TITLE_MAX_LEN + 10}
            aria-invalid={Boolean(errors.title)}
            aria-describedby={errors.title ? 'album-title-error' : undefined}
            onChange={(e) => {
              const val = e.target.value
              setTitle(val)
              if (errors.title) {
                setErrors((prev) => ({ ...prev, title: validate(val, description).title }))
              }
            }}
            autoFocus
          />
          {errors.title && (
            <p id="album-title-error" className="field-error" role="alert">
              {errors.title}
            </p>
          )}
        </div>

        <div className="form-group">
          <div className="form-label-row">
            <label htmlFor="album-description" className="form-label">
              相册描述（可选）
            </label>
            <span className="char-count">
              {description.trim().length} / {DESC_MAX_LEN}
            </span>
          </div>
          <textarea
            id="album-description"
            rows={4}
            className={`form-control form-textarea ${
              errors.description ? 'form-control--error' : ''
            }`}
            placeholder="写一点关于这组照片的回忆或分类说明..."
            value={description}
            aria-invalid={Boolean(errors.description)}
            aria-describedby={errors.description ? 'album-desc-error' : undefined}
            onChange={(e) => {
              const val = e.target.value
              setDescription(val)
              if (errors.description) {
                setErrors((prev) => ({ ...prev, description: validate(title, val).description }))
              }
            }}
          />
          {errors.description && (
            <p id="album-desc-error" className="field-error" role="alert">
              {errors.description}
            </p>
          )}
        </div>

        {errors.submit && (
          <div className="alert alert--danger" role="alert">
            <span>{errors.submit}</span>
          </div>
        )}

        <div className="form-actions">
          <Link to="/" className="btn btn--ghost">
            取消
          </Link>
          <button type="submit" className="btn btn--primary" disabled={submitting}>
            <FolderPlus size={16} />
            <span>{submitting ? '创建中...' : '创建相册'}</span>
          </button>
        </div>
      </form>
    </div>
  )
}
