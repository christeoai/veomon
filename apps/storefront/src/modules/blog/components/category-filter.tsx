import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { clx } from "@modules/common/components/ui"
import type { BlogCategory } from "@lib/data/blog"

export default function CategoryFilter({
  categories,
  active,
}: {
  categories: BlogCategory[]
  active?: string
}) {
  const items = [
    { handle: undefined, name: "All" },
    ...categories.map((category) => ({
      handle: category.handle,
      name: category.name,
    })),
  ]

  return (
    <div className="flex flex-wrap items-center gap-2">
      {items.map((item) => {
        const isActive = active ? item.handle === active : !item.handle

        return (
          <LocalizedClientLink
            key={item.handle ?? "all"}
            href={item.handle ? `/blog?category=${item.handle}` : "/blog"}
            className={clx(
              "rounded-full border px-4 py-2 txt-compact-small transition-colors",
              isActive
                ? "border-ui-fg-base bg-ui-fg-base text-white"
                : "border-ui-border-base text-ui-fg-subtle hover:border-ui-fg-base hover:text-ui-fg-base"
            )}
          >
            {item.name}
          </LocalizedClientLink>
        )
      })}
    </div>
  )
}
