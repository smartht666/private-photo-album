import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AlbumProvider } from '../context/AlbumContext'
import { AppRoutes } from '../App'
import { PhotoViewer } from '../components/PhotoViewer'
import { addPhotos, createAlbum, resetDatabaseConnectionForTests } from '../services/storage'
import { MAX_FILE_SIZE_BYTES, Photo } from '../types'

async function clearDb(): Promise<void> {
  resetDatabaseConnectionForTests()
  await new Promise<void>((resolve) => {
    const req = indexedDB.deleteDatabase('private-photo-album-db')
    req.onsuccess = () => resolve()
    req.onerror = () => resolve()
    req.onblocked = () => resolve()
  })
}

function renderApp(initialEntries: string[] = ['/']) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <AlbumProvider>
        <AppRoutes />
      </AlbumProvider>
    </MemoryRouter>
  )
}

describe('Private Photo Album UI flows', () => {
  beforeEach(async () => {
    await clearDb()
  })

  it('shows empty state on home page when no albums exist', async () => {
    renderApp(['/'])
    expect(await screen.findByText('还没有任何相册')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '创建第一个相册' })).toBeInTheDocument()
  })

  it('validates CreateAlbum form and creates a new album', async () => {
    const user = userEvent.setup()
    renderApp(['/create'])

    await user.click(screen.getByRole('button', { name: /创建相册/ }))
    expect(await screen.findByText('请输入相册名称')).toBeInTheDocument()

    await user.type(screen.getByLabelText(/相册名称/), '东京夜景')
    await user.type(screen.getByLabelText(/相册描述/), '2026 秋季街头摄影')
    await user.click(screen.getByRole('button', { name: /创建相册/ }))

    expect(await screen.findByRole('heading', { name: '东京夜景' })).toBeInTheDocument()
    expect(screen.getByText('这个相册里还没有照片')).toBeInTheDocument()
  })

  it('displays 5MB storage tip and rejects invalid/oversized files on UploadPhoto', async () => {
    await createAlbum({ title: '日常随拍', description: '' })
    renderApp(['/upload'])

    expect(await screen.findByText(/本地存储容量提示（5MB 提醒阈值）/)).toBeInTheDocument()

    const input = screen.getByLabelText('选择照片文件') as HTMLInputElement
    const invalidFile = new File(['hello'], 'notes.txt', { type: 'text/plain' })
    const bigFile = new File(['x'], 'oversize.jpg', { type: 'image/jpeg' })
    Object.defineProperty(bigFile, 'size', { value: MAX_FILE_SIZE_BYTES + 1024 })
    const validFile = new File(['img'], 'valid.png', { type: 'image/png' })

    fireEvent.change(input, {
      target: { files: [invalidFile, bigFile, validFile] },
    })

    await waitFor(() => {
      expect(screen.getByText(/以下文件未通过校验/)).toBeInTheDocument()
    })
    expect(screen.getByText('notes.txt')).toBeInTheDocument()
    expect(screen.getByText('oversize.jpg')).toBeInTheDocument()
    expect(screen.getByText('valid.png')).toBeInTheDocument()
  })

  it('supports keyboard navigation, download, and close in PhotoViewer', async () => {
    const user = userEvent.setup()
    const photos: Photo[] = [
      {
        id: 'p1',
        albumId: 'a1',
        originalUrl: 'data:image/png;base64,iVBORw0KGgo=',
        thumbnailUrl: 'data:image/png;base64,iVBORw0KGgo=',
        name: 'first.png',
        size: 1200,
        type: 'image/png',
        createdAt: '2026-12-15T06:00:00.000Z',
      },
      {
        id: 'p2',
        albumId: 'a1',
        originalUrl: 'data:image/jpeg;base64,/9j/4AAQ',
        thumbnailUrl: 'data:image/jpeg;base64,/9j/4AAQ',
        name: 'second.jpg',
        size: 2400,
        type: 'image/jpeg',
        createdAt: '2026-12-15T06:05:00.000Z',
      },
    ]

    const onClose = vi.fn()
    const onChangeIndex = vi.fn()
    const onDownload = vi.fn()
    const onDelete = vi.fn()

    render(
      <PhotoViewer
        photos={photos}
        currentIndex={0}
        onClose={onClose}
        onChangeIndex={onChangeIndex}
        onDownload={onDownload}
        onDelete={onDelete}
      />
    )

    expect(screen.getByText('first.png')).toBeInTheDocument()
    expect(screen.getByText('1 / 2')).toBeInTheDocument()

    fireEvent.keyDown(document, { key: 'ArrowRight' })
    expect(onChangeIndex).toHaveBeenCalledWith(1)

    await user.click(screen.getByRole('button', { name: /下载原图/ }))
    expect(onDownload).toHaveBeenCalledWith(photos[0])

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('opens PhotoViewer from AlbumDetail and allows deleting a photo', async () => {
    const album = await createAlbum({ title: '海边日落', description: '精选照片' })
    await addPhotos(album.id, [
      {
        originalUrl: 'data:image/png;base64,iVBORw0KGgo=',
        thumbnailUrl: 'data:image/png;base64,iVBORw0KGgo=',
        name: 'sunset.png',
        size: 1024,
        type: 'image/png',
      },
    ])

    const user = userEvent.setup()
    renderApp([`/albums/${album.id}`])

    expect(await screen.findByRole('heading', { name: '海边日落' })).toBeInTheDocument()
    const previewBtn = await screen.findByRole('button', { name: '预览照片 sunset.png' })
    await user.click(previewBtn)

    expect(await screen.findByRole('dialog', { name: '预览照片 sunset.png' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '关闭预览' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '删除照片 sunset.png' }))
    expect(await screen.findByText('这个相册里还没有照片')).toBeInTheDocument()
  })
})
