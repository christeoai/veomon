import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Users } from "@medusajs/icons"
import { Badge, Container, Heading, Table, Text } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"

import { sdk } from "../../lib/sdk"

type ErasureRequest = {
  id: string
  customer_id: string
  status: "pending" | "completed" | "expired"
  created_at: string
  expires_at: string
  completed_at: string | null
}

type ErasureRequestsResponse = {
  erasure_requests: ErasureRequest[]
  count: number
}

const statusColor = (
  status: ErasureRequest["status"]
): "green" | "orange" | "grey" => {
  switch (status) {
    case "completed":
      return "green"
    case "pending":
      return "orange"
    default:
      return "grey"
  }
}

const formatDateTime = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(value))
    : "—"

const ErasureRequestsPage = () => {
  const query = useQuery({
    queryKey: ["erasure-requests"],
    queryFn: () =>
      sdk.client.fetch<ErasureRequestsResponse>("/admin/erasure-requests", {
        query: { limit: 100 },
      }),
  })

  const requests = query.data?.erasure_requests ?? []
  const pending = requests.filter((request) => request.status === "pending")

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <div className="flex flex-col gap-y-1">
          <Heading level="h1">Account deletions</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Requests to delete a customer account. The customer details are
            removed when a request completes, so only the customer id stays.
          </Text>
        </div>
        <Badge size="2xsmall" color={pending.length ? "orange" : "grey"}>
          {pending.length} waiting
        </Badge>
      </div>

      <Table>
        <Table.Header>
          <Table.Row>
            <Table.HeaderCell>Customer</Table.HeaderCell>
            <Table.HeaderCell>Status</Table.HeaderCell>
            <Table.HeaderCell>Requested</Table.HeaderCell>
            <Table.HeaderCell>Completed</Table.HeaderCell>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {requests.length === 0 && (
            <Table.Row>
              <Table.Cell>
                <Text size="small" className="text-ui-fg-subtle">
                  {query.isLoading
                    ? "Loading requests..."
                    : "No account deletion requests yet."}
                </Text>
              </Table.Cell>
            </Table.Row>
          )}
          {requests.map((request) => (
            <Table.Row key={request.id}>
              <Table.Cell>
                <div className="flex flex-col">
                  <Text size="small" weight="plus" leading="compact">
                    {request.customer_id}
                  </Text>
                  <Text
                    size="small"
                    leading="compact"
                    className="text-ui-fg-subtle"
                  >
                    {request.id}
                  </Text>
                </div>
              </Table.Cell>
              <Table.Cell>
                <Badge size="2xsmall" color={statusColor(request.status)}>
                  {request.status}
                </Badge>
              </Table.Cell>
              <Table.Cell>
                <Text size="small">{formatDateTime(request.created_at)}</Text>
              </Table.Cell>
              <Table.Cell>
                <Text size="small">{formatDateTime(request.completed_at)}</Text>
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table>
    </Container>
  )
}

export const config = defineRouteConfig({
  label: "Account deletions",
  icon: Users,
})

export default ErasureRequestsPage
