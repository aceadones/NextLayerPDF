import { getDocument } from 'pdfjs-dist'
import { createPageRefs, type PageRef } from '../types/page-ref'
import './pdf-setup'

export async function readFileAsBytes(file: File): Promise<Uint8Array> {
  const buffer = await file.arrayBuffer()
  return new Uint8Array(buffer)
}

function formatOpenError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error)
  const lower = message.toLowerCase()

  if (lower.includes('password') || lower.includes('encrypted')) {
    return 'This PDF is password-protected. Unlock it in Preview or Acrobat, then try again.'
  }
  if (lower.includes('invalid pdf') || lower.includes('corrupt')) {
    return 'That file does not look like a valid PDF.'
  }
  if (lower.includes('worker') || lower.includes('fetch')) {
    return 'PDF viewer failed to start. Refresh the page and try again.'
  }

  return 'Could not open PDF. The file may be corrupt, encrypted, or unsupported.'
}

export async function bytesToPageRefs(bytes: Uint8Array): Promise<PageRef[]> {
  if (bytes.byteLength === 0) {
    throw new Error('Invalid PDF: file is empty')
  }

  const loadingTask = getDocument({ data: new Uint8Array(bytes) })
  const pdf = await loadingTask.promise
  const pageCount = pdf.numPages

  if (pageCount === 0) {
    throw new Error('Invalid PDF: no pages found')
  }

  return createPageRefs(bytes, pageCount)
}

export function getOpenErrorMessage(error: unknown): string {
  console.error('Failed to open PDF:', error)
  return formatOpenError(error)
}

export function getAddPagesErrorMessage(error: unknown): string {
  console.error('Failed to add PDF pages:', error)
  return formatOpenError(error).replace('open PDF', 'add pages from this PDF')
}
