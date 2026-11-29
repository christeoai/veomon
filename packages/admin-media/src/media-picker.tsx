import { Trash } from "@medusajs/icons"
import Medusa, { FetchError } from "@medusajs/js-sdk"
import {
  Button,
  FocusModal,
  IconButton,
  Text,
  toast,
  usePrompt,
} from "@medusajs/ui"
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"
import { useEffect, useRef, useState } from "react"

// Replaced by the admin build; standalone usage falls back to the admin origin.
declare const __BACKEND_URL__: string | undefined

const backendUrl =
  typeof __BACKEND_URL__ !== "undefined" && __BACKEND_URL__
    ? __BACKEND_URL__
    : "/"

const sdk = new Medusa({
  baseUrl: backendUrl,
  debug: false,
  auth: {
    type: "session",
  },
})

export type MediaFile = {
  id: string
  url: string
  filename: string
  posts?: { id: string; title: string }[]
}

export type MediaPickerProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSelect: (file: MediaFile) => void
  /** Show the delete action; the blog owns the "still in use" guard. */
  allowDelete?: boolean
  uploadHint?: string
}

// The blog-media GET route only lists these, so anything else would vanish
// after a successful upload.
const IMAGE_FILENAME = /\.(avif|gif|jpe?g|png|svg|webp)$/i

const UNSUPPORTED_FILE =
  "Only image files (JPEG, PNG, GIF, WebP, AVIF or SVG) can be uploaded."
const UPLOAD_FAILED = "Could not upload the image. Please try again."
const DELETE_FAILED = "Could not delete the image. Please try again."
const DEFAULT_UPLOAD_HINT =
  "Files are stored by the File Module and served from /static."

// Failures this picker diagnoses itself, as opposed to ones reported by the API.
class UploadError extends Error {}

const errorMessage = (error: unknown, fallback: string) => {
  if (error instanceof UploadError) {
    return error.message
  }

  // Only the API's own message is written for people; anything else (a dropped
  // connection, a script error) would surface as technical text.
  if (error instanceof FetchError && error.message.trim()) {
    return error.message
  }

  return fallback
}

const postTitles = (posts: { title: string }[]) => {
  const titles = posts.slice(0, 3).map((post) => `"${post.title}"`)
  const rest = posts.length - titles.length

  return rest > 0 ? `${titles.join(", ")} and ${rest} more` : titles.join(", ")
}

