"use client"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import type { SiteLink as SiteLinkConfig } from "@modules/layout/types"

export const siteLinkHref = (link: SiteLinkConfig): string =>
  link.type === "cms"
    ? `/p/${link.value.replace(/^\/+/, "")}`
    : link.value

const SiteLink = ({
  link,
  className,
}: {
  link: SiteLinkConfig
  className?: string
}) => {
  if (link.type === "external") {
    return (
      <a
        href={link.value}
        target="_blank"
        rel="noreferrer"
        className={className}
      >
        {link.label}
      </a>
    )
  }

  return (
    <LocalizedClientLink href={siteLinkHref(link)} className={className}>
      {link.label}
    </LocalizedClientLink>
  )
}

export default SiteLink
