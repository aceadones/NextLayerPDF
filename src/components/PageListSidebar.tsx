import { memo, startTransition, useMemo, useState } from 'react'
import type { PageRef } from '../types/page-ref'
import {
  buildSidebarItems,
  getItemLabel,
  isItemSelected,
  type SidebarItem,
} from '../lib/page-move'

type PageListSidebarProps = {
  pages: PageRef[]
  selectedPageIds: string[]
  canMoveUp: boolean
  canMoveDown: boolean
  canMoveToTop: boolean
  canMoveToBottom: boolean
  onSelect: (id: string, shiftKey: boolean) => void
  onSelectGroup: (groupId: string) => void
  onRemove: (id: string) => void
  onToggleBorder: (id: string) => void
  onMove: (direction: 'up' | 'down' | 'top' | 'bottom') => void
}

const PageListRow = memo(function PageListRow({
  item,
  selected,
  onSelect,
  onSelectGroup,
  onRemove,
  onToggleBorder,
}: {
  item: SidebarItem
  selected: boolean
  onSelect: (id: string, shiftKey: boolean) => void
  onSelectGroup: (groupId: string) => void
  onRemove: (id: string) => void
  onToggleBorder: (id: string) => void
}) {
  const isGroup = item.type === 'group'
  const hasBorder = item.type === 'page' ? item.page.hasBorder : false

  return (
    <div
      className={`flex items-center gap-2 rounded-md border px-2 py-1.5 text-sm ${
        selected
          ? isGroup
            ? 'border-violet-500 bg-violet-500/10 text-violet-100'
            : 'border-sky-500 bg-sky-500/10 text-sky-100'
          : 'border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700'
      }`}
    >
      <button
        type="button"
        className="min-w-0 flex-1 truncate text-left"
        onClick={(event) => {
          if (isGroup) {
            onSelectGroup(item.groupId)
            return
          }
          onSelect(item.page.id, event.shiftKey)
        }}
      >
        {getItemLabel(item)}
      </button>

      {!isGroup && (
        <>
          <button
            type="button"
            className={`rounded px-1.5 py-0.5 text-xs ${
              hasBorder
                ? 'bg-sky-500/20 text-sky-300'
                : 'text-zinc-500 hover:bg-zinc-800 hover:text-zinc-300'
            }`}
            title={hasBorder ? 'Remove border' : 'Add border'}
            onClick={() => onToggleBorder(item.page.id)}
          >
            ▢
          </button>
          <button
            type="button"
            className="rounded px-1.5 py-0.5 text-xs text-red-400 hover:bg-zinc-800 hover:text-red-300"
            title="Remove page"
            onClick={() => onRemove(item.page.id)}
          >
            ×
          </button>
        </>
      )}
    </div>
  )
})

export function PageListSidebar({
  pages,
  selectedPageIds,
  canMoveUp,
  canMoveDown,
  canMoveToTop,
  canMoveToBottom,
  onSelect,
  onSelectGroup,
  onRemove,
  onToggleBorder,
  onMove,
}: PageListSidebarProps) {
  const [isMoving, setIsMoving] = useState(false)
  const sidebarItems = useMemo(() => buildSidebarItems(pages), [pages])
  const selectedPageIdSet = useMemo(
    () => new Set(selectedPageIds),
    [selectedPageIds],
  )

  const handleMove = (direction: 'up' | 'down' | 'top' | 'bottom') => {
    if (isMoving) {
      return
    }

    setIsMoving(true)
    startTransition(() => {
      onMove(direction)
      requestAnimationFrame(() => setIsMoving(false))
    })
  }

  const moveDisabled = isMoving

  return (
    <aside className="flex w-64 shrink-0 flex-col border-r border-zinc-800 bg-zinc-950">
      <div className="border-b border-zinc-800 px-4 py-3">
        <h2 className="text-sm font-medium text-zinc-300">Pages</h2>
        <p className="text-xs text-zinc-500">
          {pages.length} total · Shift+click to select range
        </p>
      </div>

      <div className="border-b border-zinc-800 px-3 py-2">
        <div className="grid grid-cols-2 gap-1">
          <button
            type="button"
            className="rounded border border-zinc-700 px-2 py-1 text-xs hover:bg-zinc-800 disabled:opacity-40"
            disabled={moveDisabled || !canMoveUp}
            title="Move selection up"
            onClick={() => handleMove('up')}
          >
            ↑ Up
          </button>
          <button
            type="button"
            className="rounded border border-zinc-700 px-2 py-1 text-xs hover:bg-zinc-800 disabled:opacity-40"
            disabled={moveDisabled || !canMoveDown}
            title="Move selection down"
            onClick={() => handleMove('down')}
          >
            ↓ Down
          </button>
          <button
            type="button"
            className="rounded border border-zinc-700 px-2 py-1 text-xs hover:bg-zinc-800 disabled:opacity-40"
            disabled={moveDisabled || !canMoveToTop}
            title="Move selection to top"
            onClick={() => handleMove('top')}
          >
            ⇤ Top
          </button>
          <button
            type="button"
            className="rounded border border-zinc-700 px-2 py-1 text-xs hover:bg-zinc-800 disabled:opacity-40"
            disabled={moveDisabled || !canMoveToBottom}
            title="Move selection to bottom"
            onClick={() => handleMove('bottom')}
          >
            ⇥ Bottom
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2">
        <div className="flex flex-col gap-1">
          {sidebarItems.map((item) => (
            <PageListRow
              key={item.type === 'group' ? item.groupId : item.page.id}
              item={item}
              selected={isItemSelected(item, selectedPageIdSet)}
              onSelect={onSelect}
              onSelectGroup={onSelectGroup}
              onRemove={onRemove}
              onToggleBorder={onToggleBorder}
            />
          ))}
        </div>
      </div>
    </aside>
  )
}
