import { useCallback, useState, startTransition } from 'react'
import type { PageRef } from '../types/page-ref'
import { bytesToPageRefs, getAddPagesErrorMessage, getOpenErrorMessage, readFileAsBytes } from '../lib/pdf-loader'
import { invalidateThumbnailCache } from '../lib/pdf-render'
import {
  getMovingPageIds,
  getOverPageId,
  normalizeGroups,
} from '../lib/sidebar-items'
import {
  canMoveSelection,
  getMovingPageIdsFromSelection,
  getSelectedGroupId,
  moveSelection,
  pageOrderEqual,
  reorderPageBlock,
} from '../lib/page-move'

const MAX_HISTORY = 50

type EditorState = {
  pages: PageRef[]
  selectedPageIds: string[]
  selectionAnchorId: string | null
  primaryPageId: string | null
  sourceFilename: string | null
}

const emptyState: EditorState = {
  pages: [],
  selectedPageIds: [],
  selectionAnchorId: null,
  primaryPageId: null,
  sourceFilename: null,
}

function cloneState(state: EditorState): EditorState {
  return {
    pages: [...state.pages],
    selectedPageIds: [...state.selectedPageIds],
    selectionAnchorId: state.selectionAnchorId,
    primaryPageId: state.primaryPageId,
    sourceFilename: state.sourceFilename,
  }
}

function statesEqual(a: EditorState, b: EditorState): boolean {
  if (
    a.selectionAnchorId !== b.selectionAnchorId ||
    a.primaryPageId !== b.primaryPageId ||
    a.sourceFilename !== b.sourceFilename ||
    a.pages.length !== b.pages.length ||
    a.selectedPageIds.length !== b.selectedPageIds.length
  ) {
    return false
  }

  if (!a.selectedPageIds.every((id, index) => id === b.selectedPageIds[index])) {
    return false
  }

  return a.pages.every((page, index) => {
    const other = b.pages[index]
    return (
      other !== undefined &&
      page.id === other.id &&
      page.hasBorder === other.hasBorder &&
      page.groupId === other.groupId
    )
  })
}

function resolveSelectionAfterRemove(
  pages: PageRef[],
  removedIds: Set<string>,
  current: EditorState,
): Pick<EditorState, 'selectedPageIds' | 'selectionAnchorId' | 'primaryPageId'> {
  const selectedPageIds = current.selectedPageIds.filter((id) => !removedIds.has(id))

  if (selectedPageIds.length > 0) {
    const primaryPageId = selectedPageIds.includes(current.primaryPageId ?? '')
      ? current.primaryPageId
      : selectedPageIds[0]
    const selectionAnchorId = selectedPageIds.includes(
      current.selectionAnchorId ?? '',
    )
      ? current.selectionAnchorId
      : selectedPageIds[0]

    return {
      selectedPageIds,
      selectionAnchorId,
      primaryPageId,
    }
  }

  if (pages.length === 0) {
    return {
      selectedPageIds: [],
      selectionAnchorId: null,
      primaryPageId: null,
    }
  }

  const fallbackIndex = Math.min(
    Math.max(current.pages.findIndex((page) => page.id === current.primaryPageId), 0),
    pages.length - 1,
  )
  const fallbackId = pages[fallbackIndex]?.id ?? pages[0]?.id ?? null

  return {
    selectedPageIds: fallbackId ? [fallbackId] : [],
    selectionAnchorId: fallbackId,
    primaryPageId: fallbackId,
  }
}

