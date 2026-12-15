"use client"

import { ChevronDownMini } from "@medusajs/icons"
import { useEffect, useState } from "react"
import type { ArticleHeading } from "../lib/article"

const ArticleTableOfContents = ({
  headings,
  mode = "responsive",
}: {
  headings: ArticleHeading[]
  mode?: "mobile" | "desktop" | "responsive"
}) => {
  const [activeId, setActiveId] = useState(headings[0]?.id)

  useEffect(() => {
    const headingElements = headings
      .map((heading) => document.getElementById(heading.id))
      .filter((element): element is HTMLElement => element !== null)

    if (!headingElements.length) {
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const visibleHeadings = entries
          .filter((entry) => entry.isIntersecting)
          .sort(
            (first, second) =>
              first.boundingClientRect.top - second.boundingClientRect.top
          )

        if (visibleHeadings[0]) {
          setActiveId(visibleHeadings[0].target.id)
        }
      },
      { rootMargin: "-15% 0px -70% 0px", threshold: 0 }
    )

    headingElements.forEach((element) => observer.observe(element))
    return () => observer.disconnect()
  }, [headings])

  if (!headings.length) {
    return null
  }

  const links = headings.map((heading) => (
    <li key={heading.id}>
      <a
        href={`#${heading.id}`}
        aria-current={activeId === heading.id ? "location" : undefined}
        className={`block border-l py-1 pl-3 text-small-regular transition-colors ${
          activeId === heading.id
            ? "border-ui-border-interactive text-ui-fg-base"
            : "border-ui-border-base text-ui-fg-muted hover:text-ui-fg-base"
        }`}
      >
        {heading.title}
      </a>
    </li>
  ))

  return (
    <>
      <details
        className={`group border-y border-ui-border-base py-3 ${
          mode === "desktop" ? "hidden" : "lg:hidden"
        }`}
      >
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between txt-compact-small-plus text-ui-fg-base [&::-webkit-details-marker]:hidden">
          In this article
          <ChevronDownMini className="h-4 w-4 transition-transform group-open:rotate-180" />
        </summary>
        <nav aria-label="Article contents">
          <ol className="mt-2 flex flex-col gap-y-1">{links}</ol>
        </nav>
      </details>

      <nav
        className={
          mode === "mobile"
            ? "hidden"
            : mode === "desktop"
            ? "block"
            : "hidden lg:block"
        }
        aria-label="Article contents"
        data-testid="article-table-of-contents"
      >
        <h2 className="txt-compact-small-plus text-ui-fg-base">
          In this article
        </h2>
        <ol className="mt-4 flex flex-col gap-y-1">{links}</ol>
      </nav>
    </>
  )
}

export default ArticleTableOfContents
