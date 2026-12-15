import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ArrowPath } from "@medusajs/icons"
import {
  Badge,
  Container,
  Heading,
  Select,
  Table,
  Text,
  toast,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { sdk } from "../../lib/sdk"

type ReturnRequestItem = {
  item_id: string
  title: string
  variant_title: string | null
  quantity: number
}

type ReturnRequest = {
  id: string
  order_id: string
  order_display_id: number | null
  type: "return" | "exchange"
  reason: string
  note: string | null
  status: string
  items: ReturnRequestItem[]
  admin_note: string | null
  tracking_number: string | null
  tracking_url: string | null
  created_at: string
}

const STATUSES = [
  "requested",
  "approved",
  "received",
  "completed",
  "rejected",
  "canceled",
] as const

const statusColor = (
  status: string
): "green" | "orange" | "red" | "blue" | "grey" => {
  switch (status) {
    case "approved":
    case "completed":
      return "green"
    case "received":
      return "blue"
    case "rejected":
      return "red"
    case "canceled":
      return "grey"
    default:
      return "orange"
  }
}

const formatDate = (value: string) =>
  new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(value))

const ReturnRequestsPage = () => {
  const queryClient = useQueryClient()

  const query = useQuery({
    queryKey: ["return-requests"],
    queryFn: () =>
      sdk.client.fetch<{ return_requests: ReturnRequest[]; count: number }>(
        "/admin/return-requests",
        { query: { limit: 100 } }
      ),
  })

  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      sdk.client.fetch(`/admin/return-requests/${id}`, {
        method: "POST",
        body: { status },
      }),
    onSuccess: () => {
      toast.success("Request updated")
      queryClient.invalidateQueries({ queryKey: ["return-requests"] })
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const requests = query.data?.return_requests ?? []
  const open = requests.filter((request) => request.status === "requested")

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <div className="flex flex-col gap-y-1">
          <Heading level="h1">Returns and exchanges</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Customer requests. Approve one here, then create the actual return
            or exchange from the order page.
          </Text>
        </div>
        <Badge size="2xsmall" color={open.length ? "orange" : "grey"}>
          {open.length} waiting
        </Badge>
      </div>

      <Table>
        <Table.Header>
          <Table.Row>
            <Table.HeaderCell>Order</Table.HeaderCell>
            <Table.HeaderCell>Type</Table.HeaderCell>
            <Table.HeaderCell>Items</Table.HeaderCell>
            <Table.HeaderCell>Return tracking</Table.HeaderCell>
            <Table.HeaderCell>Reason</Table.HeaderCell>
            <Table.HeaderCell>Requested</Table.HeaderCell>
            <Table.HeaderCell>Status</Table.HeaderCell>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {requests.length === 0 && (
            <Table.Row>
              <Table.Cell>
                <Text size="small" className="text-ui-fg-subtle">
                  {query.isLoading
                    ? "Loading requests..."
                    : "No return or exchange requests yet."}
                </Text>
              </Table.Cell>
            </Table.Row>
          )}
          {requests.map((request) => (
            <Table.Row key={request.id}>
              <Table.Cell>
                <Text size="small" weight="plus">
                  {request.order_display_id
                    ? `#${request.order_display_id}`
                    : request.order_id}
                </Text>
              </Table.Cell>
              <Table.Cell>
                <Badge size="2xsmall">
                  {request.type === "exchange" ? "Exchange" : "Return"}
                </Badge>
              </Table.Cell>
              <Table.Cell>
                <div className="flex flex-col">
                  {request.items.map((item) => (
                    <Text
                      key={item.item_id}
                      size="small"
                      leading="compact"
                      className="text-ui-fg-subtle"
                    >
                      {item.quantity} x {item.title}
                      {item.variant_title ? ` (${item.variant_title})` : ""}
                    </Text>
                  ))}
                </div>
              </Table.Cell>
              <Table.Cell>
                <div className="flex flex-col">
                  <Text size="small">
                    {request.tracking_number ??
                      (request.status === "approved"
                        ? "Waiting for customer"
                        : "—")}
                  </Text>
                  {request.tracking_url && (
                    <a
                      href={request.tracking_url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="text-ui-fg-interactive hover:text-ui-fg-interactive-hover text-small-regular"
                    >
                      Track parcel
                    </a>
                  )}
                </div>
              </Table.Cell>
              <Table.Cell>
                <div className="flex max-w-[220px] flex-col">
                  <Text size="small" leading="compact">
                    {request.reason}
                  </Text>
                  {request.note && (
                    <Text
                      size="small"
                      leading="compact"
                      className="text-ui-fg-subtle"
                    >
                      {request.note}
                    </Text>
                  )}
                </div>
              </Table.Cell>
              <Table.Cell>
                <Text size="small">{formatDate(request.created_at)}</Text>
              </Table.Cell>
              <Table.Cell>
                <div className="flex items-center gap-x-2">
                  <Badge size="2xsmall" color={statusColor(request.status)}>
                    {request.status}
                  </Badge>
                  <Select
                    value={request.status}
                    onValueChange={(value) =>
                      updateStatus.mutate({ id: request.id, status: value })
                    }
                  >
                    <Select.Trigger className="w-[130px]">
                      <Select.Value />
                    </Select.Trigger>
                    <Select.Content>
                      {STATUSES.map((status) => (
                        <Select.Item key={status} value={status}>
                          {status}
                        </Select.Item>
                      ))}
                    </Select.Content>
                  </Select>
                </div>
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table>
    </Container>
  )
}

export const config = defineRouteConfig({
  label: "Returns",
  icon: ArrowPath,
})

export default ReturnRequestsPage
