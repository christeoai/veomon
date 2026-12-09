import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import ProductPreview from "@modules/products/components/product-preview"

/**
 * Newest products in the current region. Renders nothing when the catalogue is
 * empty, so the section never leaves a heading over an empty grid.
 */
const ProductGrid = ({
  products,
  region,
}: {
  products: HttpTypes.StoreProduct[]
  region: HttpTypes.StoreRegion
}) => {
  if (!products.length) {
    return null
  }

  return (
    <section className="content-container py-12 small:py-20">
      <div className="flex items-end justify-between mb-8 small:mb-12 border-b border-ui-border-base pb-6">
        <div className="flex flex-col gap-y-2">
          <span className="txt-compact-small-plus uppercase tracking-[0.18em] text-ui-fg-muted">
            New in
          </span>
          <h2 className="text-xl small:text-2xl font-normal text-ui-fg-base">
            Latest pieces
          </h2>
        </div>
        <LocalizedClientLink
          href="/store"
          className="txt-compact-small-plus uppercase tracking-[0.12em] text-ui-fg-subtle hover:text-ui-fg-base transition-colors"
        >
          Shop all
        </LocalizedClientLink>
      </div>
      <ul className="grid grid-cols-2 small:grid-cols-4 gap-x-4 small:gap-x-6 gap-y-10 small:gap-y-16">
        {products.map((product) => (
          <li key={product.id} className="min-w-0">
            <ProductPreview product={product} region={region} />
          </li>
        ))}
      </ul>
    </section>
  )
}

export default ProductGrid
