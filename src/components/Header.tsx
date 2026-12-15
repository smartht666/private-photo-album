import React from 'react'
import { Link, NavLink } from 'react-router-dom'
import {
  Camera,
  FolderPlus,
  HardDrive,
  Images,
  Upload,
  AlertTriangle,
} from 'lucide-react'
import { useAlbumContext } from '../context/AlbumContext'
import { formatFileSize } from '../utils/format'

export const Header: React.FC = () => {
  const { storageInfo } = useAlbumContext()
  const usagePercent = Math.min(
    100,
    Math.round((storageInfo.usedBytes / storageInfo.warningLimitBytes) * 100)
  )

  return (
    <header className="app-header">
      <div className="app-header__inner container">
        <Link to="/" className="brand" aria-label="私人相册首页">
          <span className="brand__badge" aria-hidden="true">
            <Camera size={20} />
          </span>
          <span className="brand__text">
            <strong>私人相册</strong>
            <small>Private Gallery</small>
          </span>
        </Link>

        <nav className="main-nav" aria-label="主导航">
          <NavLink
            to="/"
            end
            className={({ isActive }) => `nav-link ${isActive ? 'nav-link--active' : ''}`}
          >
            <Images size={17} />
            <span>相册列表</span>
          </NavLink>
          <NavLink
            to="/upload"
            className={({ isActive }) => `nav-link ${isActive ? 'nav-link--active' : ''}`}
          >
            <Upload size={17} />
            <span>上传照片</span>
          </NavLink>
          <NavLink
            to="/create"
            className={({ isActive }) => `nav-link ${isActive ? 'nav-link--active' : ''}`}
          >
            <FolderPlus size={17} />
            <span>创建相册</span>
          </NavLink>
        </nav>

        <div
          className={`storage-pill ${
            storageInfo.isOverLimit
              ? 'storage-pill--danger'
              : storageInfo.isNearLimit
              ? 'storage-pill--warn'
              : ''
          }`}
          title={`已使用 ${formatFileSize(storageInfo.usedBytes)} / 建议基准 ${formatFileSize(
            storageInfo.warningLimitBytes
          )}（存储引擎：${storageInfo.backend === 'indexeddb' ? 'IndexedDB' : 'localStorage'}）`}
        >
          {storageInfo.isOverLimit || storageInfo.isNearLimit ? (
            <AlertTriangle size={15} />
          ) : (
            <HardDrive size={15} />
          )}
          <div className="storage-pill__meta">
            <span className="storage-pill__label">
              {formatFileSize(storageInfo.usedBytes)} / 5 MB
            </span>
            <span className="storage-pill__bar" aria-hidden="true">
              <span
                className="storage-pill__fill"
                style={{ width: `${usagePercent}%` }}
              />
            </span>
          </div>
        </div>
      </div>
    </header>
  )
}
