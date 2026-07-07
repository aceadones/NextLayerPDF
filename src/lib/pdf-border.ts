import { rgb, type PDFPage } from 'pdf-lib'

export const BORDER_MARGIN_PT = 18
export const BORDER_OUTER_WIDTH_PT = 3
export const BORDER_GAP_PT = 2.5
export const BORDER_INNER_WIDTH_PT = 1
export const BORDER_COLOR = '#1a2b3c'

const PDF_BORDER_COLOR = rgb(26 / 255, 43 / 255, 60 / 255)

export function drawFormalBorderOnCanvas(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  scale: number,
): void {
  const margin = BORDER_MARGIN_PT * scale
  const outerWidth = BORDER_OUTER_WIDTH_PT * scale
  const gap = BORDER_GAP_PT * scale
  const innerWidth = BORDER_INNER_WIDTH_PT * scale

  context.save()
  context.strokeStyle = BORDER_COLOR
  context.lineCap = 'square'

  const outerX = margin + outerWidth / 2
  const outerY = margin + outerWidth / 2
  const outerRectWidth = width - 2 * margin - outerWidth
  const outerRectHeight = height - 2 * margin - outerWidth
  context.lineWidth = outerWidth
  context.strokeRect(outerX, outerY, outerRectWidth, outerRectHeight)

  const inset = margin + outerWidth + gap
  const innerX = inset + innerWidth / 2
  const innerY = inset + innerWidth / 2
  const innerRectWidth = width - 2 * inset - innerWidth
  const innerRectHeight = height - 2 * inset - innerWidth
  context.lineWidth = innerWidth
  context.strokeRect(innerX, innerY, innerRectWidth, innerRectHeight)

  context.restore()
}

export function drawFormalBorderOnPdfPage(page: PDFPage): void {
  const { width, height } = page.getSize()
  const margin = BORDER_MARGIN_PT
  const outerWidth = BORDER_OUTER_WIDTH_PT
  const gap = BORDER_GAP_PT
  const innerWidth = BORDER_INNER_WIDTH_PT

  page.drawRectangle({
    x: margin,
    y: margin,
    width: width - 2 * margin,
    height: height - 2 * margin,
    borderColor: PDF_BORDER_COLOR,
    borderWidth: outerWidth,
  })

  const inset = margin + outerWidth + gap
  page.drawRectangle({
    x: inset,
    y: inset,
    width: width - 2 * inset,
    height: height - 2 * inset,
    borderColor: PDF_BORDER_COLOR,
    borderWidth: innerWidth,
  })
}
