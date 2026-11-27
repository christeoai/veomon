import { MagnifyingGlass, XMark } from "@medusajs/icons"
import { Button, Input, Text } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { useState } from "react"
import { sdk } from "../../../lib/sdk"
import type { BlogProductRef } from "../types"

type ProductPickerProps = {
  selected: BlogProductRef[]
  onChange: (products: BlogProductRef[]) => void
}

const ProductPicker = ({ selected, onChange }: ProductPickerProps) => {
  const [term, setTerm] = useState("")

  const { data, isFetching } = useQuery({
    queryKey: ["blog-product-search", term],
    queryFn: () =>
      sdk.admin.product.list({
        q: term,
        limit: 10,
        fields: "id,title,handle,thumbnail",
      }),
    enabled: term.trim().length > 1,
  })

  const add = (product: BlogProductRef) => {
    if (selected.some((item) => item.id === product.id)) {
      return
    }
    onChange([...selected, product])
  }

  const remove = (id: string) => {
    onChange(selected.filter((item) => item.id !== id))
  }

  const results = (data?.products ?? []).filter(
    (product) => !selected.some((item) => item.id === product.id)
  )

  return (
    <div className="flex flex-col gap-y-3">
      <div className="flex flex-col gap-y-2">
        <Text size="small" leading="compact" weight="plus">
          Linked products
        </Text>
        <Text size="small" leading="compact" className="text-ui-fg-subtle">
          Products appear as shoppable cards inside the article.
        </Text>
      </div>

      <div className="relative">
        <MagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 text-ui-fg-muted" />
        <Input
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          placeholder="Search products by title..."
          className="pl-9"
        />
      </div>

      {term.trim().length > 1 && (
        <div className="rounded-lg border border-ui-border-base divide-y divide-ui-border-base max-h-56 overflow-y-auto">
          {isFetching && (
            <div className="px-3 py-2">
              <Text size="small" className="text-ui-fg-subtle">
                Searching...
              </Text>
            </div>
          )}
          {!isFetching && results.length === 0 && (
            <div className="px-3 py-2">
              <Text size="small" className="text-ui-fg-subtle">
                No products found.
              </Text>
            </div>
          )}
          {results.map((product) => (
            <button
              key={product.id}
              type="button"
              onClick={() => add(product as BlogProductRef)}
              className="flex w-full items-center gap-x-3 px-3 py-2 text-left hover:bg-ui-bg-base-hover"
            >
              <div className="h-8 w-8 overflow-hidden rounded-md bg-ui-bg-subtle shrink-0">
                {product.thumbnail && (
                  <img
                    src={product.thumbnail}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                )}
              </div>
              <Text size="small" leading="compact">
                {product.title}
              </Text>
            </button>
          ))}
        </div>
      )}

      {selected.length > 0 && (
        <div className="flex flex-col gap-y-2">
          {selected.map((product) => (
            <div
              key={product.id}
              className="flex items-center justify-between gap-x-3 rounded-lg border border-ui-border-base px-3 py-2"
            >
              <div className="flex items-center gap-x-3 min-w-0">
                <div className="h-8 w-8 overflow-hidden rounded-md bg-ui-bg-subtle shrink-0">
                  {product.thumbnail && (
                    <img
                      src={product.thumbnail}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  )}
                </div>
                <Text size="small" leading="compact" className="truncate">
                  {product.title || product.id}
                </Text>
              </div>
              <Button
                type="button"
                size="small"
                variant="transparent"
                onClick={() => remove(product.id)}
              >
                <XMark />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default ProductPicker
