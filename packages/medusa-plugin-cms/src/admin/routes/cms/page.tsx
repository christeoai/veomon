import { defineRouteConfig } from "@medusajs/admin-sdk"
import { DocumentText, PencilSquare, Plus, Trash } from "@medusajs/icons"
import {
  Badge,
  Button,
  Container,
  FocusModal,
  Heading,
  Input,
  Label,
  Table,
  Text,
  toast,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { sdk } from "../../lib/sdk"
import type { CmsPage } from "./types"

const formatDate = (value?: string | null) =>
  value
    ? new Intl.DateTimeFormat("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      }).format(new Date(value))
    : "-"

const toSlug = (value: string) =>
  value
    .toLowerCase()
    .trim()
    .replace(/['"]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")

const CmsPagesPage = () => {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [createOpen, setCreateOpen] = useState(false)
  const [title, setTitle] = useState("")
  const [slug, setSlug] = useState("")

  const pagesQuery = useQuery({
    queryKey: ["cms-pages"],
    queryFn: () =>
      sdk.client.fetch<{ pages: CmsPage[]; count: number }>(
        "/admin/cms/pages",
        { query: { limit: 100 } }
      ),
  })

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["cms-pages"] })
  }

  const createPage = useMutation({
    mutationFn: () =>
      sdk.client.fetch<{ page: CmsPage }>("/admin/cms/pages", {
        method: "POST",
        body: { title, slug: slug || toSlug(title) },
      }),
    onSuccess: ({ page }) => {
      toast.success("Page created")
      refresh()
      setCreateOpen(false)
      setTitle("")
      setSlug("")
      navigate(`/cms/${page.id}`)
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const deletePage = useMutation({
    mutationFn: (id: string) =>
      sdk.client.fetch(`/admin/cms/pages/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      toast.success("Page deleted")
      refresh()
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const pages = pagesQuery.data?.pages ?? []

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <div className="flex flex-col gap-y-1">
          <Heading level="h1">CMS pages</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Build storefront pages visually, save drafts and publish when ready.
          </Text>
        </div>
        <Button size="small" onClick={() => setCreateOpen(true)}>
          <Plus />
          Create page
        </Button>
      </div>

      <Table>
        <Table.Header>
          <Table.Row>
            <Table.HeaderCell>Title</Table.HeaderCell>
            <Table.HeaderCell>Status</Table.HeaderCell>
            <Table.HeaderCell>Blocks</Table.HeaderCell>
            <Table.HeaderCell>Published</Table.HeaderCell>
            <Table.HeaderCell>Updated</Table.HeaderCell>
            <Table.HeaderCell />
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {pages.length === 0 && (
            <Table.Row>
              <Table.Cell>
                <Text size="small" className="text-ui-fg-subtle">
                  {pagesQuery.isLoading
                    ? "Loading pages..."
                    : "No pages yet. Create your first page."}
                </Text>
              </Table.Cell>
            </Table.Row>
          )}
          {pages.map((page) => (
            <Table.Row key={page.id}>
              <Table.Cell>
                <div className="flex flex-col">
                  <Text size="small" leading="compact" weight="plus">
                    {page.title}
                  </Text>
                  <Text
                    size="small"
                    leading="compact"
                    className="text-ui-fg-subtle"
                  >
                    /p/{page.slug}
                  </Text>
                </div>
              </Table.Cell>
              <Table.Cell>
                <Badge
                  size="2xsmall"
                  color={page.status === "published" ? "green" : "orange"}
                >
                  {page.status === "published" ? "Published" : "Draft"}
                </Badge>
              </Table.Cell>
              <Table.Cell>
                <Text size="small">
                  {page.content_json?.content?.length ?? 0}
                </Text>
              </Table.Cell>
              <Table.Cell>
                <Text size="small">{formatDate(page.published_at)}</Text>
              </Table.Cell>
              <Table.Cell>
                <Text size="small">{formatDate(page.updated_at)}</Text>
              </Table.Cell>
              <Table.Cell>
                <div className="flex items-center justify-end gap-x-2">
                  <Button
                    size="small"
                    variant="transparent"
                    onClick={() => navigate(`/cms/${page.id}`)}
                  >
                    <PencilSquare />
                  </Button>
                  <Button
                    size="small"
                    variant="transparent"
                    onClick={() => {
                      if (window.confirm(`Delete "${page.title}"?`)) {
                        deletePage.mutate(page.id)
                      }
                    }}
                  >
                    <Trash />
                  </Button>
                </div>
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table>

      <FocusModal open={createOpen} onOpenChange={setCreateOpen}>
        <FocusModal.Content>
          <FocusModal.Header>
            <Text size="small" weight="plus">
              New page
            </Text>
          </FocusModal.Header>
          <FocusModal.Body className="flex flex-col items-center overflow-y-auto">
            <div className="flex w-full max-w-lg flex-col gap-y-4 py-8">
              <div className="flex flex-col gap-y-2">
                <Label htmlFor="cms-page-title" size="small" weight="plus">
                  Title
                </Label>
                <Input
                  id="cms-page-title"
                  value={title}
                  placeholder="Summer campaign"
                  onChange={(event) => setTitle(event.target.value)}
                />
              </div>
              <div className="flex flex-col gap-y-2">
                <Label htmlFor="cms-page-slug" size="small" weight="plus">
                  Slug
                </Label>
                <Input
                  id="cms-page-slug"
                  value={slug}
                  placeholder={toSlug(title) || "summer-campaign"}
                  onChange={(event) => setSlug(event.target.value)}
                />
                <Text size="small" className="text-ui-fg-muted">
                  The page is served at /p/&lt;slug&gt;. Use the slug
                  &quot;home&quot; to take over the storefront homepage.
                </Text>
              </div>
            </div>
          </FocusModal.Body>
          <FocusModal.Footer>
            <div className="flex items-center justify-end gap-x-2">
              <Button
                size="small"
                variant="secondary"
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </Button>
              <Button
                size="small"
                isLoading={createPage.isPending}
                disabled={!title.trim()}
                onClick={() => createPage.mutate()}
              >
                Create and edit
              </Button>
            </div>
          </FocusModal.Footer>
        </FocusModal.Content>
      </FocusModal>
    </Container>
  )
}

export const config = defineRouteConfig({
  label: "CMS",
  icon: DocumentText,
})

export default CmsPagesPage
