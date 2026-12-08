import { Text } from "@modules/common/components/ui"

import type { ContentPageCopy } from "../content"

export const ContentParagraph = ({
  children,
}: {
  children: React.ReactNode
}) => <p className="txt-medium text-ui-fg-subtle">{children}</p>

export const ContentSectionBlock = ({
  heading,
  children,
}: {
  heading: string
  children: React.ReactNode
}) => (
  <section className="flex flex-col gap-y-3 border-t border-ui-border-base pt-8">
    <h2 className="txt-compact-large-plus">{heading}</h2>
    {children}
  </section>
)

export const ContentPage = ({
  copy,
  children,
}: {
  copy: ContentPageCopy
  /** Rendered after the intro and before the template sections. */
  children?: React.ReactNode
}) => (
  <div
    className="content-container py-12 small:py-16"
    data-testid="content-page"
  >
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-y-10">
      <header className="flex flex-col gap-y-4">
        <h1 className="text-2xl-regular text-balance">{copy.title}</h1>
        <Text className="txt-large text-ui-fg-subtle">{copy.intro}</Text>
      </header>

      {children}

      {copy.sections?.map((section) => (
        <ContentSectionBlock key={section.heading} heading={section.heading}>
          {section.body?.map((paragraph) => (
            <ContentParagraph key={paragraph}>{paragraph}</ContentParagraph>
          ))}
          {section.items && (
            <ul className="flex list-disc flex-col gap-y-2 pl-5 txt-medium text-ui-fg-subtle">
              {section.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
        </ContentSectionBlock>
      ))}
    </div>
  </div>
)

export default ContentPage
