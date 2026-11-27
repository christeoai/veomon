import {
  Button,
  FocusModal,
  Input,
  Label,
  Select,
  Text,
  Textarea,
} from "@medusajs/ui"
import { useEffect, useState } from "react"
import type { CmsPageStatus } from "../types"

export type PageSettingsValues = {
  title: string
  slug: string
  seoTitle: string
  seoDescription: string
  status: CmsPageStatus
}

const PageSettings = ({
  open,
  onOpenChange,
  values,
  saving,
  onSave,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  values: PageSettingsValues
  saving: boolean
  onSave: (next: PageSettingsValues) => void
}) => {
  const [draft, setDraft] = useState<PageSettingsValues>(values)

  useEffect(() => {
    if (open) {
      setDraft(values)
    }
  }, [open, values])

  const update = <K extends keyof PageSettingsValues>(
    key: K,
    value: PageSettingsValues[K]
  ) => setDraft((prev) => ({ ...prev, [key]: value }))

  return (
    <FocusModal open={open} onOpenChange={onOpenChange}>
      <FocusModal.Content>
        <FocusModal.Header>
          <Text weight="plus">Page settings</Text>
        </FocusModal.Header>
        <FocusModal.Body className="overflow-y-auto">
          <div className="mx-auto flex w-full max-w-lg flex-col gap-y-5 py-8">
            <div className="flex flex-col gap-y-2">
              <Label htmlFor="cms-settings-title" size="small" weight="plus">
                Title
              </Label>
              <Input
                id="cms-settings-title"
                value={draft.title}
                onChange={(event) => update("title", event.target.value)}
              />
            </div>

            <div className="flex flex-col gap-y-2">
              <Label htmlFor="cms-settings-slug" size="small" weight="plus">
                Slug
              </Label>
              <Input
                id="cms-settings-slug"
                value={draft.slug}
                onChange={(event) => update("slug", event.target.value)}
              />
              <Text size="small" className="text-ui-fg-muted">
                Served at /p/{draft.slug || "<slug>"}. The slug
                &quot;home&quot; overrides the storefront homepage.
              </Text>
            </div>

            <div className="flex flex-col gap-y-2">
              <Label size="small" weight="plus">
                Status
              </Label>
              <Select
                value={draft.status}
                onValueChange={(value) =>
                  update("status", value as CmsPageStatus)
                }
              >
                <Select.Trigger>
                  <Select.Value />
                </Select.Trigger>
                <Select.Content>
                  <Select.Item value="draft">Draft</Select.Item>
                  <Select.Item value="published">Published</Select.Item>
                </Select.Content>
              </Select>
            </div>

            <div className="flex flex-col gap-y-4 rounded-lg border border-ui-border-base p-4">
              <Text size="small" leading="compact" weight="plus">
                SEO
              </Text>
              <div className="flex flex-col gap-y-2">
                <Label htmlFor="cms-seo-title" size="small">
                  SEO title
                </Label>
                <Input
                  id="cms-seo-title"
                  value={draft.seoTitle}
                  onChange={(event) => update("seoTitle", event.target.value)}
                  placeholder={draft.title || "Defaults to the page title"}
                />
              </div>
              <div className="flex flex-col gap-y-2">
                <Label htmlFor="cms-seo-description" size="small">
                  SEO description
                </Label>
                <Textarea
                  id="cms-seo-description"
                  rows={3}
                  value={draft.seoDescription}
                  onChange={(event) =>
                    update("seoDescription", event.target.value)
                  }
                  placeholder="Shown in search results and social previews"
                />
              </div>
            </div>
          </div>
        </FocusModal.Body>
        <FocusModal.Footer>
          <div className="flex items-center justify-end gap-x-2">
            <Button
              size="small"
              variant="secondary"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              size="small"
              isLoading={saving}
              disabled={!draft.title.trim() || !draft.slug.trim()}
              onClick={() => onSave(draft)}
            >
              Save settings
            </Button>
          </div>
        </FocusModal.Footer>
      </FocusModal.Content>
    </FocusModal>
  )
}

export default PageSettings
