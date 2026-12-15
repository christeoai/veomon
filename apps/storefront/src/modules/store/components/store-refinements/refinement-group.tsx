"use client"

import { ChevronDownMini } from "@medusajs/icons"
import clsx from "clsx"
import { useRefinementList } from "react-instantsearch"

type RefinementGroupProps = {
  attribute: string
  title: string
  collapsible?: boolean
}

const RefinementGroup = ({
  attribute,
  title,
  collapsible = false,
}: RefinementGroupProps) => {
  const { items, refine } = useRefinementList({
    attribute,
    limit: 20,
    sortBy: ["count:desc", "name:asc"],
  })

  if (!items.length) {
    return null
  }

  const refinementList = (
    <ul className="flex flex-col gap-y-2 pr-6">
      {items.map((item) => (
        <li key={item.value}>
          <label className="flex cursor-pointer items-start gap-x-2">
            <input
              type="checkbox"
              checked={item.isRefined}
              onChange={() => refine(item.value)}
              className="mt-1 shrink-0 accent-ui-fg-interactive"
              data-testid={`refinement-${attribute}`}
            />
            <span
              className={clsx("text-small-regular min-w-0 break-words", {
                "text-ui-fg-base": item.isRefined,
                "text-ui-fg-subtle": !item.isRefined,
              })}
            >
              {item.label}
            </span>
            <span className="text-small-regular shrink-0 text-ui-fg-muted">
              ({item.count})
            </span>
          </label>
        </li>
      ))}
    </ul>
  )

  if (collapsible) {
    return (
      <details className="group flex flex-col gap-y-3">
        <summary
          className="flex min-h-11 cursor-pointer list-none items-center justify-between pr-6 text-left txt-compact-small-plus text-ui-fg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-border-interactive [&::-webkit-details-marker]:hidden"
          data-testid={`refinement-group-toggle-${attribute}`}
        >
          {title}
          <span className="flex h-7 w-7 items-center justify-center text-ui-fg-muted transition-transform duration-150 group-open:rotate-180">
            <ChevronDownMini />
          </span>
        </summary>
        {refinementList}
      </details>
    )
  }

  return (
    <div className="flex flex-col gap-y-3">
      <span className="txt-compact-small-plus text-ui-fg-subtle">
        {title}
      </span>
      {refinementList}
    </div>
  )
}

export default RefinementGroup