export function usePageList() {
  const [editorState, setEditorState] = useState<EditorState>(emptyState)
  const [past, setPast] = useState<EditorState[]>([])
  const [future, setFuture] = useState<EditorState[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const { pages, selectedPageIds, primaryPageId, sourceFilename } = editorState

  const applyEdit = useCallback(
    (updater: (current: EditorState) => EditorState, recordHistory = true) => {
      setEditorState((current) => {
        const next = updater(current)
        if (recordHistory && !statesEqual(current, next)) {
          setPast((history) => [...history.slice(-(MAX_HISTORY - 1)), cloneState(current)])
          setFuture([])
        }
        return next
      })
    },
    [],
  )

  const clearError = useCallback(() => setError(null), [])

  const closePdf = useCallback(() => {
    invalidateThumbnailCache()
    setEditorState(emptyState)
    setPast([])
    setFuture([])
    setError(null)
  }, [])

  const undo = useCallback(() => {
    setPast((history) => {
      if (history.length === 0) {
        return history
      }

      const previous = history[history.length - 1]
      setEditorState((current) => {
        setFuture((redoStack) => [cloneState(current), ...redoStack])
        return cloneState(previous)
      })
      return history.slice(0, -1)
    })
  }, [])

  const redo = useCallback(() => {
    setFuture((redoStack) => {
      if (redoStack.length === 0) {
        return redoStack
      }

      const [next, ...remaining] = redoStack
      setEditorState((current) => {
        setPast((history) => [...history, cloneState(current)])
        return cloneState(next)
      })
      return remaining
    })
  }, [])

  const openPdf = useCallback(async (file: File) => {
    setLoading(true)
    setError(null)
    try {
      const bytes = await readFileAsBytes(file)
      const refs = await bytesToPageRefs(bytes)
      const firstId = refs[0]?.id ?? null
      applyEdit(() => ({
        pages: refs,
        selectedPageIds: firstId ? [firstId] : [],
        selectionAnchorId: firstId,
        primaryPageId: firstId,
        sourceFilename: file.name.replace(/\.pdf$/i, ''),
      }))
    } catch (loadError) {
      setError(getOpenErrorMessage(loadError))
    } finally {
      setLoading(false)
    }
  }, [applyEdit])

  const addPagesFromPdf = useCallback(async (file: File) => {
    setLoading(true)
    setError(null)
    try {
      const bytes = await readFileAsBytes(file)
      const refs = await bytesToPageRefs(bytes)
      applyEdit((current) => {
        const firstNewId = refs[0]?.id ?? null
        const primaryPageId = current.primaryPageId ?? firstNewId

        return {
          ...current,
          pages: [...current.pages, ...refs],
          primaryPageId,
          selectedPageIds:
            current.selectedPageIds.length > 0
              ? current.selectedPageIds
              : primaryPageId
                ? [primaryPageId]
                : [],
          selectionAnchorId: current.selectionAnchorId ?? primaryPageId,
        }
      })
    } catch (loadError) {
      setError(getAddPagesErrorMessage(loadError))
    } finally {
      setLoading(false)
    }
  }, [applyEdit])

  const removePage = useCallback(
    (id: string) => {
      invalidateThumbnailCache(id)
      applyEdit((current) => {
        const removeSet = new Set([id])
        const nextPages = normalizeGroups(
          current.pages.filter((page) => page.id !== id),
        )
        const selection = resolveSelectionAfterRemove(nextPages, removeSet, {
          ...current,
          selectedPageIds:
            current.selectedPageIds.length > 0 ? current.selectedPageIds : [id],
        })

        return {
          ...current,
          pages: nextPages,
          ...selection,
        }
      })
    },
    [applyEdit],
  )

  const removeSelectedPages = useCallback(() => {
    applyEdit((current) => {
      const idsToRemove =
        current.selectedPageIds.length > 0
          ? current.selectedPageIds
          : current.primaryPageId
            ? [current.primaryPageId]
            : []

      if (idsToRemove.length === 0) {
        return current
      }

      for (const id of idsToRemove) {
        invalidateThumbnailCache(id)
      }

      const removeSet = new Set(idsToRemove)
      const nextPages = normalizeGroups(
        current.pages.filter((page) => !removeSet.has(page.id)),
      )
      const selection = resolveSelectionAfterRemove(nextPages, removeSet, current)

      return {
        ...current,
        pages: nextPages,
        ...selection,
      }
    })
  }, [applyEdit])

  const reorderPages = useCallback(
    (activeSortableId: string, overSortableId: string) => {
      applyEdit((current) => {
        const movingIds = getMovingPageIds(
          current.pages,
          activeSortableId,
          current.selectedPageIds,
        )
        const overId = getOverPageId(current.pages, overSortableId)

        if (!overId || movingIds.length === 0) {
          return current
        }

        const nextPages = reorderPageBlock(current.pages, movingIds, overId)
        if (nextPages === current.pages) {
          return current
        }

        return {
          ...current,
          pages: nextPages,
        }
      })
    },
    [applyEdit],
  )

  const groupSelectedPages = useCallback(() => {
    applyEdit((current) => {
      if (current.selectedPageIds.length < 2) {
        return current
      }

      const selectedSet = new Set(current.selectedPageIds)
      const selectedPages = current.pages.filter((page) => selectedSet.has(page.id))

      if (selectedPages.length < 2) {
        return current
      }

      const firstIndex = current.pages.findIndex((page) => selectedSet.has(page.id))
      const remainingPages = current.pages.filter((page) => !selectedSet.has(page.id))
      const insertAt = current.pages
        .slice(0, firstIndex)
        .filter((page) => !selectedSet.has(page.id)).length

      const groupId = crypto.randomUUID()
      const groupedPages = selectedPages.map((page) => ({
        ...page,
        groupId,
      }))

      const nextPages = [
        ...remainingPages.slice(0, insertAt),
        ...groupedPages,
        ...remainingPages.slice(insertAt),
      ]

      return {
        ...current,
        pages: nextPages,
        selectedPageIds: groupedPages.map((page) => page.id),
        selectionAnchorId: groupedPages[0]?.id ?? current.selectionAnchorId,
        primaryPageId: groupedPages[0]?.id ?? current.primaryPageId,
      }
    })
  }, [applyEdit])

  const ungroupPages = useCallback(
    (groupId: string) => {
      applyEdit((current) => ({
        ...current,
        pages: current.pages.map((page) =>
          page.groupId === groupId ? { ...page, groupId: null } : page,
        ),
      }))
    },
    [applyEdit],
  )

  const ungroupSelected = useCallback(() => {
    applyEdit((current) => {
      const groupId = getSelectedGroupId(current.pages, current.selectedPageIds)
      if (!groupId) {
        return current
      }

      return {
        ...current,
        pages: current.pages.map((page) =>
          page.groupId === groupId ? { ...page, groupId: null } : page,
        ),
      }
    })
  }, [applyEdit])

  const moveSelectedPages = useCallback(
    (direction: 'up' | 'down' | 'top' | 'bottom') => {
      startTransition(() => {
        applyEdit((current) => {
          const movingIds = getMovingPageIdsFromSelection(
            current.pages,
            current.selectedPageIds,
          )

          if (!canMoveSelection(current.pages, current.selectedPageIds, direction)) {
            return current
          }

          const nextPages = moveSelection(current.pages, movingIds, direction)
          if (pageOrderEqual(nextPages, current.pages)) {
            return current
          }

          return {
            ...current,
            pages: nextPages,
          }
        })
      })
    },
    [applyEdit],
  )

  const selectPage = useCallback((id: string, shiftKey: boolean) => {
    setEditorState((current) => {
      const clickedPage = current.pages.find((page) => page.id === id)
      const groupedPageIds =
        clickedPage?.groupId != null
          ? current.pages
              .filter((page) => page.groupId === clickedPage.groupId)
              .map((page) => page.id)
          : [id]

      if (!shiftKey || !current.selectionAnchorId) {
        return {
          ...current,
          selectedPageIds: groupedPageIds,
          selectionAnchorId: groupedPageIds[0] ?? id,
          primaryPageId: id,
        }
      }

      const anchorPage = current.pages.find(
        (page) => page.id === current.selectionAnchorId,
      )
      const anchorIndex = current.pages.findIndex(
        (page) => page.id === (anchorPage?.groupId
          ? current.pages.find((page) => page.groupId === anchorPage.groupId)?.id
          : current.selectionAnchorId),
      )
      const clickIndex = current.pages.findIndex((page) => page.id === id)

      if (anchorIndex === -1 || clickIndex === -1) {
        return {
          ...current,
          selectedPageIds: groupedPageIds,
          selectionAnchorId: groupedPageIds[0] ?? id,
          primaryPageId: id,
        }
      }

      const start = Math.min(anchorIndex, clickIndex)
      const end = Math.max(anchorIndex, clickIndex)
      const rangeIds = current.pages.slice(start, end + 1).map((page) => page.id)

      return {
        ...current,
        selectedPageIds: rangeIds,
        primaryPageId: id,
      }
    })
  }, [])

  const selectGroup = useCallback((groupId: string) => {
    setEditorState((current) => {
      const groupedPageIds = current.pages
        .filter((page) => page.groupId === groupId)
        .map((page) => page.id)

      if (groupedPageIds.length === 0) {
        return current
      }

      return {
        ...current,
        selectedPageIds: groupedPageIds,
        selectionAnchorId: groupedPageIds[0],
        primaryPageId: groupedPageIds[0],
      }
    })
  }, [])

  const togglePageBorder = useCallback(
    (id: string) => {
      invalidateThumbnailCache(id)
      applyEdit((current) => ({
        ...current,
        pages: current.pages.map((page) =>
          page.id === id ? { ...page, hasBorder: !page.hasBorder } : page,
        ),
      }))
    },
    [applyEdit],
  )

  const toggleAllPageBorders = useCallback(() => {
    applyEdit((current) => {
      if (current.pages.length === 0) {
        return current
      }

      const addToAll = !current.pages.every((page) => page.hasBorder)
      return {
        ...current,
        pages: current.pages.map((page) => ({ ...page, hasBorder: addToAll })),
      }
    })
  }, [applyEdit])

  const selectAdjacentPage = useCallback((direction: -1 | 1) => {
    setEditorState((current) => {
      if (current.pages.length === 0) {
        return current
      }

      const currentIndex = current.pages.findIndex(
        (page) => page.id === current.primaryPageId,
      )
      const startIndex = currentIndex === -1 ? 0 : currentIndex
      const nextIndex = Math.min(
        current.pages.length - 1,
        Math.max(0, startIndex + direction),
      )
      const nextId = current.pages[nextIndex]?.id ?? null

      if (!nextId) {
        return current
      }

      return {
        ...current,
        selectedPageIds: [nextId],
        selectionAnchorId: nextId,
        primaryPageId: nextId,
      }
    })
  }, [])

  const selectedIndex = pages.findIndex((page) => page.id === primaryPageId)
  const selectedPage = selectedIndex >= 0 ? pages[selectedIndex] : null
  const selectedGroupId = getSelectedGroupId(pages, selectedPageIds)
  const canMoveUp = canMoveSelection(pages, selectedPageIds, 'up')
  const canMoveDown = canMoveSelection(pages, selectedPageIds, 'down')
  const canMoveToTop = canMoveSelection(pages, selectedPageIds, 'top')
  const canMoveToBottom = canMoveSelection(pages, selectedPageIds, 'bottom')
  const allPagesBordered =
    pages.length > 0 && pages.every((page) => page.hasBorder)
  const isEditing = pages.length > 0

  return {
    pages,
    selectedPageIds,
    primaryPageId,
    selectedPage,
    selectedIndex,
    selectedGroupId,
    canMoveUp,
    canMoveDown,
    canMoveToTop,
    canMoveToBottom,
    sourceFilename,
    loading,
    error,
    isEditing,
    canUndo: past.length > 0,
    canRedo: future.length > 0,
    clearError,
    openPdf,
    closePdf,
    addPagesFromPdf,
    removePage,
    removeSelectedPages,
    reorderPages,
    groupSelectedPages,
    ungroupPages,
    ungroupSelected,
    moveSelectedPages,
    selectPage,
    selectGroup,
    selectAdjacentPage,
    togglePageBorder,
    toggleAllPageBorders,
    allPagesBordered,
    undo,
    redo,
  }
}
