import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Image from "next/image"

import { HOME_EDITORIAL } from "../../content"

const Editorial = () => {
  return (
    <section className="border-y border-ui-border-base bg-ui-bg-subtle">
      <div className="content-container">
        <div className="grid small:grid-cols-2 small:gap-x-16 items-center py-12 small:py-20">
          <div className="relative aspect-[4/3] small:aspect-[4/5] w-full overflow-hidden bg-ui-bg-base">
            <Image
              src={HOME_EDITORIAL.image}
              alt="Stacking rings worn on a hand"
              fill
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-cover"
            />
          </div>
          <div className="max-w-[32rem] flex flex-col gap-y-6 pt-10 small:pt-0">
            <span className="txt-compact-small-plus uppercase tracking-[0.18em] text-ui-fg-muted">
              {HOME_EDITORIAL.eyebrow}
            </span>
            <h2 className="text-2xl small:text-3xl font-normal leading-tight text-ui-fg-base">
              {HOME_EDITORIAL.title}
            </h2>
            <p className="txt-medium leading-relaxed text-ui-fg-subtle">
              {HOME_EDITORIAL.description}
            </p>
            <ul className="flex flex-col divide-y divide-ui-border-base border-y border-ui-border-base">
              {HOME_EDITORIAL.points.map((point) => (
                <li
                  key={point}
                  className="py-3 txt-compact-small-plus text-ui-fg-base"
                >
                  {point}
                </li>
              ))}
            </ul>
            <LocalizedClientLink
              href={HOME_EDITORIAL.cta.href}
              className="self-start inline-flex items-center gap-x-2 txt-compact-small-plus uppercase tracking-[0.12em] text-ui-fg-base border-b border-ui-fg-base pb-1 hover:text-ui-fg-subtle hover:border-ui-fg-subtle transition-colors"
            >
              {HOME_EDITORIAL.cta.label}
            </LocalizedClientLink>
          </div>
        </div>
      </div>
    </section>
  )
}

export default Editorial
