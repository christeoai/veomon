import type { Config, CustomFieldRender } from "@puckeditor/core"
import type { CSSProperties, ReactNode } from "react"
import MediaField from "../components/media-field"

const labelStyle: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "10px 20px",
  borderRadius: 6,
  background: "#111827",
  color: "#ffffff",
  fontSize: 13,
  fontWeight: 600,
  textDecoration: "none",
}

const headingStyle: CSSProperties = {
  margin: 0,
  fontSize: 30,
  lineHeight: 1.15,
  fontWeight: 700,
  letterSpacing: "-0.01em",
}

const subheadingStyle: CSSProperties = {
  margin: 0,
  fontSize: 16,
  lineHeight: 1.5,
  opacity: 0.75,
}

const mutedNote: CSSProperties = {
  margin: 0,
  fontSize: 12,
  color: "#6b7280",
}

const imageBox = (url?: string): CSSProperties => ({
  position: "relative",
  width: "100%",
  minHeight: 220,
  borderRadius: 12,
  background: "#f3f4f6",
  backgroundColor: "#f3f4f6",
  backgroundImage: url ? `url("${url}")` : undefined,
  backgroundSize: "cover",
  backgroundPosition: "center",
})

const imageField = (label: string) => ({
  type: "custom" as const,
  label,
  render: (({ value, onChange, readOnly }) => (
    <MediaField value={value} onChange={onChange} readOnly={readOnly} />
  )) as CustomFieldRender<string>,
})

const Section = ({
  children,
  style,
}: {
  children: ReactNode
  style?: CSSProperties
}) => (
  <section
    style={{
      display: "flex",
      flexDirection: "column",
      gap: 16,
      padding: "36px 28px",
      fontFamily: "Inter, system-ui, sans-serif",
      ...style,
    }}
  >
    {children}
  </section>
)

