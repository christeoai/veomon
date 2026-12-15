import {
  listFooterCategories,
  listFooterCollections,
} from "@lib/data/layout";
import SiteLink from "@modules/layout/components/site-link";
import type { SiteFooterColumn, SiteLayout } from "@modules/layout/types";
import { Text, clx } from "@modules/common/components/ui";

import Image from "next/image";
import LocalizedClientLink from "@modules/common/components/localized-client-link";
import CookieSettingsButton from "@modules/layout/components/cookie-consent/cookie-settings-button";

type FooterCategories = Awaited<ReturnType<typeof listFooterCategories>>;
type FooterCollections = Awaited<ReturnType<typeof listFooterCollections>>;

const CategoriesColumn = ({
  categories,
}: {
  categories: FooterCategories;
}) => {
  if (!categories?.length) {
    return null;
  }

  return (
    <ul className="grid grid-cols-1 gap-2" data-testid="footer-categories">
      {categories.slice(0, 6).map((c) => {
        if (c.parent_category_id) {
          return;
        }

        // An empty child list would still render an empty nested <ul> and
        // promote the parent to the bold style.
        const children = c.category_children?.length
          ? c.category_children.map((child) => ({
              name: child.name,
              handle: child.handle,
              id: child.id,
            }))
          : null;

        return (
          <li
            className="flex flex-col gap-2 text-ui-fg-subtle txt-small"
            key={c.id}
          >
            <LocalizedClientLink
              className={clx(
                "hover:text-ui-fg-base",
                children && "txt-small-plus"
              )}
              href={`/categories/${c.handle}`}
              data-testid="category-link"
            >
              {c.name}
            </LocalizedClientLink>
            {children && (
              <ul className="grid grid-cols-1 ml-3 gap-2">
                {children &&
                  children.map((child) => (
                    <li key={child.id}>
                      <LocalizedClientLink
                        className="hover:text-ui-fg-base"
                        href={`/categories/${child.handle}`}
                        data-testid="category-link"
                      >
                        {child.name}
                      </LocalizedClientLink>
                    </li>
                  ))}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
};

const CollectionsColumn = ({
  collections,
}: {
  collections: FooterCollections;
}) => {
  if (!collections?.length) {
    return null;
  }

  return (
    <ul
      className={clx("grid grid-cols-1 gap-2 text-ui-fg-subtle txt-small", {
        "grid-cols-2": collections.length > 3,
      })}
    >
      {collections.slice(0, 6).map((c) => (
        <li key={c.id}>
          <LocalizedClientLink
            className="hover:text-ui-fg-base"
            href={`/collections/${c.handle}`}
          >
            {c.title}
          </LocalizedClientLink>
        </li>
      ))}
    </ul>
  );
};

const FooterColumn = ({
  column,
  categories,
  collections,
}: {
  column: SiteFooterColumn;
  categories: FooterCategories;
  collections: FooterCollections;
}) => {
  if (column.source === "categories" && !categories?.length) {
    return null;
  }

  if (column.source === "collections" && !collections?.length) {
    return null;
  }

  return (
    <div className="flex flex-col gap-y-2">
      <span className="txt-small-plus txt-ui-fg-base">{column.title}</span>
      {column.source === "categories" && (
        <CategoriesColumn categories={categories} />
      )}
      {column.source === "collections" && (
        <CollectionsColumn collections={collections} />
      )}
      {column.source === "links" && column.links.length > 0 && (
        <ul className="grid grid-cols-1 gap-y-2 text-ui-fg-subtle txt-small">
          {column.links.map((link, index) => (
            <li key={`${link.type}-${link.value}-${index}`}>
              <SiteLink link={link} className="hover:text-ui-fg-base" />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default async function Footer({ layout }: { layout: SiteLayout }) {
  const [collections, productCategories] = await Promise.all([
    listFooterCollections(),
    listFooterCategories(),
  ]);

  const copyright =
    layout.copyright?.trim() ||
    `© ${new Date().getFullYear()} ${layout.brand_name}. All rights reserved.`;

  return (
    <footer className="border-t border-ui-border-base w-full">
      <div className="content-container flex flex-col w-full">
        <div className="grid gap-y-12 border-b border-ui-border-base py-12 md:py-16 lg:grid-cols-[minmax(12rem,0.8fr)_2fr] lg:gap-x-16">
          <div className="flex flex-col items-start gap-y-6">
            <LocalizedClientLink
              href="/"
              className="txt-compact-xlarge-plus text-ui-fg-subtle hover:text-ui-fg-base uppercase"
            >
              {layout.logo_url ? (
                <Image
                  src={layout.logo_url}
                  alt={layout.brand_name}
                  width={160}
                  height={32}
                  className="h-8 w-auto object-contain"
                />
              ) : (
                layout.brand_name
              )}
            </LocalizedClientLink>
            {layout.social_links.length > 0 && (
              <nav
                className="flex flex-wrap gap-x-5 gap-y-3 text-ui-fg-subtle txt-small"
                aria-label="Social media"
              >
                {layout.social_links.map((social) => (
                  <a
                    key={`${social.label}-${social.href}`}
                    href={social.href}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-ui-fg-base"
                  >
                    {social.label}
                  </a>
                ))}
              </nav>
            )}
          </div>
          <div className="grid grid-cols-2 gap-x-8 gap-y-10 text-small-regular sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-10">
            {layout.footer_columns.map((column) => (
              <FooterColumn
                key={column.title}
                column={column}
                categories={productCategories}
                collections={collections}
              />
            ))}
          </div>
        </div>

        <div className="flex w-full flex-col gap-y-4 py-6 text-ui-fg-muted sm:flex-row sm:items-center sm:justify-between">
          <Text className="txt-compact-small">{copyright}</Text>
          <div className="flex items-center">
            <CookieSettingsButton />
          </div>
        </div>
      </div>
    </footer>
  );
}
