import { ArrowDownMini, ArrowUpMini, Trash } from "@medusajs/icons"
import { IconButton } from "@medusajs/ui"

export const moveItem = <T,>(items: T[], from: number, to: number): T[] => {
  if (to < 0 || to >= items.length) {
    return items
  }

  const next = [...items]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)

  return next
}

const ListControls = ({
  index,
  count,
  onMove,
  onRemove,
}: {
  index: number
  count: number
  onMove: (from: number, to: number) => void
  onRemove: (index: number) => void
}) => (
  <div className="flex shrink-0 items-center gap-x-1">
    <IconButton
      size="small"
      variant="transparent"
      aria-label="Move up"
      disabled={index === 0}
      onClick={() => onMove(index, index - 1)}
    >
      <ArrowUpMini />
    </IconButton>
    <IconButton
      size="small"
      variant="transparent"
      aria-label="Move down"
      disabled={index === count - 1}
      onClick={() => onMove(index, index + 1)}
    >
      <ArrowDownMini />
    </IconButton>
    <IconButton
      size="small"
      variant="transparent"
      aria-label="Remove"
      onClick={() => onRemove(index)}
    >
      <Trash />
    </IconButton>
  </div>
)

export default ListControls