export const MediaPicker = ({
  open,
  onOpenChange,
  onSelect,
  allowDelete = true,
  uploadHint = DEFAULT_UPLOAD_HINT,
}: MediaPickerProps) => {
  const queryClient = useQueryClient()
  const prompt = usePrompt()
  const uploadInputRef = useRef<HTMLInputElement>(null)
  const [selected, setSelected] = useState<MediaFile | null>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      setSelected(null)
      setUploadError(null)
    }
  }, [open])

  const { data, isLoading } = useQuery({
    queryKey: ["blog-media"],
    queryFn: () => sdk.client.fetch<{ files: MediaFile[] }>("/admin/blog-media"),
    enabled: open,
  })

  const showUploadError = (message: string) => {
    setUploadError(message)
    toast.error(message)
  }

  const upload = useMutation({
    mutationFn: async (file: File) => {
      // `accept` only filters the file dialog, and the API stores whatever it is
      // given, so reject files the media list would never show.
      if (!IMAGE_FILENAME.test(file.name)) {
        throw new UploadError(UNSUPPORTED_FILE)
      }

      const body = new FormData()
      body.append("files", file)

      const uploaded = await sdk.client.fetch<{
        files: { id: string; url: string }[]
      }>("/admin/uploads", {
        method: "POST",
        body,
        headers: { "content-type": null },
      })

      const uploadedFiles = uploaded.files ?? []
      if (!uploadedFiles.length) {
        throw new UploadError("The file could not be uploaded")
      }

      return sdk.client.fetch<{ files: MediaFile[] }>("/admin/blog-media", {
        method: "POST",
        body: {
          files: uploadedFiles.map((uploadedFile) => ({
            file_id: uploadedFile.id,
            url: uploadedFile.url,
            filename: file.name,
          })),
        },
      })
    },
    onMutate: () => {
      setUploadError(null)
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["blog-media"] })
      const file = result.files?.[0]
      if (file) {
        setSelected(file)
      }
      toast.success("Image uploaded")
    },
    onError: (error: unknown) => {
      showUploadError(errorMessage(error, UPLOAD_FAILED))
    },
  })

  const remove = useMutation({
    mutationFn: (file: MediaFile) =>
      sdk.client.fetch(`/admin/blog-media/${file.id}`, { method: "DELETE" }),
    onSuccess: (_result, file) => {
      queryClient.invalidateQueries({ queryKey: ["blog-media"] })
      setSelected((current) => (current?.id === file.id ? null : current))
      toast.success("Image deleted")
    },
    onError: (error: unknown) => {
      toast.error(errorMessage(error, DELETE_FAILED))
    },
  })

  const confirmDelete = async (file: MediaFile) => {
    const posts = file.posts ?? []

    // The API refuses this too; explaining it here saves a round trip.
    if (posts.length > 0) {
      await prompt({
        title: "Image is still in use",
        description: `${postTitles(posts)} ${
          posts.length === 1 ? "uses" : "use"
        } this image as a cover. Change ${
          posts.length === 1 ? "that cover" : "those covers"
        } before deleting the image.`,
        confirmText: "Got it",
        cancelText: "Close",
      })
      return
    }

    const confirmed = await prompt({
      variant: "danger",
      title: "Delete image?",
      description: `"${file.filename}" will be removed from the media library. This cannot be undone.`,
      confirmText: "Delete",
      cancelText: "Cancel",
    })

    if (confirmed) {
      remove.mutate(file)
    }
  }

  const files = data?.files ?? []

  return (
    <FocusModal open={open} onOpenChange={onOpenChange}>
      <FocusModal.Content>
        <FocusModal.Header>
          <Text weight="plus">Choose an image</Text>
        </FocusModal.Header>
        <FocusModal.Body className="overflow-y-auto">
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-y-5 py-8">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-ui-border-base px-4 py-3">
              <div className="flex flex-col gap-y-1">
                <Text size="small" leading="compact" weight="plus">
                  Upload a new image
                </Text>
                <Text
                  size="small"
                  leading="compact"
                  className="text-ui-fg-subtle"
                >
                  {uploadHint}
                </Text>
              </div>
              <input
                ref={uploadInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  event.target.value = ""

                  if (file) {
                    upload.mutate(file)
                  }
                }}
              />
              <Button
                type="button"
                size="small"
                variant="secondary"
                isLoading={upload.isPending}
                onClick={() => uploadInputRef.current?.click()}
              >
                Upload image
              </Button>
            </div>

            {uploadError && (
              <Text
                size="small"
                leading="compact"
                className="text-ui-fg-error"
                data-testid="media-upload-error"
              >
                {uploadError}
              </Text>
            )}

            {isLoading && (
              <Text size="small" className="text-ui-fg-subtle">
                Loading images...
              </Text>
            )}

            {!isLoading && files.length === 0 && (
              <div className="rounded-lg border border-ui-border-base px-4 py-8 text-center">
                <Text size="small" className="text-ui-fg-subtle">
                  No images uploaded yet. Upload one to use it in your content.
                </Text>
              </div>
            )}

            {files.length > 0 && (
              <div className="grid max-h-[420px] grid-cols-2 gap-3 overflow-y-auto small:grid-cols-4">
                {files.map((file) => {
                  const isSelected = selected?.id === file.id

                  return (
                    <div
                      key={file.id}
                      className={`relative flex flex-col gap-y-1 rounded-lg border p-1.5 ${
                        isSelected
                          ? "border-ui-border-interactive ring-1 ring-ui-border-interactive"
                          : "border-ui-border-base hover:bg-ui-bg-base-hover"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelected(file)}
                        className="flex flex-col gap-y-1 text-left"
                      >
                        <div className="aspect-[4/3] w-full overflow-hidden rounded-md bg-ui-bg-subtle">
                          <img
                            src={file.url}
                            alt={file.filename}
                            className="h-full w-full object-cover"
                            loading="lazy"
                          />
                        </div>
                        <Text
                          size="xsmall"
                          leading="compact"
                          className="w-full truncate pr-6 text-ui-fg-subtle"
                        >
                          {file.filename}
                        </Text>
                      </button>
                      {allowDelete && (
                        <>
                          <Text
                            size="xsmall"
                            leading="compact"
                            className="w-full truncate pr-6 text-ui-fg-muted"
                          >
                            {file.posts?.length
                              ? `Used by ${file.posts.length} ${
                                  file.posts.length === 1 ? "post" : "posts"
                                }`
                              : "Unused"}
                          </Text>
                          <IconButton
                            type="button"
                            size="small"
                            variant="transparent"
                            className="absolute bottom-1 right-1"
                            aria-label={`Delete ${file.filename}`}
                            disabled={remove.isPending}
                            onClick={() => confirmDelete(file)}
                          >
                            <Trash />
                          </IconButton>
                        </>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </FocusModal.Body>
        <FocusModal.Footer>
          <div className="flex items-center justify-end gap-x-2">
            <Button
              variant="secondary"
              type="button"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={!selected}
              onClick={() => {
                if (selected) {
                  onSelect(selected)
                  onOpenChange(false)
                }
              }}
            >
              Use image
            </Button>
          </div>
        </FocusModal.Footer>
      </FocusModal.Content>
    </FocusModal>
  )
}

export default MediaPicker
