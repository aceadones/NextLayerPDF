import { useRef } from 'react'

type ToolbarProps = {
  isEditing: boolean
  loading: boolean
  pageNumber: number
  totalPages: number
  selectedCount: number
  canGroup: boolean
  canUngroup: boolean
  canUndo: boolean
  canRedo: boolean
  allPagesBordered: boolean
  onOpenPdf: (file: File) => void
  onClosePdf: () => void
  onAddPages: (file: File) => void
  onExport: () => void
  onUndo: () => void
  onRedo: () => void
  onToggleAllBorders: () => void
  onGroupPages: () => void
  onUngroupPages: () => void
}

export function Toolbar({
  isEditing,
  loading,
  pageNumber,
  totalPages,
  selectedCount,
  canGroup,
  canUngroup,
  canUndo,
  canRedo,
  allPagesBordered,
  onOpenPdf,
  onClosePdf,
  onAddPages,
  onExport,
  onUndo,
  onRedo,
  onToggleAllBorders,
  onGroupPages,
  onUngroupPages,
}: ToolbarProps) {
  const openInputRef = useRef<HTMLInputElement>(null)
  const addInputRef = useRef<HTMLInputElement>(null)

  return (
    <header className="flex items-center justify-between gap-4 border-b border-zinc-800 bg-zinc-950 px-4 py-3">
      <div className="flex min-w-28 items-center gap-3">
        {isEditing ? (
          <button
            type="button"
            className="text-sm text-red-400 hover:text-red-300"
            onClick={onClosePdf}
          >
            Close PDF
          </button>
        ) : null}
        <h1 className="text-base font-semibold text-zinc-100">PDF Editor</h1>
        {loading && <span className="text-xs text-zinc-500">Loading…</span>}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2">
        <input
          ref={openInputRef}
          type="file"
          accept=".pdf,application/pdf"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0]
            if (file) {
              onOpenPdf(file)
            }
            event.target.value = ''
          }}
        />
        <input
          ref={addInputRef}
          type="file"
          accept=".pdf,application/pdf"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0]
            if (file) {
              onAddPages(file)
            }
            event.target.value = ''
          }}
        />

        {isEditing && (
          <>
            <button
              type="button"
              className="rounded border border-zinc-700 px-3 py-1.5 text-sm hover:bg-zinc-800 disabled:opacity-40"
              disabled={!canUndo || loading}
              title="Undo (⌘Z)"
              onClick={onUndo}
            >
              Undo
            </button>
            <button
              type="button"
              className="rounded border border-zinc-700 px-3 py-1.5 text-sm hover:bg-zinc-800 disabled:opacity-40"
              disabled={!canRedo || loading}
              title="Redo (⇧⌘Z)"
              onClick={onRedo}
            >
              Redo
            </button>
            <button
              type="button"
              className="rounded border border-zinc-700 px-3 py-1.5 text-sm hover:bg-zinc-800 disabled:opacity-40"
              disabled={loading}
              onClick={() => addInputRef.current?.click()}
            >
              Add Pages
            </button>
            <button
              type="button"
              className="rounded border border-violet-700 bg-violet-900/30 px-3 py-1.5 text-sm text-violet-300 hover:bg-violet-900/50 disabled:opacity-40"
              disabled={!canGroup || loading}
              title="Group selected pages"
              onClick={onGroupPages}
            >
              Group Pages
            </button>
            <button
              type="button"
              className="rounded border border-violet-700/70 px-3 py-1.5 text-sm text-violet-300 hover:bg-violet-900/30 disabled:opacity-40"
              disabled={!canUngroup || loading}
              title="Ungroup selected group"
              onClick={onUngroupPages}
            >
              Ungroup
            </button>
            <button
              type="button"
              className={`rounded border px-3 py-1.5 text-sm disabled:opacity-40 ${
                allPagesBordered
                  ? 'border-sky-600 bg-sky-900/30 text-sky-300 hover:bg-sky-900/50'
                  : 'border-zinc-700 hover:bg-zinc-800'
              }`}
              disabled={loading}
              title={
                allPagesBordered
                  ? 'Remove borders from all pages'
                  : 'Add border to all pages'
              }
              onClick={onToggleAllBorders}
            >
              {allPagesBordered ? 'Remove All Borders' : 'Border All Pages'}
            </button>
            <button
              type="button"
              className="rounded border border-emerald-700 bg-emerald-900/30 px-3 py-1.5 text-sm text-emerald-300 hover:bg-emerald-900/50 disabled:opacity-40"
              disabled={loading}
              onClick={onExport}
            >
              Export PDF
            </button>
          </>
        )}

        {!isEditing && (
          <button
            type="button"
            className="rounded bg-sky-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-sky-500"
            onClick={() => openInputRef.current?.click()}
          >
            Open PDF
          </button>
        )}
      </div>

      {isEditing && (
        <p className="min-w-28 text-right text-sm text-zinc-400">
          Page {pageNumber} of {totalPages}
          {selectedCount > 1 && (
            <span className="block text-xs text-sky-400/80">
              {selectedCount} selected
            </span>
          )}
        </p>
      )}
    </header>
  )
}
