import { useCallback, useEffect, useRef, useState } from 'react'
import { PdfViewer } from './components/PdfViewer'
import { PageListSidebar } from './components/PageListSidebar'
import { Toolbar } from './components/Toolbar'
import { exportPagesToPdf } from './lib/pdf-export'
import { usePageList } from './hooks/usePageList'

function App() {
  const {
    pages,
    selectedPageIds,
    selectedPage,
    selectedIndex,
    sourceFilename,
    loading,
    error,
    isEditing,
    clearError,
    openPdf,
    closePdf,
    addPagesFromPdf,
    removePage,
    removeSelectedPages,
    groupSelectedPages,
    ungroupSelected,
    moveSelectedPages,
    selectPage,
    selectGroup,
    selectedGroupId,
    canMoveUp,
    canMoveDown,
    canMoveToTop,
    canMoveToBottom,
    selectAdjacentPage,
    togglePageBorder,
    toggleAllPageBorders,
    allPagesBordered,
    undo,
    redo,
    canUndo,
    canRedo,
  } = usePageList()

  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState<string | null>(null)
  const openInputRef = useRef<HTMLInputElement>(null)

  const handleExport = useCallback(async () => {
    if (pages.length === 0) {
      return
    }

    setExporting(true)
    setExportError(null)
    try {
      const filename = sourceFilename
        ? `${sourceFilename}-edited.pdf`
        : 'edited.pdf'
      await exportPagesToPdf(pages, filename)
    } catch {
      setExportError('Could not export PDF. Please try again.')
    } finally {
      setExporting(false)
    }
  }, [pages, sourceFilename])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const mod = event.metaKey || event.ctrlKey
      const target = event.target
      const isTyping =
        target instanceof HTMLElement &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)

      if (isTyping) {
        return
      }

      if (mod && event.key.toLowerCase() === 'z' && !event.shiftKey) {
        event.preventDefault()
        undo()
        return
      }

      if (mod && event.key.toLowerCase() === 'z' && event.shiftKey) {
        event.preventDefault()
        redo()
        return
      }

      if (mod && event.key.toLowerCase() === 'y') {
        event.preventDefault()
        redo()
        return
      }

      if (event.key === 'Delete' && selectedPageIds.length > 0) {
        removeSelectedPages()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [removeSelectedPages, selectedPageIds, undo, redo])

  return (
    <div className="flex h-full flex-col">
      <input
        ref={openInputRef}
        type="file"
        accept=".pdf,application/pdf"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) {
            openPdf(file)
          }
          event.target.value = ''
        }}
      />

      <Toolbar
        isEditing={isEditing}
        loading={loading || exporting}
        pageNumber={selectedIndex + 1}
        totalPages={pages.length}
        selectedCount={selectedPageIds.length}
        canGroup={selectedPageIds.length >= 2}
        canUngroup={selectedGroupId !== null}
        canUndo={canUndo}
        canRedo={canRedo}
        allPagesBordered={allPagesBordered}
        onOpenPdf={openPdf}
        onClosePdf={closePdf}
        onAddPages={addPagesFromPdf}
        onExport={handleExport}
        onUndo={undo}
        onRedo={redo}
        onToggleAllBorders={toggleAllPageBorders}
        onGroupPages={groupSelectedPages}
        onUngroupPages={ungroupSelected}
      />

      {(error || exportError) && (
        <div className="flex items-center justify-between border-b border-red-900 bg-red-950/40 px-4 py-2 text-sm text-red-300">
          <span>{error ?? exportError}</span>
          <button
            type="button"
            className="text-red-200 hover:text-white"
            onClick={() => {
              clearError()
              setExportError(null)
            }}
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        {isEditing && (
          <PageListSidebar
            pages={pages}
            selectedPageIds={selectedPageIds}
            canMoveUp={canMoveUp}
            canMoveDown={canMoveDown}
            canMoveToTop={canMoveToTop}
            canMoveToBottom={canMoveToBottom}
            onSelect={selectPage}
            onSelectGroup={selectGroup}
            onRemove={removePage}
            onToggleBorder={togglePageBorder}
            onMove={moveSelectedPages}
          />
        )}

        <PdfViewer
          page={selectedPage}
          pageNumber={selectedIndex + 1}
          totalPages={pages.length}
          onOpenPdf={() => openInputRef.current?.click()}
          onPrevious={() => selectAdjacentPage(-1)}
          onNext={() => selectAdjacentPage(1)}
        />
      </div>
    </div>
  )
}

export default App
