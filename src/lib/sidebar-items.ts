import type { PageRef } from '../types/page-ref'

export type SidebarPageItem = {
  type: 'page'
  sortableId: string
  page: PageRef
  index: number
}

export type SidebarGroupItem = {
  type: 'group'
  sortableId: string
  groupId: string
  pages: PageRef[]
  startIndex: number
}

export type SidebarItem = SidebarPageItem | SidebarGroupItem

export function pageSortableId(pageId: string): string {
  return `page:${pageId}`
}

export function groupSortableId(groupId: string): string {
  return `group:${groupId}`
}

export function parseSortableId(
  sortableId: string,
): { type: 'page'; id: string } | { type: 'group'; id: string } {
  if (sortableId.startsWith('group:')) {
    return { type: 'group', id: sortableId.slice(6) }
  }

  if (sortableId.startsWith('page:')) {
    return { type: 'page', id: sortableId.slice(5) }
  }

  return { type: 'page', id: sortableId }
}

export function buildSidebarItems(pages: PageRef[]): SidebarItem[] {
  const items: SidebarItem[] = []
  let index = 0

  while (index < pages.length) {
    const page = pages[index]

    if (page.groupId) {
      const groupId = page.groupId
      const groupPages: PageRef[] = []
      const startIndex = index

      while (index < pages.length && pages[index].groupId === groupId) {
        groupPages.push(pages[index])
        index += 1
      }

      items.push({
        type: 'group',
        sortableId: groupSortableId(groupId),
        groupId,
        pages: groupPages,
        startIndex,
      })
      continue
    }

    items.push({
      type: 'page',
      sortableId: pageSortableId(page.id),
      page,
      index,
    })
    index += 1
  }

  return items
}

export function getMovingPageIds(
  pages: PageRef[],
  activeSortableId: string,
  selectedPageIds: string[],
): string[] {
  const parsed = parseSortableId(activeSortableId)

  if (parsed.type === 'group') {
    return pages.filter((page) => page.groupId === parsed.id).map((page) => page.id)
  }

  if (selectedPageIds.includes(parsed.id)) {
    return pages
      .filter((page) => selectedPageIds.includes(page.id) && page.groupId === null)
      .map((page) => page.id)
  }

  return [parsed.id]
}

export function getOverPageId(
  pages: PageRef[],
  overSortableId: string,
): string | null {
  const parsed = parseSortableId(overSortableId)

  if (parsed.type === 'group') {
    return pages.find((page) => page.groupId === parsed.id)?.id ?? null
  }

  return pages.some((page) => page.id === parsed.id) ? parsed.id : null
}

export function normalizeGroups(pages: PageRef[]): PageRef[] {
  const counts = new Map<string, number>()

  for (const page of pages) {
    if (page.groupId) {
      counts.set(page.groupId, (counts.get(page.groupId) ?? 0) + 1)
    }
  }

  return pages.map((page) => {
    if (!page.groupId) {
      return page
    }

    if ((counts.get(page.groupId) ?? 0) <= 1) {
      return { ...page, groupId: null }
    }

    return page
  })
}