export const cmsPuckConfig: Config = {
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
        imageUrl: "",
        buttonLabel: "Shop the collection",
        buttonHref: "/store",
        align: "left",
      },
      fields: {
        heading: { type: "text", label: "Heading" },
        subheading: { type: "textarea", label: "Subheading" },
        imageUrl: imageField("Background image"),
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
      render: ({ heading, subheading, imageUrl, buttonLabel, align }) => (
        <Section
          style={{
            ...imageBox(String(imageUrl ?? "")),
            justifyContent: "center",
            gap: 14,
            minHeight: 320,
            alignItems:
              align === "center"
                ? "center"
                : align === "right"
                ? "flex-end"
                : "flex-start",
            textAlign:
              align === "center"
                ? "center"
                : align === "right"
                ? "right"
                : "left",
            color: imageUrl ? "#ffffff" : "#111827",
            textShadow: imageUrl ? "0 1px 12px rgba(0,0,0,0.35)" : undefined,
          }}
        >
          <h1 style={headingStyle}>{heading}</h1>
          {subheading && <p style={subheadingStyle}>{subheading}</p>}
          {buttonLabel && <span style={labelStyle}>{buttonLabel}</span>}
        </Section>
      ),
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
      render: ({ heading, productIds, categoryId, limit, columns }) => {
        const count = Math.max(
          1,
          Math.min(Number(limit) || Number(columns) || 3, 4)
        )
        const binding = categoryId
          ? `Category: ${categoryId}`
          : productIds
          ? `Products: ${productIds}`
          : "No products bound"

        return (
          <Section>
            <div
              style={{
                display: "flex",
                alignItems: "baseline",
                justifyContent: "space-between",
                gap: 12,
              }}
            >
              <h2 style={{ ...headingStyle, fontSize: 22 }}>{heading}</h2>
              <span style={mutedNote}>{binding}</span>
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: `repeat(${Math.min(count, 4)}, minmax(0, 1fr))`,
                gap: 16,
              }}
            >
              {Array.from({ length: Math.min(count, 4) }).map((_, index) => (
                <div
                  key={index}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 10,
                    padding: 12,
                    border: "1px solid #e5e7eb",
                    borderRadius: 10,
                  }}
                >
                  <div
                    style={{
                      height: 140,
                      borderRadius: 8,
                      background: "#f3f4f6",
                    }}
                  />
                  <div
                    style={{
                      height: 10,
                      width: "70%",
                      borderRadius: 999,
                      background: "#e5e7eb",
                    }}
                  />
                  <span style={mutedNote}>Live price and stock</span>
                </div>
              ))}
            </div>
            <span style={mutedNote}>
              Product cards pull regional pricing, inventory and add-to-cart on
              the storefront.
            </span>
          </Section>
        )
      },
    },

    ImageTextSplit: {
      label: "Image + text split",
      defaultProps: {
        heading: "Designed in the studio",
        body: "Every piece starts with the material. We work with mills we have known for years.",
        imageUrl: "",
        imagePosition: "left",
        buttonLabel: "",
        buttonHref: "",
      },
      fields: {
        heading: { type: "text", label: "Heading" },
        body: { type: "textarea", label: "Body" },
        imageUrl: imageField("Image"),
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
      render: ({ heading, body, imageUrl, imagePosition, buttonLabel }) => (
        <Section
          style={{
            flexDirection: imagePosition === "right" ? "row-reverse" : "row",
            alignItems: "center",
            gap: 28,
          }}
        >
          <div style={{ flex: 1, ...imageBox(String(imageUrl ?? "")) }} />
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              gap: 12,
            }}
          >
            <h2 style={{ ...headingStyle, fontSize: 24 }}>{heading}</h2>
            <p style={subheadingStyle}>{body}</p>
            {buttonLabel && <span style={labelStyle}>{buttonLabel}</span>}
          </div>
        </Section>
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
        <Section>
          <div
            style={{
              maxWidth: 720,
              margin: "0 auto",
              width: "100%",
              display: "flex",
              flexDirection: "column",
              gap: 10,
            }}
          >
            {String(content ?? "")
              .split(/\n{2,}/)
              .map((block, index) => (
                <p
                  key={index}
                  style={{
                    margin: 0,
                    fontSize: block.startsWith("## ") ? 22 : 15,
                    fontWeight: block.startsWith("## ") ? 700 : 400,
                    whiteSpace: "pre-wrap",
                    lineHeight: 1.6,
                    color: block.startsWith("## ") ? "#111827" : "#4b5563",
                  }}
                >
                  {block.replace(/^##\s+/, "")}
                </p>
              ))}
          </div>
        </Section>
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
      render: ({ heading, items }) => (
        <Section>
          <div
            style={{
              maxWidth: 720,
              margin: "0 auto",
              width: "100%",
              display: "flex",
              flexDirection: "column",
              gap: 16,
            }}
          >
            <h2 style={{ ...headingStyle, fontSize: 24 }}>{heading}</h2>
            {(Array.isArray(items) ? items : []).map((item, index) => (
              <div
                key={index}
                style={{
                  borderTop: "1px solid #e5e7eb",
                  paddingTop: 12,
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                }}
              >
                <span style={{ fontSize: 15, fontWeight: 600 }}>
                  {String(item?.question ?? "")}
                </span>
                <span style={subheadingStyle}>{String(item?.answer ?? "")}</span>
              </div>
            ))}
          </div>
        </Section>
      ),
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
      render: ({ heading, subheading, buttonLabel, tone }) => {
        const tones: Record<string, CSSProperties> = {
          dark: { background: "#111827", color: "#ffffff" },
          light: { background: "#f3f4f6", color: "#111827" },
          accent: { background: "#1e3a8a", color: "#ffffff" },
        }

        return (
          <Section style={{ padding: "24px 28px" }}>
            <div
              style={{
                ...tones[String(tone ?? "dark")],
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 12,
                padding: "44px 24px",
                borderRadius: 12,
                textAlign: "center",
              }}
            >
              <h2 style={{ ...headingStyle, fontSize: 24 }}>{heading}</h2>
              {subheading && (
                <p style={{ ...subheadingStyle, maxWidth: 520 }}>
                  {subheading}
                </p>
              )}
              {buttonLabel && (
                <span
                  style={{
                    ...labelStyle,
                    background: "#ffffff",
                    color: "#111827",
                  }}
                >
                  {buttonLabel}
                </span>
              )}
            </div>
          </Section>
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
        const backgrounds: Record<string, CSSProperties> = {
          transparent: {},
          subtle: { background: "#f9fafb" },
          dark: { background: "#111827", color: "#ffffff" },
        }
        const paddings: Record<string, string> = {
          none: "0px",
          small: "16px",
          medium: "36px",
          large: "64px",
        }
        const widths: Record<string, number | undefined> = {
          narrow: 720,
          default: 1120,
          wide: 1400,
          full: undefined,
        }

        return (
          <div
            style={{
              ...backgrounds[String(background ?? "transparent")],
              padding: `${paddings[String(padding ?? "medium")]} 24px`,
              fontFamily: "Inter, system-ui, sans-serif",
            }}
          >
            <div
              style={{
                maxWidth: widths[String(width ?? "default")],
                margin: "0 auto",
                display: "flex",
                flexDirection: "column",
                gap: 8,
              }}
            >
              <Content />
            </div>
          </div>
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
        const gaps: Record<string, number> = {
          small: 16,
          medium: 28,
          large: 48,
        }
        const alignments: Record<string, CSSProperties["alignItems"]> = {
          top: "start",
          center: "center",
          bottom: "end",
        }
        const count = columns === "3" ? 3 : 2

        return (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))`,
              alignItems: alignments[String(verticalAlign ?? "top")],
              gap: gaps[String(gap ?? "medium")],
              padding: "24px 28px",
              fontFamily: "Inter, system-ui, sans-serif",
            }}
          >
            <div>
              <First />
            </div>
            <div>
              <Second />
            </div>
            {count === 3 && (
              <div>
                <Third />
              </div>
            )}
          </div>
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
          style={{
            height: Math.max(0, Number(height) || 0),
            background:
              "repeating-linear-gradient(45deg, #f3f4f6 0, #f3f4f6 8px, #ffffff 8px, #ffffff 16px)",
          }}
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
      render: ({ inset, spacing }) => (
        <div
          style={{
            padding: inset === "full" ? 0 : "0 28px",
            margin: `${Number(spacing) || 0}px 0`,
          }}
        >
          <hr
            style={{
              margin: 0,
              border: 0,
              borderTop: "1px solid #e5e7eb",
            }}
          />
        </div>
      ),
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
        const sizes: Record<string, number> = { h1: 36, h2: 28, h3: 22 }
        const centered = align === "center"

        return (
          <Section
            style={{
              textAlign: centered ? "center" : "left",
              alignItems: centered ? "center" : "flex-start",
            }}
          >
            <h2
              style={{
                ...headingStyle,
                fontSize: sizes[String(level ?? "h2")],
              }}
            >
              {heading}
            </h2>
            {subheading && (
              <p style={{ ...subheadingStyle, maxWidth: 640 }}>{subheading}</p>
            )}
          </Section>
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

        return (
          <Section>
            {heading && <h2 style={{ ...headingStyle, fontSize: 24 }}>{heading}</h2>}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))`,
                gap: 16,
              }}
            >
              {(Array.isArray(items) ? items : []).map((item, index) => (
                <div
                  key={index}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                    padding: 18,
                    borderRadius: 12,
                    border: "1px solid #e5e7eb",
                  }}
                >
                  <span
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 999,
                      background: "#111827",
                      color: "#ffffff",
                      fontSize: 13,
                      fontWeight: 600,
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {index + 1}
                  </span>
                  <span style={{ fontSize: 15, fontWeight: 600 }}>
                    {String(item?.title ?? "")}
                  </span>
                  <span style={subheadingStyle}>
                    {String(item?.description ?? "")}
                  </span>
                </div>
              ))}
            </div>
          </Section>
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
            imageUrl: imageField("Image"),
            caption: { type: "text", label: "Caption" },
          },
          defaultItemProps: { imageUrl: "", caption: "Caption" },
          getItemSummary: (item) => String(item.caption ?? "Image"),
        },
      },
      render: ({ heading, columns, items }) => {
        const count = Math.min(Math.max(Number(columns) || 3, 2), 4)

        return (
          <Section>
            {heading && <h2 style={{ ...headingStyle, fontSize: 24 }}>{heading}</h2>}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))`,
                gap: 16,
              }}
            >
              {(Array.isArray(items) ? items : []).map((item, index) => (
                <div
                  key={index}
                  style={{ display: "flex", flexDirection: "column", gap: 8 }}
                >
                  <div style={imageBox(String(item?.imageUrl ?? ""))} />
                  {item?.caption && (
                    <span style={mutedNote}>{String(item.caption)}</span>
                  )}
                </div>
              ))}
            </div>
          </Section>
        )
      },
    },
  },
}
