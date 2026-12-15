import { describe, expect, it, vi } from 'vitest'
import { MAX_FILE_SIZE_BYTES } from '../types'
import { estimateBase64Bytes, formatFileSize } from '../utils/format'
import {
  base64ToBlob,
  downloadPhoto,
  validateImageFile,
  validateImageFiles,
} from '../utils/image'

function makeFile(name: string, size: number, type: string): File {
  const file = new File(['x'], name, { type })
  Object.defineProperty(file, 'size', { value: size })
  return file
}

describe('format utilities', () => {
  it('formats byte sizes cleanly', () => {
    expect(formatFileSize(0)).toBe('0 B')
    expect(formatFileSize(512)).toBe('512 B')
    expect(formatFileSize(2048)).toBe('2.0 KB')
    expect(formatFileSize(5 * 1024 * 1024)).toBe('5.00 MB')
  })

  it('estimates decoded byte length from base64 data URLs', () => {
    const dataUrl = 'data:text/plain;base64,SGVsbG8=' // "Hello" -> 5 bytes
    expect(estimateBase64Bytes(dataUrl)).toBe(5)
  })
})

describe('image validation', () => {
  it('accepts JPG, PNG, and GIF files up to 5MB', () => {
    expect(validateImageFile(makeFile('a.jpg', 1024, 'image/jpeg')).valid).toBe(true)
    expect(validateImageFile(makeFile('b.png', 2048, 'image/png')).valid).toBe(true)
    expect(validateImageFile(makeFile('c.gif', MAX_FILE_SIZE_BYTES, 'image/gif')).valid).toBe(true)
  })

  it('rejects unsupported file formats', () => {
    const res = validateImageFile(makeFile('doc.pdf', 1024, 'application/pdf'))
    expect(res.valid).toBe(false)
    expect(res.error).toContain('JPG、PNG、GIF')
  })

  it('rejects files larger than 5MB', () => {
    const res = validateImageFile(makeFile('huge.jpg', MAX_FILE_SIZE_BYTES + 1, 'image/jpeg'))
    expect(res.valid).toBe(false)
    expect(res.error).toContain('5MB')
  })

  it('rejects empty files', () => {
    const res = validateImageFile(makeFile('empty.png', 0, 'image/png'))
    expect(res.valid).toBe(false)
    expect(res.error).toContain('为空')
  })

  it('separates valid and invalid files during multi-file upload', () => {
    const files = [
      makeFile('ok1.jpg', 1000, 'image/jpeg'),
      makeFile('bad.webp', 1000, 'image/webp'),
      makeFile('too-big.png', MAX_FILE_SIZE_BYTES + 100, 'image/png'),
      makeFile('ok2.gif', 500, 'image/gif'),
    ]
    const { validFiles, errors } = validateImageFiles(files)
    expect(validFiles.map((f) => f.name)).toEqual(['ok1.jpg', 'ok2.gif'])
    expect(errors).toHaveLength(2)
    expect(errors[0].fileName).toBe('bad.webp')
    expect(errors[1].fileName).toBe('too-big.png')
  })
})

describe('base64ToBlob and downloadPhoto', () => {
  it('converts a base64 data URL into a Blob with matching MIME type', () => {
    const blob = base64ToBlob('data:image/png;base64,iVBORw0KGgo=')
    expect(blob).toBeInstanceOf(Blob)
    expect(blob.type).toBe('image/png')
    expect(blob.size).toBeGreaterThan(0)
  })

  it('creates and clicks an anchor link to download a photo', () => {
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    downloadPhoto('data:image/jpeg;base64,/9j/4AAQ', 'sunset.jpg', 'image/jpeg')
    expect(clickSpy).toHaveBeenCalledTimes(1)
    clickSpy.mockRestore()
  })
})
