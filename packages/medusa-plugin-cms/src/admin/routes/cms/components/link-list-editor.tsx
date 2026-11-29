import { Button, Input, Label, Select, Text } from "@medusajs/ui"
import type { CmsPageSummary, SiteLink, SiteLinkType } from "../types"
import ListControls, { moveItem } from "./list-controls"

export const linkError = (link: SiteLink): string | null => {
  if (!link.label.trim()) {
    return "Add a label"
  }

  if (!link.value.trim()) {
    return "Choose a destination"
  }

  if (link.type === "internal" && !link.value.startsWith("/")) {
    return "Storefront routes start with /, for example /store"
  }

  if (link.type === "external" && !/^https?:\/\/\S+$/i.test(link.value)) {
    return "External links need a full http(s) URL"
  }

  if (link.type === "cms" && link.value.includes("/")) {
    return "CMS links use the page slug, without a slash"
  }

  return null
}

const emptyLink = (): SiteLink => ({ label: "", type: "internal", value: "" })

const destinationLabel: Record<SiteLinkType, string> = {
  internal: "Storefront route",
  cms: "CMS page",
  external: "External URL",
}

const LinkListEditor = ({
  links,
  onChange,
  cmsPages,
}: {
  links: SiteLink[]
  onChange: (links: SiteLink[]) => void
  cmsPages: CmsPageSummary[]
}) => {
  const update = (index: number, patch: Partial<SiteLink>) =>
    onChange(
      links.map((link, linkIndex) =>
        linkIndex === index ? { ...link, ...patch } : link
      )
    )

  return (
    <div className="flex flex-col gap-y-3">
      {links.map((link, index) => {
        const error = linkError(link)

        return (
          <div
            key={index}
            className="flex items-start gap-x-2 rounded-lg border border-ui-border-base p-3"
          >
            <div className="grid flex-1 grid-cols-1 gap-3 small:grid-cols-2">
              <div className="flex flex-col gap-y-1">
                <Label size="small">Label</Label>
                <Input
                  size="small"
                  value={link.label}
                  placeholder="Shop all"
                  onChange={(event) => update(index, { label: event.target.value })}
                />
              </div>

              <div className="flex flex-col gap-y-1">
                <Label size="small">Link type</Label>
                <Select
                  value={link.type}
                  onValueChange={(value) =>
                    update(index, {
                      type: value as SiteLinkType,
                      value: value === link.type ? link.value : "",
                    })
                  }
                >
                  <Select.Trigger>
                    <Select.Value />
                  </Select.Trigger>
                  <Select.Content>
                    <Select.Item value="internal">Storefront route</Select.Item>
                    <Select.Item value="cms">CMS page</Select.Item>
                    <Select.Item value="external">External URL</Select.Item>
                  </Select.Content>
                </Select>
              </div>

              <div className="flex flex-col gap-y-1 small:col-span-2">
                <Label size="small">{destinationLabel[link.type]}</Label>
                {link.type === "cms" ? (
                  <Select
                    value={link.value || undefined}
                    onValueChange={(value) => update(index, { value })}
                  >
                    <Select.Trigger>
                      <Select.Value placeholder="Choose a CMS page" />
                    </Select.Trigger>
                    <Select.Content>
                      {cmsPages.map((page) => (
                        <Select.Item key={page.id} value={page.slug}>
                          /p/{page.slug}
                        </Select.Item>
                      ))}
                    </Select.Content>
                  </Select>
                ) : (
                  <Input
                    size="small"
                    value={link.value}
                    placeholder={
                      link.type === "internal"
                        ? "/store"
                        : "https://example.com"
                    }
                    onChange={(event) =>
                      update(index, { value: event.target.value })
                    }
                  />
                )}
                {error && (
                  <Text size="small" className="text-ui-fg-error">
                    {error}
                  </Text>
                )}
              </div>
            </div>

            <ListControls
              index={index}
              count={links.length}
              onMove={(from, to) => onChange(moveItem(links, from, to))}
              onRemove={(target) =>
                onChange(links.filter((_, linkIndex) => linkIndex !== target))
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
          onClick={() => onChange([...links, emptyLink()])}
        >
          Add link
        </Button>
      </div>
    </div>
  )
}

export default LinkListEditor
