// Reads pictures and text files chosen in the composer. Pictures are made
// smaller in the browser so they fit in the chat history. Nothing is uploaded
// anywhere until the message is sent to the gateway.

import { MAX_IMAGE_SIDE, MAX_TEXT_FILE_CHARS } from '../../shared/config'
import type { Attachment } from '../../shared/types'

export class AttachmentError extends Error {}

const TEXT_EXTENSIONS = new Set([
  'txt', 'text', 'md', 'markdown', 'csv', 'tsv', 'json', 'jsonl', 'xml', 'yaml', 'yml',
  'html', 'htm', 'css', 'js', 'jsx', 'ts', 'tsx', 'py', 'java', 'c', 'h', 'cpp', 'hpp',
  'cs', 'go', 'rs', 'rb', 'php', 'swift', 'kt', 'sh', 'bash', 'zsh', 'sql', 'log',
  'ini', 'toml', 'cfg', 'conf', 'env',
])

const newId = () => (crypto.randomUUID ? crypto.randomUUID() : `att-${Date.now()}-${Math.random().toString(36).slice(2)}`)

function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.')
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : ''
}

export function isTextFile(file: File): boolean {
  if (file.type.startsWith('text/')) return true
  if (file.type === 'application/json' || file.type === 'application/xml' || file.type === 'application/javascript') return true
  return TEXT_EXTENSIONS.has(extensionOf(file.name))
}

async function readImage(file: File): Promise<Attachment> {
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw new AttachmentError(`"${file.name}" could not be read as a picture.`)
  }
  try {
    const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(bitmap.width, bitmap.height))
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new AttachmentError('Your browser cannot prepare pictures.')
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, width, height)
    ctx.drawImage(bitmap, 0, 0, width, height)
    let data = canvas.toDataURL('image/jpeg', 0.82)
    for (const quality of [0.65, 0.5, 0.35]) {
      if (data.length <= 900_000) break
      data = canvas.toDataURL('image/jpeg', quality)
    }
    return { id: newId(), kind: 'image', name: file.name || 'picture', data }
  } finally {
    bitmap.close()
  }
}

export async function readAttachment(file: File): Promise<Attachment> {
  if (file.type.startsWith('image/')) return readImage(file)
  if (isTextFile(file)) {
    const raw = await file.text()
    const truncated = raw.length > MAX_TEXT_FILE_CHARS
    return {
      id: newId(),
      kind: 'text',
      name: file.name,
      data: truncated ? raw.slice(0, MAX_TEXT_FILE_CHARS) : raw,
      ...(truncated ? { truncated: true } : {}),
    }
  }
  throw new AttachmentError(`"${file.name}" is not a picture or a text file. PDF and Word files are not supported.`)
}
