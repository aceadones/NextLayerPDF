export type PageRef = {
  id: string
  sourceBytes: Uint8Array
  pageIndex: number
  hasBorder: boolean
  groupId: string | null
}

export function createPageRefs(sourceBytes: Uint8Array, pageCount: number): PageRef[] {
  return Array.from({ length: pageCount }, (_, pageIndex) => ({
    id: crypto.randomUUID(),
    sourceBytes,
    pageIndex,
    hasBorder: false,
    groupId: null,
  }))
}
