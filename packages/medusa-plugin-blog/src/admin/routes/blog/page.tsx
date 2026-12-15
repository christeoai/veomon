import { defineRouteConfig } from "@medusajs/admin-sdk"
import { DocumentText, PencilSquare, Plus, Trash } from "@medusajs/icons"
import {
  Badge,
  Button,
  Container,
  Heading,
  Table,
  Tabs,
  Text,
  toast,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { sdk } from "../../lib/sdk"
import CategoryForm from "./components/category-form"
import PostForm from "./components/post-form"
import type { BlogCategory, BlogPost } from "./types"

const formatDate = (value?: string | null) =>
  value
    ? new Intl.DateTimeFormat("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      }).format(new Date(value))
    : "-"

const BlogPage = () => {
  const queryClient = useQueryClient()
  const [postOpen, setPostOpen] = useState(false)
  const [editingPost, setEditingPost] = useState<BlogPost | null>(null)
  const [categoryOpen, setCategoryOpen] = useState(false)
  const [editingCategory, setEditingCategory] = useState<BlogCategory | null>(
    null
  )

  const postsQuery = useQuery({
    queryKey: ["blog-posts"],
    queryFn: () =>
      sdk.client.fetch<{ posts: BlogPost[]; count: number }>(
        "/admin/blog-posts",
        { query: { limit: 100 } }
      ),
  })

  const categoriesQuery = useQuery({
    queryKey: ["blog-categories"],
    queryFn: () =>
      sdk.client.fetch<{ categories: BlogCategory[]; count: number }>(
        "/admin/blog-categories",
        { query: { limit: 100 } }
      ),
  })

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["blog-posts"] })
    queryClient.invalidateQueries({ queryKey: ["blog-categories"] })
  }

  const deletePost = useMutation({
    mutationFn: (id: string) =>
      sdk.client.fetch(`/admin/blog-posts/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      toast.success("Post deleted")
      refresh()
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const deleteCategory = useMutation({
    mutationFn: (id: string) =>
      sdk.client.fetch(`/admin/blog-categories/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      toast.success("Category deleted")
      refresh()
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const posts = postsQuery.data?.posts ?? []
  const categories = categoriesQuery.data?.categories ?? []

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <div className="flex flex-col gap-y-1">
          <Heading level="h1">Blog</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Write markdown articles and attach products to them.
          </Text>
        </div>
      </div>

      <Tabs defaultValue="posts">
        <Tabs.List className="px-6">
          <Tabs.Trigger value="posts">Posts ({posts.length})</Tabs.Trigger>
          <Tabs.Trigger value="categories">
            Categories ({categories.length})
          </Tabs.Trigger>
        </Tabs.List>

        <Tabs.Content value="posts">
          <div className="flex items-center justify-end px-6 py-4">
            <Button
              size="small"
              onClick={() => {
                setEditingPost(null)
                setPostOpen(true)
              }}
            >
              <Plus />
              New post
            </Button>
          </div>

          <Table>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell>Title</Table.HeaderCell>
                <Table.HeaderCell>Category</Table.HeaderCell>
                <Table.HeaderCell>Status</Table.HeaderCell>
                <Table.HeaderCell>Products</Table.HeaderCell>
                <Table.HeaderCell>Published</Table.HeaderCell>
                <Table.HeaderCell />
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {posts.length === 0 && (
                <Table.Row>
                  <Table.Cell>
                    <Text size="small" className="text-ui-fg-subtle">
                      {postsQuery.isLoading
                        ? "Loading posts..."
                        : "No posts yet. Create your first article."}
                    </Text>
                  </Table.Cell>
                </Table.Row>
              )}
              {posts.map((post) => (
                <Table.Row key={post.id}>
                  <Table.Cell>
                    <div className="flex items-center gap-x-3">
                      <div className="h-10 w-10 shrink-0 overflow-hidden rounded-md bg-ui-bg-subtle">
                        {post.cover_image && (
                          <img
                            src={post.cover_image}
                            alt=""
                            className="h-full w-full object-cover"
                          />
                        )}
                      </div>
                      <div className="flex flex-col">
                        <Text size="small" leading="compact" weight="plus">
                          {post.title}
                        </Text>
                        <Text
                          size="small"
                          leading="compact"
                          className="text-ui-fg-subtle"
                        >
                          /{post.slug}
                        </Text>
                      </div>
                    </div>
                  </Table.Cell>
                  <Table.Cell>
                    {post.category ? (
                      <Badge size="2xsmall">{post.category.name}</Badge>
                    ) : (
                      <Text size="small" className="text-ui-fg-muted">
                        -
                      </Text>
                    )}
                  </Table.Cell>
                  <Table.Cell>
                    <Badge
                      size="2xsmall"
                      color={post.status === "published" ? "green" : "orange"}
                    >
                      {post.status === "published" ? "Published" : "Draft"}
                    </Badge>
                  </Table.Cell>
                  <Table.Cell>
                    <Text size="small">{post.products?.length ?? 0}</Text>
                  </Table.Cell>
                  <Table.Cell>
                    <Text size="small">
                      {formatDate(post.published_at)}
                    </Text>
                  </Table.Cell>
                  <Table.Cell>
                    <div className="flex items-center justify-end gap-x-2">
                      <Button
                        size="small"
                        variant="transparent"
                        onClick={() => {
                          setEditingPost(post)
                          setPostOpen(true)
                        }}
                      >
                        <PencilSquare />
                      </Button>
                      <Button
                        size="small"
                        variant="transparent"
                        onClick={() => {
                          if (window.confirm(`Delete "${post.title}"?`)) {
                            deletePost.mutate(post.id)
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
        </Tabs.Content>

        <Tabs.Content value="categories">
          <div className="flex items-center justify-end px-6 py-4">
            <Button
              size="small"
              onClick={() => {
                setEditingCategory(null)
                setCategoryOpen(true)
              }}
            >
              <Plus />
              New category
            </Button>
          </div>

          <Table>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell>Name</Table.HeaderCell>
                <Table.HeaderCell>Handle</Table.HeaderCell>
                <Table.HeaderCell>Posts</Table.HeaderCell>
                <Table.HeaderCell>Rank</Table.HeaderCell>
                <Table.HeaderCell />
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {categories.length === 0 && (
                <Table.Row>
                  <Table.Cell>
                    <Text size="small" className="text-ui-fg-subtle">
                      {categoriesQuery.isLoading
                        ? "Loading categories..."
                        : "No categories yet."}
                    </Text>
                  </Table.Cell>
                </Table.Row>
              )}
              {categories.map((category) => (
                <Table.Row key={category.id}>
                  <Table.Cell>
                    <div className="flex flex-col">
                      <Text size="small" leading="compact" weight="plus">
                        {category.name}
                      </Text>
                      {category.description && (
                        <Text
                          size="small"
                          leading="compact"
                          className="text-ui-fg-subtle"
                        >
                          {category.description}
                        </Text>
                      )}
                    </div>
                  </Table.Cell>
                  <Table.Cell>
                    <Text size="small">/{category.handle}</Text>
                  </Table.Cell>
                  <Table.Cell>
                    <Text size="small">
                      {category.posts?.length ?? 0}
                    </Text>
                  </Table.Cell>
                  <Table.Cell>
                    <Text size="small">{category.rank ?? 0}</Text>
                  </Table.Cell>
                  <Table.Cell>
                    <div className="flex items-center justify-end gap-x-2">
                      <Button
                        size="small"
                        variant="transparent"
                        onClick={() => {
                          setEditingCategory(category)
                          setCategoryOpen(true)
                        }}
                      >
                        <PencilSquare />
                      </Button>
                      <Button
                        size="small"
                        variant="transparent"
                        onClick={() => {
                          if (window.confirm(`Delete "${category.name}"?`)) {
                            deleteCategory.mutate(category.id)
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
        </Tabs.Content>
      </Tabs>

      <PostForm
        open={postOpen}
        onOpenChange={setPostOpen}
        post={editingPost}
        categories={categories}
        availablePosts={posts}
        onSaved={refresh}
      />

      <CategoryForm
        open={categoryOpen}
        onOpenChange={setCategoryOpen}
        category={editingCategory}
        onSaved={refresh}
      />
    </Container>
  )
}

export const config = defineRouteConfig({
  label: "Blog",
  icon: DocumentText,
})

export default BlogPage
