/**
 * Homepage copy and demo media. Everything visible on `/` that isn't coming
 * from Medusa lives here, so the page can be reworded without touching JSX.
 * Images are local files under `public/images/home/`.
 */

export const HOME_HERO = {
  eyebrow: "Fine everyday jewellery",
  title: "Small pieces, worn every day.",
  description:
    "Gold-plated earrings, layered necklaces, stacking rings and slim bracelets. Designed in small batches, made to be kept.",
  primaryCta: { label: "Shop all", href: "/store" },
  secondaryCta: { label: "New arrivals", href: "/store" },
  image: "/images/home/hero.jpg",
}

export type HomeCategory = {
  title: string
  caption: string
  href: string
  image: string
}

/** Category tiles. `href` matches the category handles created by
 * `apps/backend/src/scripts/seed-accessories.ts`. */
export const HOME_CATEGORIES: HomeCategory[] = [
  {
    title: "Earrings",
    caption: "Hoops, studs and drops",
    href: "/categories/earrings",
    image: "/images/home/category-earrings.jpg",
  },
  {
    title: "Necklaces",
    caption: "Fine chains and pendants",
    href: "/categories/necklaces",
    image: "/images/home/category-necklaces.jpg",
  },
  {
    title: "Rings",
    caption: "Stacking and signet",
    href: "/categories/rings",
    image: "/images/home/category-rings.jpg",
  },
  {
    title: "Bracelets",
    caption: "Chains and pearls",
    href: "/categories/bracelets",
    image: "/images/home/category-bracelets.jpg",
  },
]

export const HOME_EDITORIAL = {
  eyebrow: "Our approach",
  title: "Made to be worn, not stored away.",
  description:
    "Every piece starts as a sketch and ends up in a small workshop run by three people. We keep the shapes simple, the plating thick and the quantities low, so the jewellery lasts longer than the season it was bought in.",
  points: [
    "Hypoallergenic 18k gold plating over recycled brass",
    "Hand-finished and checked piece by piece",
    "Produced in small batches, restocked monthly",
  ],
  cta: { label: "Shop the collection", href: "/store" },
  image: "/images/home/editorial-hand.jpg",
}

export const HOME_PROMISES = [
  { title: "Free shipping", caption: "On orders over €75" },
  { title: "30-day returns", caption: "Unworn, in original packaging" },
  { title: "Gift ready", caption: "Every order ships in a gift box" },
  { title: "Care for life", caption: "Free re-plating within two years" },
]
