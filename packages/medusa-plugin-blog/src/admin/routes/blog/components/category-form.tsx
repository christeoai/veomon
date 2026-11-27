import {
  Button,
  FocusModal,
  Input,
  Label,
  Text,
  Textarea,
  toast,
} from "@medusajs/ui"
import { useMutation } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { sdk } from "../../../lib/sdk"
import type { BlogCategory } from "../types"

type CategoryFormProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  category?: BlogCategory | null
  onSaved: () => void
}

const toHandle = (value: string) =>
  value
    .toLowerCase()
    .trim()
    .replace(/['"]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")

const CategoryForm = ({
  open,
  onOpenChange,
  category,
  onSaved,
}: CategoryFormProps) => {
  const [name, setName] = useState("")
  const [handle, setHandle] = useState("")
  const [description, setDescription] = useState("")
  const [rank, setRank] = useState("0")

  useEffect(() => {
    if (!open) {
      return
    }

    setName(category?.name ?? "")
    setHandle(category?.handle ?? "")
    setDescription(category?.description ?? "")
    setRank(String(category?.rank ?? 0))
  }, [open, category])

  const mutation = useMutation({
    mutationFn: () =>
      sdk.client.fetch<{ category: BlogCategory }>(
        category
          ? `/admin/blog-categories/${category.id}`
          : "/admin/blog-categories",
        {
          method: "POST",
          body: {
            name,
            handle: handle || toHandle(name),
            description: description || null,
            rank: Number(rank) || 0,
          },
        }
      ),
    onSuccess: () => {
      toast.success(category ? "Category updated" : "Category created")
      onSaved()
      onOpenChange(false)
    },
    onError: (error: Error) => {
      toast.error(error.message || "Could not save the category")
    },
  })

  return (
    <FocusModal open={open} onOpenChange={onOpenChange}>
      <FocusModal.Content>
        <FocusModal.Header>
          <Text weight="plus">
            {category ? "Edit category" : "New category"}
          </Text>
        </FocusModal.Header>
        <FocusModal.Body className="overflow-y-auto">
          <div className="mx-auto flex w-full max-w-xl flex-col gap-y-5 py-8">
            <div className="flex flex-col gap-y-2">
              <Label htmlFor="category-name" size="small" weight="plus">
                Name
              </Label>
              <Input
                id="category-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                onBlur={() => {
                  if (!handle) {
                    setHandle(toHandle(name))
                  }
                }}
                placeholder="Style guides"
              />
            </div>
            <div className="flex flex-col gap-y-2">
              <Label htmlFor="category-handle" size="small" weight="plus">
                Handle
              </Label>
              <Input
                id="category-handle"
                value={handle}
                onChange={(event) => setHandle(event.target.value)}
                placeholder="style-guides"
              />
            </div>
            <div className="flex flex-col gap-y-2">
              <Label htmlFor="category-description" size="small" weight="plus">
                Description
              </Label>
              <Textarea
                id="category-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                rows={3}
              />
            </div>
            <div className="flex flex-col gap-y-2">
              <Label htmlFor="category-rank" size="small" weight="plus">
                Rank
              </Label>
              <Input
                id="category-rank"
                type="number"
                value={rank}
                onChange={(event) => setRank(event.target.value)}
              />
              <Text size="small" className="text-ui-fg-subtle">
                Lower ranks are listed first.
              </Text>
            </div>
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
              isLoading={mutation.isPending}
              disabled={!name.trim()}
              onClick={() => mutation.mutate()}
            >
              {category ? "Save changes" : "Create category"}
            </Button>
          </div>
        </FocusModal.Footer>
      </FocusModal.Content>
    </FocusModal>
  )
}

export default CategoryForm
