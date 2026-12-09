import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Image from "next/image"

import { HOME_HERO } from "../../content"

const Hero = () => {
  return (
    <section className="relative w-full border-b border-ui-border-base bg-ui-bg-subtle">
      <div className="relative h-[70vh] min-h-[420px] w-full overflow-hidden">
        <Image
          src={HOME_HERO.image}
          alt="Gold jewellery arranged on silk"
          fill
          priority
          sizes="100vw"
          className="object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#f7f3ec]/95 via-[#f7f3ec]/70 to-transparent" />
        <div className="absolute inset-0 flex items-center">
          <div className="content-container">
            <div className="max-w-[32rem] flex flex-col gap-y-6">
              <span className="txt-compact-small-plus uppercase tracking-[0.18em] text-ui-fg-muted">
                {HOME_HERO.eyebrow}
              </span>
              <h1 className="text-3xl small:text-5xl leading-[1.05] font-normal tracking-tight text-ui-fg-base">
                {HOME_HERO.title}
              </h1>
              <p className="text-base small:text-lg leading-relaxed text-ui-fg-subtle max-w-[26rem]">
                {HOME_HERO.description}
              </p>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-3 pt-2">
                <LocalizedClientLink
                  href={HOME_HERO.primaryCta.href}
                  className="inline-flex items-center justify-center h-12 px-8 bg-black text-white txt-compact-small-plus uppercase tracking-[0.12em] hover:bg-gray-800 transition-colors"
                >
                  {HOME_HERO.primaryCta.label}
                </LocalizedClientLink>
                <LocalizedClientLink
                  href={HOME_HERO.secondaryCta.href}
                  className="txt-compact-small-plus uppercase tracking-[0.12em] text-ui-fg-base border-b border-ui-fg-base pb-1 hover:text-ui-fg-subtle hover:border-ui-fg-subtle transition-colors"
                >
                  {HOME_HERO.secondaryCta.label}
                </LocalizedClientLink>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default Hero
