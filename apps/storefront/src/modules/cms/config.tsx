import { HttpTypes } from "@medusajs/types"
import { Text } from "@modules/common/components/ui"
import type { Config } from "@puckeditor/core"
import Image from "next/image"
import CmsLink from "./components/cms-link"
import ProductShowcaseCard from "./components/product-showcase-card"
import { CmsRenderMetadata, parseIdList } from "./types"

const buttonClass =
  "inline-flex h-11 items-center justify-center rounded-md bg-gray-900 px-6 txt-compact-medium-plus text-white transition-colors hover:bg-gray-800"

const gridCols: Record<string, string> = {
  "2": "grid-cols-1 small:grid-cols-2",
  "3": "grid-cols-1 small:grid-cols-2 large:grid-cols-3",
  "4": "grid-cols-1 small:grid-cols-2 large:grid-cols-4",
}

const alignClass: Record<string, string> = {
  left: "items-start text-left",
  center: "items-center text-center",
  right: "items-end text-right",
}

const showProducts = (
  props: { productIds?: string; categoryId?: string; limit?: number },
  metadata?: CmsRenderMetadata
): HttpTypes.StoreProduct[] => {
  if (!metadata) {
    return []
  }

  const limit = Number(props.limit) > 0 ? Number(props.limit) : 4
  const categoryId = String(props.categoryId ?? "").trim()
  const ids = parseIdList(props.productIds)

  if (categoryId) {
    return (metadata.productsByCategory[categoryId] ?? []).slice(0, limit)
  }

  if (ids.length) {
    return ids
      .map((id) => metadata.products.find((product) => product.id === id))
      .filter((product): product is HttpTypes.StoreProduct => Boolean(product))
      .slice(0, limit)
  }

  return metadata.products.slice(0, limit)
}

