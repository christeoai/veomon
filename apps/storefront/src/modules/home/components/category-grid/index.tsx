import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Image from "next/image"

import { HOME_CATEGORIES } from "../../content"

const CategoryGrid = () => {
  return (
    <section className="content-container py-12 small:py-20">
      <div className="flex items-end justify-between mb-8 small:mb-12">
        <h2 className="text-xl small:text-2xl font-normal text-ui-fg-base">
          Shop by category
        </h2>
        <LocalizedClientLink
          href="/store"
          className="txt-compact-small-plus uppercase tracking-[0.12em] text-ui-fg-subtle hover:text-ui-fg-base transition-colors"
        >
          View all
        </LocalizedClientLink>
      </div>
      <ul className="grid grid-cols-2 small:grid-cols-4 gap-x-4 gap-y-8 small:gap-x-6">
        {HOME_CATEGORIES.map((category) => (
          <li key={category.title} className="min-w-0">
            <LocalizedClientLink href={category.href} className="group block">
              <div className="relative aspect-[4/5] w-full overflow-hidden bg-ui-bg-subtle">
                <Image
                  src={category.image}
                  alt={category.title}
                  fill
                  sizes="(max-width: 1024px) 50vw, 25vw"
                  className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                />
              </div>
              <div className="flex flex-col gap-y-1 mt-4 border-b border-ui-border-base pb-3">
                <span className="txt-compact-medium-plus text-ui-fg-base">
                  {category.title}
                </span>
                <span className="txt-compact-small text-ui-fg-muted">
                  {category.caption}
                </span>
              </div>
            </LocalizedClientLink>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default CategoryGrid
