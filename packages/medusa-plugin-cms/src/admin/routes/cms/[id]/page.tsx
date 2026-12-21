import { Badge, Button, Container, Heading, Text, toast } from "@medusajs/ui"
import { Puck } from "@puckeditor/core"
import "@puckeditor/core/puck.css"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useRef, useState } from "react"
import { useNavigate, useParams } from "react-router-dom"
import { sdk } from "../../../lib/sdk"
import { cmsPuckConfig } from "../blocks/config"
import PageSettings, {
  type PageSettingsValues,
} from "../components/page-settings"
import {
  EMPTY_CONTENT,
  type CmsPage,
  type CmsPageContent,
  type CmsPageStatus,
} from "../types"

const toSettings = (page: CmsPage): PageSettingsValues => ({
  title: page.title,
  slug: page.slug,
  seoTitle: page.seo_title ?? "",
  seoDescription: page.seo_description ?? "",
  seoImage: page.seo_image ?? "",
  noindex: page.noindex ?? false,
  status: page.status,
})

const Editor = ({ page }: { page: CmsPage }) => {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const dataRef = useRef<CmsPageContent>(page.content_json ?? EMPTY_CONTENT)
  const [settings, setSettings] = useState<PageSettingsValues>(toSettings(page))
  const [status, setStatus] = useState<CmsPageStatus>(page.status)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [saving, setSaving] = useState(false)

  const persist = async (
    content: CmsPageContent,
    values: PageSettingsValues,
    message: string
  ) => {
    setSaving(true)
    try {
      await sdk.client.fetch(`/admin/cms/pages/${page.id}`, {
        method: "POST",
        body: {
          content_json: content,
          title: values.title,
          slug: values.slug,
          seo_title: values.seoTitle || null,
          seo_description: values.seoDescription || null,
          seo_image: values.seoImage || null,
          noindex: values.noindex,
          status: values.status,
        },
      })
      dataRef.current = content
      setSettings(values)
      setStatus(values.status)
      toast.success(message)
      queryClient.invalidateQueries({ queryKey: ["cms-pages"] })
      queryClient.invalidateQueries({ queryKey: ["cms-page", page.id] })
    } catch (error) {
      toast.error((error as Error).message || "Could not save the page")
    } finally {
      setSaving(false)
    }
  }

  const unpublish = () => {
    if (
      !window.confirm(
        "Unpublish this page? The Store API will return 404 for this slug until it is published again."
      )
    ) {
      return
    }

    void persist(
      dataRef.current,
      { ...settings, status: "draft" },
      "Page unpublished"
    )
  }

  const initialData = (page.content_json ??
    EMPTY_CONTENT) as Parameters<typeof Puck>[0]["data"]

  return (
    <Container className="flex flex-col overflow-hidden p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ui-border-base px-4 py-3">
        <div className="flex min-w-0 items-center gap-x-3">
          <Button
            size="small"
            variant="transparent"
            onClick={() => navigate("/cms")}
          >
            Back
          </Button>
          <div className="flex min-w-0 flex-col">
            <Heading level="h2" className="truncate">
              {settings.title}
            </Heading>
            <Text size="small" className="truncate text-ui-fg-subtle">
              /p/{settings.slug}
            </Text>
          </div>
          <Badge
            size="2xsmall"
            color={status === "published" ? "green" : "orange"}
          >
            {status === "published" ? "Published" : "Draft"}
          </Badge>
        </div>

        <div className="flex items-center gap-x-2">
          <Button
            size="small"
            variant="secondary"
            onClick={() => setSettingsOpen(true)}
          >
            Page settings
          </Button>
          <Button
            size="small"
            variant="secondary"
            isLoading={saving}
            onClick={() =>
              persist(
                dataRef.current,
                settings,
                settings.status === "published" ? "Page saved" : "Draft saved"
              )
            }
          >
            Save draft
          </Button>
          {status === "published" && (
            <Button
              size="small"
              variant="secondary"
              disabled={saving}
              onClick={unpublish}
            >
              Unpublish
            </Button>
          )}
        </div>
      </div>

      <Puck
        config={cmsPuckConfig}
        data={initialData}
        height="calc(100vh - 200px)"
        iframe={{ enabled: false }}
        headerTitle={settings.title}
        headerPath={`/p/${settings.slug}`}
        onChange={(data) => {
          dataRef.current = data as CmsPageContent
        }}
        onPublish={async (data) => {
          await persist(
            data as CmsPageContent,
            { ...settings, status: "published" },
            "Page published"
          )
        }}
      />

      <PageSettings
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        values={settings}
        saving={saving}
        onSave={async (next) => {
          await persist(dataRef.current, next, "Page settings saved")
          setSettingsOpen(false)
        }}
      />
    </Container>
  )
}

const CmsPageEditorRoute = () => {
  const { id } = useParams<{ id: string }>()

  const pageQuery = useQuery({
    queryKey: ["cms-page", id],
    enabled: Boolean(id),
    queryFn: () =>
      sdk.client.fetch<{ page: CmsPage }>(`/admin/cms/pages/${id}`),
  })

  if (pageQuery.isLoading) {
    return (
      <Container>
        <Text size="small" className="text-ui-fg-subtle">
          Loading page...
        </Text>
      </Container>
    )
  }

  if (!pageQuery.data?.page) {
    return (
      <Container>
        <Text size="small" className="text-ui-fg-subtle">
          This page could not be loaded.
        </Text>
      </Container>
    )
  }

  return <Editor key={pageQuery.data.page.id} page={pageQuery.data.page} />
}

export default CmsPageEditorRoute