const renderRichText = (content?: string | null) => {
  const blocks = String(content ?? "")
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)

  return blocks.map((block, index) => {
    if (block.startsWith("## ")) {
      return (
        <h2 key={index} className="txt-compact-large-plus">
          {block.replace(/^##\s+/, "")}
        </h2>
      )
    }

    if (block.startsWith("- ")) {
      return (
        <ul key={index} className="list-disc pl-5 flex flex-col gap-y-1">
          {block
            .split("\n")
            .filter((line) => line.startsWith("- "))
            .map((line, lineIndex) => (
              <li key={lineIndex} className="txt-medium text-ui-fg-subtle">
                {line.replace(/^-\s+/, "")}
              </li>
            ))}
        </ul>
      )
    }

    return (
      <p key={index} className="txt-medium text-ui-fg-subtle">
        {block}
      </p>
    )
  })
}

export const cmsConfig: Config = {
  categories: {
    layout: {
      title: "Layout",
      components: ["Section", "Columns", "Spacer", "Divider"],
    },
    hero: { title: "Hero", components: ["HeroBanner"] },
    commerce: { title: "Commerce", components: ["ProductShowcase"] },
    content: {
      title: "Content",
      components: [
        "Heading",
        "ImageTextSplit",
        "RichText",
        "FeatureGrid",
        "ImageGallery",
        "FAQAccordion",
      ],
    },
    cta: { title: "Call to action", components: ["CTABanner"] },
  },
  components: {
    HeroBanner: {
      label: "Hero banner",
      defaultProps: {
        heading: "Built for everyday wear",
        subheading: "Considered essentials, made to last.",
        buttonLabel: "Shop the collection",
        buttonHref: "/store",
        align: "left",
      },
      fields: {
        heading: { type: "text", label: "Heading" },
        subheading: { type: "textarea", label: "Subheading" },
        imageUrl: { type: "text", label: "Background image URL" },
        buttonLabel: { type: "text", label: "Button label" },
        buttonHref: { type: "text", label: "Button link" },
        align: {
          type: "radio",
          label: "Alignment",
          options: [
            { label: "Left", value: "left" },
            { label: "Center", value: "center" },
            { label: "Right", value: "right" },
          ],
        },
      },
      render: ({ heading, subheading, imageUrl, buttonLabel, buttonHref, align }) => {
        const alignment = alignClass[String(align ?? "left")] ?? alignClass.left

        return (
          <section className="relative w-full overflow-hidden bg-ui-bg-subtle">
            {imageUrl && (
              <Image
                src={String(imageUrl)}
                alt=""
                fill
                sizes="100vw"
                className="object-cover"
              />
            )}
            <div
              className={
                imageUrl
                  ? "absolute inset-0 bg-black/35"
                  : "absolute inset-0 bg-ui-bg-subtle"
              }
            />
            <div className="relative content-container flex min-h-[420px] flex-col justify-center gap-y-5 py-16">
              <div
                className={`flex max-w-2xl flex-col gap-y-4 ${alignment} ${
                  imageUrl ? "text-white" : "text-ui-fg-base"
                }`}
              >
                <h1 className="txt-compact-xlarge-plus">{heading}</h1>
                {subheading && (
                  <Text className="txt-large">{String(subheading)}</Text>
                )}
                {buttonLabel && (
                  <CmsLink href={String(buttonHref ?? "")} className={buttonClass}>
                    {buttonLabel}
                  </CmsLink>
                )}
              </div>
            </div>
          </section>
        )
      },
    },

    ProductShowcase: {
      label: "Product showcase",
      defaultProps: {
        heading: "Featured products",
        productIds: "",
        categoryId: "",
        limit: 3,
        columns: "3",
        ctaLabel: "View all",
        ctaHref: "/store",
      },
      fields: {
        heading: { type: "text", label: "Heading" },
        productIds: {
          type: "text",
          label: "Product IDs (comma separated)",
        },
        categoryId: { type: "text", label: "Category ID (optional)" },
        limit: { type: "number", label: "Max products", min: 1, max: 12 },
        columns: {
          type: "radio",
          label: "Columns",
          options: [
            { label: "2", value: "2" },
            { label: "3", value: "3" },
            { label: "4", value: "4" },
          ],
        },
        ctaLabel: { type: "text", label: "Link label" },
        ctaHref: { type: "text", label: "Link href" },
      },
      render: ({ heading, productIds, categoryId, limit, columns, ctaLabel, ctaHref, puck }) => {
        // Puck exposes the metadata passed to <Render /> as `puck.metadata`.
        const products = showProducts(
          { productIds, categoryId, limit },
          puck?.metadata as unknown as CmsRenderMetadata | undefined
        )

        return (
          <section className="content-container flex flex-col gap-y-8 py-12 small:py-16">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 className="txt-compact-large-plus">{heading}</h2>
              {ctaLabel && (
                <CmsLink
                  href={String(ctaHref ?? "")}
                  className="txt-compact-small-plus text-ui-fg-muted underline underline-offset-4 hover:text-ui-fg-base"
                >
                  {ctaLabel}
                </CmsLink>
              )}
            </div>

            {products.length === 0 ? (
              <Text className="txt-medium text-ui-fg-subtle">
                Bind products or a category in the page editor to show them here.
              </Text>
            ) : (
              <div
                className={`grid gap-6 ${
                  gridCols[String(columns ?? "3")] ?? gridCols["3"]
                }`}
              >
                {products.map((product) => (
                  <ProductShowcaseCard key={product.id} product={product} />
                ))}
              </div>
            )}
          </section>
        )
      },
    },

    ImageTextSplit: {
      label: "Image + text split",
      defaultProps: {
        heading: "Designed in the studio",
        body: "Every piece starts with the material.",
        imageUrl: "",
        imagePosition: "left",
        buttonLabel: "",
        buttonHref: "",
      },
      fields: {
        heading: { type: "text", label: "Heading" },
        body: { type: "textarea", label: "Body" },
        imageUrl: { type: "text", label: "Image URL" },
        imagePosition: {
          type: "radio",
          label: "Image position",
          options: [
            { label: "Left", value: "left" },
            { label: "Right", value: "right" },
          ],
        },
        buttonLabel: { type: "text", label: "Button label" },
        buttonHref: { type: "text", label: "Button link" },
      },
      render: ({ heading, body, imageUrl, imagePosition, buttonLabel, buttonHref }) => (
        <section className="content-container py-12 small:py-16">
          <div className="grid grid-cols-1 items-center gap-8 small:grid-cols-2 small:gap-12">
            <div
              className={`relative aspect-[4/3] w-full overflow-hidden rounded-large bg-ui-bg-subtle ${
                imagePosition === "right" ? "small:order-last" : ""
              }`}
            >
              {imageUrl && (
                <Image
                  src={String(imageUrl)}
                  alt={String(heading ?? "")}
                  fill
                  sizes="(max-width: 1024px) 100vw, 600px"
                  className="object-cover"
                />
              )}
            </div>
            <div className="flex flex-col gap-y-4">
              <h2 className="txt-compact-large-plus">{heading}</h2>
              <Text className="txt-medium text-ui-fg-subtle">{String(body ?? "")}</Text>
              {buttonLabel && (
                <CmsLink href={String(buttonHref ?? "")} className={buttonClass}>
                  {buttonLabel}
                </CmsLink>
              )}
            </div>
          </div>
        </section>
      ),
    },

    RichText: {
      label: "Rich text",
      defaultProps: {
        content:
          "## A section heading\n\nWrite your story here. Blank lines create new paragraphs.\n\n- Use a dash for bullet points",
      },
      fields: {
        content: { type: "textarea", label: "Content" },
      },
      render: ({ content }) => (
        <section className="content-container py-10">
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-y-4">
            {renderRichText(content)}
          </div>
        </section>
      ),
    },

    FAQAccordion: {
      label: "FAQ accordion",
      defaultProps: {
        heading: "Frequently asked questions",
        items: [
          {
            question: "How long does shipping take?",
            answer: "Orders ship within 1-2 business days.",
          },
        ],
      },
      fields: {
        heading: { type: "text", label: "Heading" },
        items: {
          type: "array",
          label: "Questions",
          arrayFields: {
            question: { type: "text", label: "Question" },
            answer: { type: "textarea", label: "Answer" },
          },
          defaultItemProps: { question: "Question", answer: "Answer" },
          getItemSummary: (item) => String(item.question ?? "Question"),
        },
      },
      render: ({ heading, items }) => {
        const entries = Array.isArray(items) ? items : []

        return (
          <section className="content-container py-12">
            <div className="mx-auto flex w-full max-w-3xl flex-col gap-y-6">
              <h2 className="txt-compact-large-plus">{heading}</h2>
              <div className="flex flex-col divide-y divide-ui-border-base border-y border-ui-border-base">
                {entries.map((item, index) => (
                  <details key={index} className="group py-4">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 txt-compact-medium-plus">
                      {String(item?.question ?? "")}
                      <span className="txt-large text-ui-fg-muted group-open:rotate-45 transition-transform">
                        +
                      </span>
                    </summary>
                    <Text className="mt-3 txt-medium text-ui-fg-subtle">
                      {String(item?.answer ?? "")}
                    </Text>
                  </details>
                ))}
              </div>
            </div>
          </section>
        )
      },
    },

    CTABanner: {
      label: "CTA banner",
      defaultProps: {
        heading: "Join the list",
        subheading: "Early access to new arrivals and restocks.",
        buttonLabel: "Get started",
        buttonHref: "/store",
        tone: "dark",
      },
      fields: {
        heading: { type: "text", label: "Heading" },
        subheading: { type: "textarea", label: "Subheading" },
        buttonLabel: { type: "text", label: "Button label" },
        buttonHref: { type: "text", label: "Button link" },
        tone: {
          type: "radio",
          label: "Tone",
          options: [
            { label: "Dark", value: "dark" },
            { label: "Light", value: "light" },
            { label: "Accent", value: "accent" },
          ],
        },
      },
      render: ({ heading, subheading, buttonLabel, buttonHref, tone }) => {
        const tones: Record<string, string> = {
          dark: "bg-gray-900 text-white",
          light: "bg-ui-bg-subtle text-ui-fg-base",
          accent: "bg-ui-bg-interactive text-ui-fg-on-color",
        }

        return (
          <section className="content-container py-12">
            <div
              className={`flex flex-col items-center gap-y-5 rounded-large px-6 py-14 text-center ${
                tones[String(tone ?? "dark")] ?? tones.dark
              }`}
            >
              <h2 className="txt-compact-large-plus">{heading}</h2>
              {subheading && (
                <Text className="max-w-xl txt-medium opacity-80">
                  {String(subheading)}
                </Text>
              )}
              {buttonLabel && (
                <CmsLink
                  href={String(buttonHref ?? "")}
                  className="inline-flex h-11 items-center justify-center rounded-md bg-white px-6 txt-compact-medium-plus text-gray-900 transition-colors hover:bg-gray-100"
                >
                  {buttonLabel}
                </CmsLink>
              )}
            </div>
          </section>
        )
      },
    },

    Section: {
      label: "Section",
      defaultProps: {
        content: [],
        background: "transparent",
        padding: "medium",
        width: "default",
      },
      fields: {
        content: { type: "slot" },
        background: {
          type: "radio",
          label: "Background",
          options: [
            { label: "Transparent", value: "transparent" },
            { label: "Subtle", value: "subtle" },
            { label: "Dark", value: "dark" },
          ],
        },
        padding: {
          type: "radio",
          label: "Vertical padding",
          options: [
            { label: "None", value: "none" },
            { label: "Small", value: "small" },
            { label: "Medium", value: "medium" },
            { label: "Large", value: "large" },
          ],
        },
        width: {
          type: "radio",
          label: "Content width",
          options: [
            { label: "Narrow", value: "narrow" },
            { label: "Default", value: "default" },
            { label: "Wide", value: "wide" },
            { label: "Full", value: "full" },
          ],
        },
      },
      render: ({ content: Content, background, padding, width }) => {
        const backgrounds: Record<string, string> = {
          transparent: "",
          subtle: "bg-ui-bg-subtle",
          dark: "bg-gray-900 text-white",
        }
        const paddings: Record<string, string> = {
          none: "py-0",
          small: "py-4",
          medium: "py-8",
          large: "py-16",
        }
        const widths: Record<string, string> = {
          narrow: "mx-auto w-full max-w-3xl px-6",
          default: "content-container",
          wide: "mx-auto w-full max-w-[1400px] px-6",
          full: "w-full px-6",
        }

        return (
          <section
            className={backgrounds[String(background ?? "transparent")]}
          >
            <div
              className={`${widths[String(width ?? "default")]} ${
                paddings[String(padding ?? "medium")]
              }`}
            >
              <Content />
            </div>
          </section>
        )
      },
    },

    Columns: {
      label: "Columns",
      defaultProps: {
        columns: "2",
        gap: "medium",
        verticalAlign: "top",
        first: [],
        second: [],
        third: [],
      },
      fields: {
        columns: {
          type: "radio",
          label: "Columns",
          options: [
            { label: "2", value: "2" },
            { label: "3", value: "3" },
          ],
        },
        gap: {
          type: "radio",
          label: "Gap",
          options: [
            { label: "Small", value: "small" },
            { label: "Medium", value: "medium" },
            { label: "Large", value: "large" },
          ],
        },
        verticalAlign: {
          type: "radio",
          label: "Vertical alignment",
          options: [
            { label: "Top", value: "top" },
            { label: "Center", value: "center" },
            { label: "Bottom", value: "bottom" },
          ],
        },
        first: { type: "slot" },
        second: { type: "slot" },
        third: { type: "slot", label: "Third column (used with 3 columns)" },
      },
      render: ({
        columns,
        gap,
        verticalAlign,
        first: First,
        second: Second,
        third: Third,
      }) => {
        const gaps: Record<string, string> = {
          small: "gap-4",
          medium: "gap-8",
          large: "gap-12",
        }
        const alignments: Record<string, string> = {
          top: "items-start",
          center: "items-center",
          bottom: "items-end",
        }
        const layouts: Record<string, string> = {
          "2": "grid-cols-1 small:grid-cols-2",
          "3": "grid-cols-1 small:grid-cols-3",
        }

        return (
          <section className="content-container py-8">
            <div
              className={`grid ${layouts[String(columns ?? "2")] ?? layouts["2"]} ${
                gaps[String(gap ?? "medium")] ?? gaps.medium
              } ${alignments[String(verticalAlign ?? "top")] ?? alignments.top}`}
            >
              <div className="flex flex-col">
                <First />
              </div>
              <div className="flex flex-col">
                <Second />
              </div>
              {columns === "3" && (
                <div className="flex flex-col">
                  <Third />
                </div>
              )}
            </div>
          </section>
        )
      },
    },

    Spacer: {
      label: "Spacer",
      defaultProps: { height: 48 },
      fields: {
        height: { type: "number", label: "Height (px)", min: 0, max: 320, step: 8 },
      },
      render: ({ height }) => (
        <div
          aria-hidden
          style={{ height: Math.max(0, Number(height) || 0) }}
        />
      ),
    },

    Divider: {
      label: "Divider",
      defaultProps: { inset: "contained", spacing: 24 },
      fields: {
        inset: {
          type: "radio",
          label: "Width",
          options: [
            { label: "Contained", value: "contained" },
            { label: "Full width", value: "full" },
          ],
        },
        spacing: {
          type: "number",
          label: "Vertical spacing (px)",
          min: 0,
          max: 160,
          step: 4,
        },
      },
      render: ({ inset, spacing }) => {
        const margin = Math.max(0, Number(spacing) || 0)

        return (
          <div
            className={inset === "full" ? "w-full" : "content-container"}
            style={{ marginTop: margin, marginBottom: margin }}
          >
            <hr className="border-t border-ui-border-base" />
          </div>
        )
      },
    },

    Heading: {
      label: "Heading",
      defaultProps: {
        heading: "Section heading",
        subheading: "Optional supporting copy for this section.",
        level: "h2",
        align: "left",
      },
      fields: {
        heading: { type: "text", label: "Heading" },
        subheading: { type: "textarea", label: "Subheading" },
        level: {
          type: "radio",
          label: "Size",
          options: [
            { label: "Large", value: "h1" },
            { label: "Medium", value: "h2" },
            { label: "Small", value: "h3" },
          ],
        },
        align: {
          type: "radio",
          label: "Alignment",
          options: [
            { label: "Left", value: "left" },
            { label: "Center", value: "center" },
          ],
        },
      },
      render: ({ heading, subheading, level, align }) => {
        const sizes: Record<string, string> = {
          h1: "txt-compact-xlarge-plus",
          h2: "txt-compact-large-plus",
          h3: "txt-compact-medium-plus",
        }
        const centered = align === "center"

        return (
          <section className="content-container py-10">
            <div
              className={`flex max-w-3xl flex-col gap-y-3 ${
                centered ? "mx-auto items-center text-center" : ""
              }`}
            >
              <h2 className={sizes[String(level ?? "h2")] ?? sizes.h2}>
                {heading}
              </h2>
              {subheading && (
                <Text className="txt-medium text-ui-fg-subtle">
                  {String(subheading)}
                </Text>
              )}
            </div>
          </section>
        )
      },
    },

    FeatureGrid: {
      label: "Feature grid",
      defaultProps: {
        heading: "Why shop with us",
        columns: "3",
        items: [
          {
            title: "Free shipping",
            description: "On every order over the threshold.",
          },
          {
            title: "Easy returns",
            description: "30 days to change your mind.",
          },
          {
            title: "Built to last",
            description: "Materials chosen for the long run.",
          },
        ],
      },
      fields: {
        heading: { type: "text", label: "Heading" },
        columns: {
          type: "radio",
          label: "Columns",
          options: [
            { label: "2", value: "2" },
            { label: "3", value: "3" },
            { label: "4", value: "4" },
          ],
        },
        items: {
          type: "array",
          label: "Features",
          arrayFields: {
            title: { type: "text", label: "Title" },
            description: { type: "textarea", label: "Description" },
          },
          defaultItemProps: {
            title: "Feature",
            description: "Describe the benefit.",
          },
          getItemSummary: (item) => String(item.title ?? "Feature"),
        },
      },
      render: ({ heading, columns, items }) => {
        const count = Math.min(Math.max(Number(columns) || 3, 2), 4)
        const layouts: Record<string, string> = {
          "2": "grid-cols-1 small:grid-cols-2",
          "3": "grid-cols-1 small:grid-cols-3",
          "4": "grid-cols-1 small:grid-cols-2 large:grid-cols-4",
        }

        return (
          <section className="content-container py-12">
            <div className="flex flex-col gap-y-8">
              {heading && <h2 className="txt-compact-large-plus">{heading}</h2>}
              <div className={`grid gap-6 ${layouts[String(count)]}`}>
                {(Array.isArray(items) ? items : []).map((item, index) => (
                  <div
                    key={index}
                    className="flex flex-col gap-y-3 rounded-large border border-ui-border-base p-6"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ui-bg-interactive txt-compact-small-plus text-ui-fg-on-color">
                      {index + 1}
                    </span>
                    <span className="txt-compact-medium-plus">
                      {String(item?.title ?? "")}
                    </span>
                    <Text className="txt-medium text-ui-fg-subtle">
                      {String(item?.description ?? "")}
                    </Text>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )
      },
    },

    ImageGallery: {
      label: "Image gallery",
      defaultProps: {
        heading: "From the studio",
        columns: "3",
        items: [
          { imageUrl: "", caption: "Image one" },
          { imageUrl: "", caption: "Image two" },
          { imageUrl: "", caption: "Image three" },
        ],
      },
      fields: {
        heading: { type: "text", label: "Heading" },
        columns: {
          type: "radio",
          label: "Columns",
          options: [
            { label: "2", value: "2" },
            { label: "3", value: "3" },
            { label: "4", value: "4" },
          ],
        },
        items: {
          type: "array",
          label: "Images",
          arrayFields: {
            imageUrl: { type: "text", label: "Image URL" },
            caption: { type: "text", label: "Caption" },
          },
          defaultItemProps: { imageUrl: "", caption: "Caption" },
          getItemSummary: (item) => String(item.caption ?? "Image"),
        },
      },
      render: ({ heading, columns, items }) => {
        const count = Math.min(Math.max(Number(columns) || 3, 2), 4)
        const layouts: Record<string, string> = {
          "2": "grid-cols-1 small:grid-cols-2",
          "3": "grid-cols-1 small:grid-cols-3",
          "4": "grid-cols-1 small:grid-cols-2 large:grid-cols-4",
        }

        return (
          <section className="content-container py-12">
            <div className="flex flex-col gap-y-8">
              {heading && <h2 className="txt-compact-large-plus">{heading}</h2>}
              <div className={`grid gap-4 ${layouts[String(count)]}`}>
                {(Array.isArray(items) ? items : []).map((item, index) => (
                  <figure key={index} className="flex flex-col gap-y-2">
                    <div className="relative aspect-square w-full overflow-hidden rounded-large bg-ui-bg-subtle">
                      {item?.imageUrl && (
                        <Image
                          src={String(item.imageUrl)}
                          alt={String(item.caption ?? "")}
                          fill
                          sizes="(max-width: 1024px) 100vw, 400px"
                          className="object-cover"
                        />
                      )}
                    </div>
                    {item?.caption && (
                      <figcaption className="txt-small text-ui-fg-muted">
                        {String(item.caption)}
                      </figcaption>
                    )}
                  </figure>
                ))}
              </div>
            </div>
          </section>
        )
      },
    },
  },
}
