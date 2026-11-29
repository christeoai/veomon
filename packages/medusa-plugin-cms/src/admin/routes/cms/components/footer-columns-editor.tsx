import { Button, Input, Label, Select, Text } from "@medusajs/ui"
import type {
  CmsPageSummary,
  FooterColumnSource,
  SiteFooterColumn,
} from "../types"
import LinkListEditor from "./link-list-editor"
import ListControls, { moveItem } from "./list-controls"

const EMPTY_COLUMN: SiteFooterColumn = {
  title: "",
  source: "links",
  links: [],
}

const FooterColumnsEditor = ({
  columns,
  onChange,
  cmsPages,
}: {
  columns: SiteFooterColumn[]
  onChange: (columns: SiteFooterColumn[]) => void
  cmsPages: CmsPageSummary[]
}) => {
  const update = (index: number, patch: Partial<SiteFooterColumn>) =>
    onChange(
      columns.map((column, columnIndex) =>
        columnIndex === index ? { ...column, ...patch } : column
      )
    )

  return (
    <div className="flex flex-col gap-y-3">
      {columns.map((column, index) => (
        <div
          key={index}
          className="flex flex-col gap-y-3 rounded-lg border border-ui-border-base p-3"
        >
          <div className="flex items-start gap-x-2">
            <div className="grid flex-1 grid-cols-1 gap-3 small:grid-cols-2">
              <div className="flex flex-col gap-y-1">
                <Label size="small">Column title</Label>
                <Input
                  size="small"
                  value={column.title}
                  placeholder="Customer service"
                  onChange={(event) =>
                    update(index, { title: event.target.value })
                  }
                />
              </div>

              <div className="flex flex-col gap-y-1">
                <Label size="small">Content</Label>
                <Select
                  value={column.source}
                  onValueChange={(value) =>
                    update(index, { source: value as FooterColumnSource })
                  }
                >
                  <Select.Trigger>
                    <Select.Value />
                  </Select.Trigger>
                  <Select.Content>
                    <Select.Item value="links">Custom links</Select.Item>
                    <Select.Item value="categories">
                      Product categories (live)
                    </Select.Item>
                    <Select.Item value="collections">
                      Collections (live)
                    </Select.Item>
                  </Select.Content>
                </Select>
              </div>
            </div>

            <ListControls
              index={index}
              count={columns.length}
              onMove={(from, to) => onChange(moveItem(columns, from, to))}
              onRemove={(target) =>
                onChange(columns.filter((_, columnIndex) => columnIndex !== target))
              }
            />
          </div>

          {column.source === "links" ? (
            <LinkListEditor
              links={column.links}
              cmsPages={cmsPages}
              onChange={(links) => update(index, { links })}
            />
          ) : (
            <Text size="small" className="text-ui-fg-muted">
              {column.source === "categories"
                ? "Filled from the product categories in Medusa when the page renders, so new categories appear without editing the layout."
                : "Filled from the collections in Medusa when the page renders, so new collections appear without editing the layout."}
            </Text>
          )}
        </div>
      ))}

      <div>
        <Button
          type="button"
          size="small"
          variant="secondary"
          onClick={() => onChange([...columns, { ...EMPTY_COLUMN }])}
        >
          Add column
        </Button>
      </div>
    </div>
  )
}

export default FooterColumnsEditor
