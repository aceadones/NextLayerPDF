import { getDocument, type PDFDocumentProxy } from 'pdfjs-dist'
import type { PageRef } from '../types/page-ref'
import { drawFormalBorderOnCanvas } from './pdf-border'
import { enqueueThumbnailRender } from './thumbnail-queue'
import './pdf-setup'

const docCache = new Map<string, Promise<PDFDocumentProxy>>()
const thumbnailCache = new Map<string, HTMLCanvasElement>()
const MAX_CACHED_THUMBNAIL_WIDTH = 160
const MAX_CACHE_ENTRIES = 48

function cacheKey(bytes: Uint8Array): string {
  return `${bytes.byteLength}-${bytes[0]}-${bytes[bytes.length - 1]}`
}

function thumbnailCacheKey(pageRef: PageRef, targetWidth: number): string {
  return `${pageRef.id}:${pageRef.pageIndex}:${pageRef.hasBorder}:${targetWidth}`
}

export function invalidateThumbnailCache(pageId?: string): void {
  if (!pageId) {
    thumbnailCache.clear()
    return
  }

  for (const key of thumbnailCache.keys()) {
    if (key.startsWith(`${pageId}:`)) {
      thumbnailCache.delete(key)
    }
  }
}

function blitCachedThumbnail(
  cached: HTMLCanvasElement,
  canvas: HTMLCanvasElement,
): void {
  const context = canvas.getContext('2d')
  if (!context) {
    throw new Error('Could not get canvas context')
  }

  canvas.width = cached.width
  canvas.height = cached.height
  context.drawImage(cached, 0, 0)
}

function storeThumbnailCache(
  pageRef: PageRef,
  targetWidth: number,
  source: HTMLCanvasElement,
): void {
  if (targetWidth > MAX_CACHED_THUMBNAIL_WIDTH) {
    return
  }

  if (thumbnailCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = thumbnailCache.keys().next().value
    if (oldestKey) {
      thumbnailCache.delete(oldestKey)
    }
  }

  const cached = document.createElement('canvas')
  cached.width = source.width
  cached.height = source.height
  cached.getContext('2d')?.drawImage(source, 0, 0)
  thumbnailCache.set(thumbnailCacheKey(pageRef, targetWidth), cached)
}

function loadDocument(bytes: Uint8Array): Promise<PDFDocumentProxy> {
  const key = cacheKey(bytes)
  let cached = docCache.get(key)
  if (!cached) {
    cached = getDocument({ data: bytes.slice() }).promise
    docCache.set(key, cached)
  }
  return cached
}

export async function renderPageToCanvas(
  pageRef: PageRef,
  canvas: HTMLCanvasElement,
  targetWidth: number,
): Promise<void> {
  const cacheKey =
    targetWidth <= MAX_CACHED_THUMBNAIL_WIDTH
      ? thumbnailCacheKey(pageRef, targetWidth)
      : null
  const cached = cacheKey ? thumbnailCache.get(cacheKey) : undefined

  if (cached) {
    blitCachedThumbnail(cached, canvas)
    return
  }

  await enqueueThumbnailRender(async () => {
    const cachedAfterQueue = cacheKey ? thumbnailCache.get(cacheKey) : undefined
    if (cachedAfterQueue) {
      blitCachedThumbnail(cachedAfterQueue, canvas)
      return
    }

    const pdf = await loadDocument(pageRef.sourceBytes)
    const page = await pdf.getPage(pageRef.pageIndex + 1)
    const viewport = page.getViewport({ scale: 1 })
    const scale = targetWidth / viewport.width
    const scaledViewport = page.getViewport({ scale })

    const context = canvas.getContext('2d')
    if (!context) {
      throw new Error('Could not get canvas context')
    }

    canvas.width = Math.floor(scaledViewport.width)
    canvas.height = Math.floor(scaledViewport.height)

    await page.render({
      canvas,
      canvasContext: context,
      viewport: scaledViewport,
    }).promise

    if (pageRef.hasBorder) {
      drawFormalBorderOnCanvas(
        context,
        canvas.width,
        canvas.height,
        scale,
      )
    }

    if (cacheKey) {
      storeThumbnailCache(pageRef, targetWidth, canvas)
    }
  })
}
