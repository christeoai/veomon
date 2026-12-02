import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Swatch } from "@medusajs/icons"
import {
  Button,
  Container,
  Heading,
  Input,
  Label,
  Text,
  Textarea,
  toast,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { MediaField } from "medusa-admin-media"
import { useEffect, useState } from "react"
import { sdk } from "../../../lib/sdk"
import FooterColumnsEditor from "../components/footer-columns-editor"
import LinkListEditor, { linkError } from "../components/link-list-editor"
import ListControls, { moveItem } from "../components/list-controls"
import {
  DEFAULT_SITE_LAYOUT,
  type CmsPageSummary,
  type SiteLayoutInput,
  type SiteLayoutRecord,
  type SiteSocialLink,
} from "../types"

const EMPTY_SOCIAL_LINK: SiteSocialLink = { label: "", href: "" }

const toDraft = (record: SiteLayoutRecord | null): SiteLayoutInput => {
  if (!record) {
    return DEFAULT_SITE_LAYOUT
  }

  return {
    brand_name: record.brand_name,
    logo_url: record.logo_url ?? "",
    vat_number: record.vat_number ?? "",
    company_address: record.company_address ?? "",
    announcement: record.announcement ?? "",
    nav_links: record.nav_links ?? [],
    footer_columns: record.footer_columns ?? [],
    social_links: record.social_links ?? [],
    copyright: record.copyright ?? "",
  }
}

const socialLinkError = (link: SiteSocialLink): string | null => {
  if (!link.label.trim()) {
    return "Add a network name"
  }

  if (!/^https?:\/\/\S+$/i.test(link.href.trim())) {
    return "Social links need a full http(s) URL"
  }

  return null
}

const SiteLayoutPage = () => {
  const queryClient = useQueryClient()
  const [draft, setDraft] = useState<SiteLayoutInput>(DEFAULT_SITE_LAYOUT)

  const layoutQuery = useQuery({
    queryKey: ["cms-layout"],
    queryFn: () =>
      sdk.client.fetch<{ layout: SiteLayoutRecord | null }>("/admin/cms/layout"),
  })

  const pagesQuery = useQuery({
    queryKey: ["cms-pages"],
    queryFn: () =>
      sdk.client.fetch<{ pages: CmsPageSummary[] }>("/admin/cms/pages", {
        query: { limit: 100 },
      }),
  })

  const layout = layoutQuery.data?.layout ?? null

  useEffect(() => {
    if (layoutQuery.data) {
      setDraft(toDraft(layoutQuery.data.layout))
    }
  }, [layoutQuery.data])

  const save = useMutation({
    mutationFn: (values: SiteLayoutInput) =>
      sdk.client.fetch<{ layout: SiteLayoutRecord }>("/admin/cms/layout", {
        method: "POST",
        body: {
          ...values,
          logo_url: values.logo_url.trim() || null,
          announcement: values.announcement.trim() || null,
          copyright: values.copyright.trim() || null,
        },
      }),
    onSuccess: () => {
      toast.success("Site layout saved")
      queryClient.invalidateQueries({ queryKey: ["cms-layout"] })
    },
    onError: (error: Error) =>
      toast.error(error.message || "Could not save the site layout"),
  })

  const update = <K extends keyof SiteLayoutInput>(
    key: K,
    value: SiteLayoutInput[K]
  ) => setDraft((previous) => ({ ...previous, [key]: value }))

  const errors = [
    ...draft.nav_links.map(linkError),
    ...draft.footer_columns.flatMap((column) =>
      column.source === "links" ? column.links.map(linkError) : []
    ),
    ...draft.social_links.map(socialLinkError),
  ].filter((error): error is string => Boolean(error))

  const invalid = !draft.brand_name.trim() || errors.length > 0

  if (layoutQuery.isLoading) {
    return (
      <Container>
        <Text size="small" className="text-ui-fg-muted">
          Loading site layout...
        </Text>
      </Container>
    )
  }

  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
        <div className="flex flex-col gap-y-1">
          <Heading level="h1">Site layout</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Header and footer content for the storefront. Cart, search, account
            and region controls stay in code.
          </Text>
        </div>
        <div className="flex items-center gap-x-2">
          {layout?.updated_at && (
            <Text size="small" className="text-ui-fg-muted">
              Saved {new Date(layout.updated_at).toLocaleString()}
            </Text>
          )}
          <Button
            size="small"
            isLoading={save.isPending}
            disabled={invalid}
            onClick={() => save.mutate(draft)}
          >
            Save layout
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-y-6 px-6 py-6">
        <section className="flex flex-col gap-y-3">
          <div className="flex flex-col gap-y-1">
            <Text size="small" leading="compact" weight="plus">
              Brand
            </Text>
            <Text size="small" className="text-ui-fg-muted">
              Shown in the header and as the footer brand. A blank logo falls
              back to the brand name.
            </Text>
          </div>

          <div className="grid grid-cols-1 gap-4 small:grid-cols-2">
            <div className="flex flex-col gap-y-1">
              <Label size="small">Brand name</Label>
              <Input
                size="small"
                value={draft.brand_name}
                onChange={(event) => update("brand_name", event.target.value)}
              />
              {!draft.brand_name.trim() && (
                <Text size="small" className="text-ui-fg-error">
                  Add a brand name
                </Text>
              )}
            </div>
            <div className="flex flex-col gap-y-1">
              <Label size="small">Announcement bar</Label>
              <Input
                size="small"
                value={draft.announcement}
                placeholder="Free shipping over 50 EUR"
                onChange={(event) => update("announcement", event.target.value)}
              />
              <Text size="small" className="text-ui-fg-muted">
                Leave empty to hide the bar above the header.
              </Text>
            </div>
          </div>

          <div className="flex flex-col gap-y-1">
            <Label size="small">Logo</Label>
            <MediaField
              value={draft.logo_url}
              onChange={(value) => update("logo_url", value)}
              uploadHint="Pick a transparent image for the header."
            />
          </div>

        </section>

        <section className="flex flex-col gap-y-3">
          <div className="flex flex-col gap-y-1">
            <Text size="small" leading="compact" weight="plus">
              Invoice details
            </Text>
            <Text size="small" className="text-ui-fg-muted">
              Printed under the brand name on customer invoices. Leave a field
              empty to omit it.
            </Text>
          </div>

          <div className="grid grid-cols-1 gap-4 small:grid-cols-2">
            <div className="flex flex-col gap-y-1">
              <Label size="small">VAT number</Label>
              <Input
                size="small"
                value={draft.vat_number}
                placeholder="DK12345678"
                onChange={(event) => update("vat_number", event.target.value)}
              />
            </div>
            <div className="flex flex-col gap-y-1">
              <Label size="small">Company address</Label>
              <Textarea
                rows={3}
                value={draft.company_address}
                placeholder={"Street 1\n10115 Berlin\nGermany"}
                onChange={(event) =>
                  update("company_address", event.target.value)
                }
              />
              <Text size="small" className="text-ui-fg-muted">
                One line per row.
              </Text>
            </div>
          </div>
        </section>

        <section className="flex flex-col gap-y-3">
          <div className="flex flex-col gap-y-1">
            <Text size="small" leading="compact" weight="plus">
              Header navigation
            </Text>
            <Text size="small" className="text-ui-fg-muted">
              Links next to search and the cart. Account and cart stay in code,
              so they are not listed here.
            </Text>
          </div>
          <LinkListEditor
            links={draft.nav_links}
            cmsPages={pagesQuery.data?.pages ?? []}
            onChange={(links) => update("nav_links", links)}
          />
        </section>

        <section className="flex flex-col gap-y-3">
          <div className="flex flex-col gap-y-1">
            <Text size="small" leading="compact" weight="plus">
              Footer columns
            </Text>
            <Text size="small" className="text-ui-fg-muted">
              Categories and collections columns are read from Medusa and
              refresh within a minute, so new ones show up without editing the
              layout.
            </Text>
          </div>
          <FooterColumnsEditor
            columns={draft.footer_columns}
            cmsPages={pagesQuery.data?.pages ?? []}
            onChange={(columns) => update("footer_columns", columns)}
          />
        </section>

        <section className="flex flex-col gap-y-3">
          <div className="flex flex-col gap-y-1">
            <Text size="small" leading="compact" weight="plus">
              Social links
            </Text>
            <Text size="small" className="text-ui-fg-muted">
              Rendered as plain links in the footer.
            </Text>
          </div>

          <div className="flex flex-col gap-y-3">
            {draft.social_links.map((social, index) => {
              const error = socialLinkError(social)

              return (
                <div key={index} className="flex items-start gap-x-2">
                  <div className="grid flex-1 grid-cols-1 gap-3 small:grid-cols-2">
                    <div className="flex flex-col gap-y-1">
                      <Label size="small">Network</Label>
                      <Input
                        size="small"
                        value={social.label}
                        placeholder="Instagram"
                        onChange={(event) =>
                          update(
                            "social_links",
                            draft.social_links.map((entry, entryIndex) =>
                              entryIndex === index
                                ? { ...entry, label: event.target.value }
                                : entry
                            )
                          )
                        }
                      />
                    </div>
                    <div className="flex flex-col gap-y-1">
                      <Label size="small">URL</Label>
                      <Input
                        size="small"
                        value={social.href}
                        placeholder="https://instagram.com/your-store"
                        onChange={(event) =>
                          update(
                            "social_links",
                            draft.social_links.map((entry, entryIndex) =>
                              entryIndex === index
                                ? { ...entry, href: event.target.value }
                                : entry
                            )
                          )
                        }
                      />
                      {error && (
                        <Text size="small" className="text-ui-fg-error">
                          {error}
                        </Text>
                      )}
                    </div>
                  </div>
                  <ListControls
                    index={index}
                    count={draft.social_links.length}
                    onMove={(from, to) =>
                      update("social_links", moveItem(draft.social_links, from, to))
                    }
                    onRemove={(target) =>
                      update(
                        "social_links",
                        draft.social_links.filter(
                          (_, entryIndex) => entryIndex !== target
                        )
                      )
                    }
                  />
                </div>
              )
            })}

            <div>
              <Button
                type="button"
                size="small"
                variant="secondary"
                onClick={() =>
                  update("social_links", [
                    ...draft.social_links,
                    { ...EMPTY_SOCIAL_LINK },
                  ])
                }
              >
                Add social link
              </Button>
            </div>
          </div>
        </section>

        <section className="flex flex-col gap-y-2">
          <Text size="small" leading="compact" weight="plus">
            Copyright
          </Text>
          <Input
            size="small"
            value={draft.copyright}
            placeholder={`© ${new Date().getFullYear()} ${draft.brand_name || "Your store"}. All rights reserved.`}
            onChange={(event) => update("copyright", event.target.value)}
          />
          <Text size="small" className="text-ui-fg-muted">
            Leave empty to use the default text with the current year.
          </Text>
        </section>

        {errors.length > 0 && (
          <Textarea
            readOnly
            rows={Math.min(errors.length + 1, 6)}
            value={`Fix ${errors.length} link issue(s) before saving:\n${[
              ...new Set(errors),
            ].join("\n")}`}
            className="text-ui-fg-error"
          />
        )}

        <div className="flex justify-end">
          <Button
            size="small"
            isLoading={save.isPending}
            disabled={invalid}
            onClick={() => save.mutate(draft)}
          >
            Save layout
          </Button>
        </div>
      </div>
    </Container>
  )
}

export const config = defineRouteConfig({
  label: "Site layout",
  icon: Swatch,
})

export default SiteLayoutPage
