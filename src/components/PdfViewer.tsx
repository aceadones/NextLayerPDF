import { useEffect, useRef, useState } from 'react'
import type { PageRef } from '../types/page-ref'
import { renderPageToCanvas } from '../lib/pdf-render'

type PdfViewerProps = {
  page: PageRef | null
  pageNumber: number
  totalPages: number
  onOpenPdf: () => void
  onPrevious: () => void
  onNext: () => void
}

export function PdfViewer({
  page,
  pageNumber,
  totalPages,
  onOpenPdf,
  onPrevious,
  onNext,
}: PdfViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const [zoom, setZoom] = useState(1)
  const [rendering, setRendering] = useState(false)

  useEffect(() => {
    const container = containerRef.current
    const canvas = canvasRef.current
    if (!container || !canvas || !page) {
      return
    }

    let cancelled = false
    setRendering(true)

    const render = async () => {
      const containerWidth = Math.max(container.clientWidth - 48, 320)
      const targetWidth = containerWidth * zoom
      await renderPageToCanvas(page, canvas, targetWidth)
      if (!cancelled) {
        setRendering(false)
      }
    }

    render().catch(() => {
      if (!cancelled) {
        setRendering(false)
      }
    })

    return () => {
      cancelled = true
    }
  }, [page?.id, page?.pageIndex, page?.hasBorder, zoom])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft') {
        onPrevious()
      }
      if (event.key === 'ArrowRight') {
        onNext()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onNext, onPrevious])

  if (!page) {
    return (
      <div className="flex flex-1 items-center justify-center bg-zinc-900/40">
        <div className="text-center">
          <p className="text-lg text-zinc-300">Open a PDF to get started</p>
          <p className="mt-2 text-sm text-zinc-500">
            Reorder pages, add borders, merge files, and export one PDF.
          </p>
          <button
            type="button"
            className="mt-6 rounded bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-500"
            onClick={onOpenPdf}
          >
            Open PDF
          </button>
        </div>
      </div>
    )
  }

  return (
    <div ref={containerRef} className="relative flex flex-1 flex-col bg-zinc-900/40">
      <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="rounded border border-zinc-700 px-3 py-1 text-sm hover:bg-zinc-800 disabled:opacity-40"
            disabled={pageNumber <= 1}
            onClick={onPrevious}
          >
            ← Prev
          </button>
          <button
            type="button"
            className="rounded border border-zinc-700 px-3 py-1 text-sm hover:bg-zinc-800 disabled:opacity-40"
            disabled={pageNumber >= totalPages}
            onClick={onNext}
          >
            Next →
          </button>
        </div>

        <p className="text-sm text-zinc-400">
          Page {pageNumber} of {totalPages}
        </p>

        <div className="flex items-center gap-2">
          <button
            type="button"
            className="rounded border border-zinc-700 px-2 py-1 text-sm hover:bg-zinc-800"
            onClick={() => setZoom((value) => Math.max(0.5, value - 0.25))}
          >
            −
          </button>
          <span className="w-12 text-center text-sm text-zinc-400">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            className="rounded border border-zinc-700 px-2 py-1 text-sm hover:bg-zinc-800"
            onClick={() => setZoom((value) => Math.min(3, value + 0.25))}
          >
            +
          </button>
        </div>
      </div>

      <div className="flex flex-1 items-start justify-center overflow-auto p-6">
        <div className="relative">
          {rendering && (
            <div className="absolute inset-0 flex items-center justify-center bg-zinc-950/40">
              <span className="text-sm text-zinc-400">Rendering…</span>
            </div>
          )}
          <canvas ref={canvasRef} className="rounded border border-zinc-800 bg-white shadow-lg" />
        </div>
      </div>
    </div>
  )
}
