import type { PageRef } from '../types/page-ref'
import { buildSidebarItems, type SidebarItem } from './sidebar-items'

export function getSelectedGroupId(
  pages: PageRef[],
  selectedPageIds: string[],
): string | null {
  if (selectedPageIds.length === 0) {
    return null
  }

  const selectedSet = new Set(selectedPageIds)
  const selectedPages = pages.filter((page) => selectedSet.has(page.id))
  const groupIds = new Set(
    selectedPages
      .map((page) => page.groupId)
      .filter((groupId): groupId is string => groupId != null),
  )

  if (groupIds.size !== 1) {
    return null
  }

  const groupId = [...groupIds][0]
  const groupPages = pages.filter((page) => page.groupId === groupId)
  return groupPages.every((page) => selectedSet.has(page.id)) ? groupId : null
}

export function getMovingPageIdsFromSelection(
  pages: PageRef[],
  selectedPageIds: string[],
): string[] {
  if (selectedPageIds.length === 0) {
    return []
  }

  const selectedSet = new Set(selectedPageIds)
  const groupId = getSelectedGroupId(pages, selectedPageIds)

  if (groupId) {
    return pages.filter((page) => page.groupId === groupId).map((page) => page.id)
  }

  return pages.filter((page) => selectedSet.has(page.id)).map((page) => page.id)
}

function splitMovingPages(
  pages: PageRef[],
  movingSet: Set<string>,
): { moving: PageRef[]; remaining: PageRef[] } {
  const moving: PageRef[] = []
  const remaining: PageRef[] = []

  for (const page of pages) {
    if (movingSet.has(page.id)) {
      moving.push(page)
    } else {
      remaining.push(page)
    }
  }

  return { moving, remaining }
}

function isBlockAtTop(pages: PageRef[], movingSet: Set<string>): boolean {
  let seenRemaining = false

  for (const page of pages) {
    if (movingSet.has(page.id)) {
      if (seenRemaining) {
        return false
      }
      continue
    }

    seenRemaining = true
  }

  return movingSet.size > 0
}

function isBlockAtBottom(pages: PageRef[], movingSet: Set<string>): boolean {
  let seenRemaining = false

  for (let index = pages.length - 1; index >= 0; index -= 1) {
    const page = pages[index]
    if (movingSet.has(page.id)) {
      if (seenRemaining) {
        return false
      }
      continue
    }

    seenRemaining = true
  }

  return movingSet.size > 0
}

function blockBounds(
  pages: PageRef[],
  startIndex: number,
): { start: number; end: number } {
  const page = pages[startIndex]
  if (!page) {
    return { start: startIndex, end: startIndex }
  }

  if (!page.groupId) {
    return { start: startIndex, end: startIndex }
  }

  const groupId = page.groupId
  let start = startIndex
  let end = startIndex

  while (start > 0 && pages[start - 1]?.groupId === groupId) {
    start -= 1
  }

  while (end + 1 < pages.length && pages[end + 1]?.groupId === groupId) {
    end += 1
  }

  return { start, end }
}

export function canMoveSelection(
  pages: PageRef[],
  selectedPageIds: string[],
  direction: 'up' | 'down' | 'top' | 'bottom',
): boolean {
  const movingIds = getMovingPageIdsFromSelection(pages, selectedPageIds)
  if (movingIds.length === 0 || movingIds.length === pages.length) {
    return false
  }

  const movingSet = new Set(movingIds)

  switch (direction) {
    case 'top':
      return !isBlockAtTop(pages, movingSet)
    case 'bottom':
      return !isBlockAtBottom(pages, movingSet)
    case 'up': {
      const firstIndex = pages.findIndex((page) => movingSet.has(page.id))
      return firstIndex > 0
    }
    case 'down': {
      const lastIndex = pages.findLastIndex((page) => movingSet.has(page.id))
      return lastIndex >= 0 && lastIndex < pages.length - 1
    }
  }
}

export function moveBlockToTop(
  pages: PageRef[],
  movingIds: string[],
): PageRef[] {
  const movingSet = new Set(movingIds)
  if (movingSet.size === 0 || isBlockAtTop(pages, movingSet)) {
    return pages
  }

  const { moving, remaining } = splitMovingPages(pages, movingSet)
  return [...moving, ...remaining]
}

export function moveBlockToBottom(
  pages: PageRef[],
  movingIds: string[],
): PageRef[] {
  const movingSet = new Set(movingIds)
  if (movingSet.size === 0 || isBlockAtBottom(pages, movingSet)) {
    return pages
  }

  const { moving, remaining } = splitMovingPages(pages, movingSet)
  return [...remaining, ...moving]
}

export function moveSelection(
  pages: PageRef[],
  movingIds: string[],
  direction: 'up' | 'down' | 'top' | 'bottom',
): PageRef[] {
  if (movingIds.length === 0) {
    return pages
  }

  if (direction === 'top') {
    return moveBlockToTop(pages, movingIds)
  }

  if (direction === 'bottom') {
    return moveBlockToBottom(pages, movingIds)
  }

  const movingSet = new Set(movingIds)
  const firstIndex = pages.findIndex((page) => movingSet.has(page.id))
  const lastIndex = pages.findLastIndex((page) => movingSet.has(page.id))

  if (firstIndex === -1 || lastIndex === -1) {
    return pages
  }

  let overId: string | null = null

  if (direction === 'up' && firstIndex > 0) {
    const above = blockBounds(pages, firstIndex - 1)
    overId = pages[above.start]?.id ?? null
  }

  if (direction === 'down' && lastIndex < pages.length - 1) {
    const below = blockBounds(pages, lastIndex + 1)
    overId = pages[below.end]?.id ?? null
  }

  if (!overId) {
    return pages
  }

  return reorderPageBlock(pages, movingIds, overId)
}

export function reorderPageBlock(
  pages: PageRef[],
  movingIds: string[],
  overId: string,
): PageRef[] {
  if (movingIds.length === 0) {
    return pages
  }

  const movingSet = new Set(movingIds)
  if (movingSet.has(overId) && movingIds.length > 1) {
    return pages
  }

  const { moving, remaining } = splitMovingPages(pages, movingSet)

  const overIndexInOriginal = pages.findIndex((page) => page.id === overId)
  const firstMovingIndex = pages.findIndex((page) => movingSet.has(page.id))

  if (overIndexInOriginal === -1 || firstMovingIndex === -1) {
    return pages
  }

  let insertIndex = remaining.findIndex((page) => page.id === overId)
  if (insertIndex === -1) {
    insertIndex = remaining.length
  } else if (overIndexInOriginal > firstMovingIndex) {
    insertIndex += 1
  }

  return [
    ...remaining.slice(0, insertIndex),
    ...moving,
    ...remaining.slice(insertIndex),
  ]
}

export function pageOrderEqual(a: PageRef[], b: PageRef[]): boolean {
  if (a.length !== b.length) {
    return false
  }

  for (let index = 0; index < a.length; index += 1) {
    if (a[index]?.id !== b[index]?.id) {
      return false
    }
  }

  return true
}

export function getItemLabel(item: SidebarItem): string {
  if (item.type === 'group') {
    const end = item.startIndex + item.pages.length
    return `Group · Pages ${item.startIndex + 1}–${end} (${item.pages.length})`
  }

  return `Page ${item.index + 1}`
}

export function isItemSelected(
  item: SidebarItem,
  selectedPageIdSet: Set<string>,
): boolean {
  if (item.type === 'group') {
    return item.pages.every((page) => selectedPageIdSet.has(page.id))
  }

  return selectedPageIdSet.has(item.page.id)
}

export { buildSidebarItems, type SidebarItem }
