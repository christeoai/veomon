import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { ReactNode } from "react"

/** Renders an internal (localized) link or a plain anchor for external URLs. */
export default function CmsLink({
  href,
  className,
  children,
}: {
  href?: string | null
  className?: string
  children: ReactNode
}) {
  if (!href) {
    return <>{children}</>
  }

  if (/^https?:\/\//i.test(href)) {
    return (
      <a href={href} className={className} rel="noreferrer noopener">
        {children}
      </a>
    )
  }

  return (
    <LocalizedClientLink href={href} className={className}>
      {children}
    </LocalizedClientLink>
  )
}
