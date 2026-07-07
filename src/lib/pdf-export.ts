import { PDFDocument } from 'pdf-lib'
import type { PageRef } from '../types/page-ref'
import { drawFormalBorderOnPdfPage } from './pdf-border'

export async function exportPagesToPdf(
  pages: PageRef[],
  filename = 'edited.pdf',
): Promise<void> {
  if (pages.length === 0) {
    return
  }

  const output = await PDFDocument.create()
  const sourceCache = new Map<string, PDFDocument>()

  for (const pageRef of pages) {
    const key = `${pageRef.sourceBytes.byteLength}-${pageRef.sourceBytes[0]}`
    let sourceDoc = sourceCache.get(key)
    if (!sourceDoc) {
      sourceDoc = await PDFDocument.load(pageRef.sourceBytes, {
        ignoreEncryption: true,
      })
      sourceCache.set(key, sourceDoc)
    }

    const [copiedPage] = await output.copyPages(sourceDoc, [pageRef.pageIndex])
    const addedPage = output.addPage(copiedPage)

    if (pageRef.hasBorder) {
      drawFormalBorderOnPdfPage(addedPage)
    }
  }

  const pdfBytes = await output.save()
  const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}
